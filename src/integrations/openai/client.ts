import "server-only";
/**
 * Adaptador OpenAI (15.8): modelo configurável, versão de prompt, teto de tokens, timeout,
 * retry limitado, validação estruturada Zod e registro de uso com custo estimado.
 * Sem chave configurada → "indisponível" (nenhum consumo). Em ambiente local é possível
 * usar o avaliador SIMULADO, rotulado e sem efeito pedagógico (não gera evidência).
 */
import { z } from "zod";
import { env } from "@/lib/env";

export type ModelRole = "redacao" | "mini" | "nano" | "embedding";
export function modelFor(role: ModelRole): string {
  return role === "redacao" ? env.AI_MODEL_ESSAY : role === "mini" ? env.AI_MODEL_MINI : role === "nano" ? env.AI_MODEL_NANO : env.AI_MODEL_EMBEDDING;
}

export type StructuredCall<T> = {
  feature: string;
  role: ModelRole;
  system: string;
  user: string;
  schema: z.ZodType<T>;
  maxOutputTokens: number;
  timeoutMs?: number;
  /** validação semântica adicional; retorna lista de erros */
  semanticCheck?: (out: T) => string[];
};

export type CallOutcome<T> =
  | { status: "ok"; data: T; model: string; usage: Usage; simulated: false }
  | { status: "simulado"; data: T; model: string; usage: Usage; simulated: true }
  | { status: "invalido" | "erro" | "timeout" | "indisponivel"; error: string; model: string; usage: Usage; raw?: unknown };

export type Usage = { inputTokens: number; outputTokens: number; latencyMs: number; attempts: number };

export const aiConfigured = () => Boolean(env.OPENAI_API_KEY);
export const simulationAllowed = () => env.NEXO_ENV === "local" && !env.OPENAI_API_KEY;

async function once<T>(c: StructuredCall<T>, model: string): Promise<{ ok: true; data: T; usage: Omit<Usage, "attempts"> } | { ok: false; kind: "invalido" | "erro" | "timeout"; error: string; usage: Omit<Usage, "attempts">; raw?: unknown; transient: boolean }> {
  const started = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), c.timeoutMs ?? 90_000);
  try {
    const res = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model,
        input: [{ role: "system", content: c.system }, { role: "user", content: c.user }],
        text: { format: { type: "json_schema", name: c.feature.replace(/\W/g, "_"), schema: z.toJSONSchema(c.schema), strict: false } },
        max_output_tokens: c.maxOutputTokens,
        store: false, // minimizar retenção no fornecedor (13.4)
      }),
    });
    const latencyMs = Date.now() - started;
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const u = (body.usage ?? {}) as { input_tokens?: number; output_tokens?: number };
    const usage = { inputTokens: u.input_tokens ?? 0, outputTokens: u.output_tokens ?? 0, latencyMs };
    if (!res.ok) return { ok: false, kind: "erro", error: `HTTP ${res.status}`, usage, raw: body, transient: res.status === 429 || res.status >= 500 };
    const text = extractText(body);
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { ok: false, kind: "invalido", error: "JSON inválido", usage, raw: text, transient: true };
    }
    const r = c.schema.safeParse(parsed);
    if (!r.success) return { ok: false, kind: "invalido", error: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "), usage, raw: parsed, transient: true };
    const sem = c.semanticCheck?.(r.data) ?? [];
    if (sem.length) return { ok: false, kind: "invalido", error: sem.join("; "), usage, raw: parsed, transient: true };
    return { ok: true, data: r.data, usage };
  } catch (e) {
    const aborted = (e as Error).name === "AbortError";
    return { ok: false, kind: aborted ? "timeout" : "erro", error: (e as Error).message, usage: { inputTokens: 0, outputTokens: 0, latencyMs: Date.now() - started }, transient: true };
  } finally {
    clearTimeout(timer);
  }
}

function extractText(body: Record<string, unknown>): string {
  if (typeof body.output_text === "string") return body.output_text;
  const out = (body.output ?? []) as Array<{ content?: Array<{ type?: string; text?: string }> }>;
  return out.flatMap((o) => o.content ?? []).filter((c) => typeof c.text === "string").map((c) => c.text).join("");
}

/** retry limitado: 1 nova tentativa para falhas transitórias/saída inválida (7.8) */
export async function callStructured<T>(c: StructuredCall<T>, simulate?: () => T): Promise<CallOutcome<T>> {
  const model = modelFor(c.role);
  if (!aiConfigured()) {
    if (simulate && simulationAllowed()) {
      return { status: "simulado", data: simulate(), model: "simulado-local", usage: { inputTokens: 0, outputTokens: 0, latencyMs: 0, attempts: 0 }, simulated: true };
    }
    return { status: "indisponivel", error: "IA não configurada", model, usage: { inputTokens: 0, outputTokens: 0, latencyMs: 0, attempts: 0 } };
  }
  let total = { inputTokens: 0, outputTokens: 0, latencyMs: 0 };
  for (let attempt = 1; attempt <= 2; attempt++) {
    const r = await once(c, model);
    total = { inputTokens: total.inputTokens + r.usage.inputTokens, outputTokens: total.outputTokens + r.usage.outputTokens, latencyMs: total.latencyMs + r.usage.latencyMs };
    if (r.ok) return { status: "ok", data: r.data, model, usage: { ...total, attempts: attempt }, simulated: false };
    if (!r.transient || attempt === 2) return { status: r.kind, error: r.error, model, usage: { ...total, attempts: attempt }, raw: r.raw };
    await new Promise((res) => setTimeout(res, 800));
  }
  return { status: "erro", error: "inalcançável", model, usage: { ...total, attempts: 2 } };
}

export async function embed(text: string): Promise<number[] | null> {
  if (!aiConfigured()) return null;
  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${env.OPENAI_API_KEY}` },
    body: JSON.stringify({ model: modelFor("embedding"), input: text.slice(0, 8000) }),
  });
  if (!res.ok) return null;
  const body = (await res.json()) as { data?: Array<{ embedding: number[] }> };
  return body.data?.[0]?.embedding ?? null;
}
