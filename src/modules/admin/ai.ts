import "server-only";
/** Registro e acompanhamento de uso de IA (7.9, 7.10, 12.7). Alertas 70/90/100% do orçamento. */
import { and, eq, gte, sql, sum } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import type { CallOutcome } from "@/integrations/openai/client";
import { raiseAlert } from "./audit";
import { AI_BUDGET_ALERTS } from "@/config/plans";
import { monthKey } from "@/lib/time";

export async function logAiUsage(p: { userId: string | null; plan?: string | null; feature: string; outcome: CallOutcome<unknown>; promptVersion?: string; requestId?: string }) {
  const db = await getDb();
  const [model] = await db.select().from(schema.aiModels).where(and(eq(schema.aiModels.identifier, p.outcome.model), eq(schema.aiModels.active, true)));
  const cost = model?.inputPricePerMtokUsd && model.outputPricePerMtokUsd ? (p.outcome.usage.inputTokens * model.inputPricePerMtokUsd + p.outcome.usage.outputTokens * model.outputPricePerMtokUsd) / 1_000_000 : 0;
  await db.insert(schema.aiUsage).values({
    userId: p.userId, plan: p.plan ?? null, feature: p.feature, model: p.outcome.model, promptVersion: p.promptVersion, inputTokens: p.outcome.usage.inputTokens,
    outputTokens: p.outcome.usage.outputTokens, costUsd: cost, latencyMs: p.outcome.usage.latencyMs, status: p.outcome.status === "simulado" ? "simulado" : p.outcome.status, requestId: p.requestId,
  });
  if (p.outcome.status === "invalido") await raiseAlert("avaliacao_invalida", "info", `Saída inválida de IA em ${p.feature}`, `inv:${p.feature}:${new Date().toISOString().slice(0, 13)}`);
  if (p.outcome.status === "erro" || p.outcome.status === "timeout") await raiseAlert("falha_ia", "prioritario", `Falha de IA em ${p.feature}: ${"error" in p.outcome ? p.outcome.error : ""}`, `err:${p.feature}:${new Date().toISOString().slice(0, 13)}`);
  await checkBudget();
}

export async function monthAiCostUsd(now = new Date()) {
  const db = await getDb();
  const start = new Date(`${monthKey(now)}-01T03:00:00Z`);
  const [r] = await db.select({ c: sum(schema.aiUsage.costUsd) }).from(schema.aiUsage).where(gte(schema.aiUsage.createdAt, start));
  return Number(r.c ?? 0);
}

async function checkBudget() {
  const db = await getDb();
  const [cfg] = await db.select().from(schema.appConfig).where(eq(schema.appConfig.key, "ai_budget_monthly_usd"));
  const budget = Number((cfg?.value as { value?: number })?.value ?? 0);
  if (!budget) return;
  const spent = await monthAiCostUsd();
  const month = monthKey(new Date());
  for (const t of AI_BUDGET_ALERTS) {
    if (spent >= budget * t) {
      const sev = t >= 1 ? "critico" : t >= 0.9 ? "prioritario" : "preventivo";
      await raiseAlert("orcamento_ia", sev, `Gasto de IA atingiu ${Math.round(t * 100)}% do orçamento mensal (US$ ${spent.toFixed(2)} de ${budget}).`, `budget:${month}:${t}`);
    }
  }
}

export async function aiDashboard(days = 30) {
  const db = await getDb();
  const since = new Date(Date.now() - days * 86_400_000);
  const byFeature = await db
    .select({ feature: schema.aiUsage.feature, model: schema.aiUsage.model, status: schema.aiUsage.status, calls: sql<number>`count(*)::int`, input: sql<number>`coalesce(sum(${schema.aiUsage.inputTokens}),0)::int`, output: sql<number>`coalesce(sum(${schema.aiUsage.outputTokens}),0)::int`, cost: sql<number>`coalesce(sum(${schema.aiUsage.costUsd}),0)`, latency: sql<number>`coalesce(avg(${schema.aiUsage.latencyMs}),0)::int` })
    .from(schema.aiUsage)
    .where(gte(schema.aiUsage.createdAt, since))
    .groupBy(schema.aiUsage.feature, schema.aiUsage.model, schema.aiUsage.status);
  const byPlan = await db
    .select({ plan: schema.aiUsage.plan, calls: sql<number>`count(*)::int`, cost: sql<number>`coalesce(sum(${schema.aiUsage.costUsd}),0)`, users: sql<number>`count(distinct ${schema.aiUsage.userId})::int` })
    .from(schema.aiUsage)
    .where(gte(schema.aiUsage.createdAt, since))
    .groupBy(schema.aiUsage.plan);
  const reported = await db.select({ n: sql<number>`count(*)::int` }).from(schema.aiEvaluations).where(and(eq(schema.aiEvaluations.reportedByUser, true), gte(schema.aiEvaluations.createdAt, since)));
  const invalid = await db.select({ n: sql<number>`count(*)::int` }).from(schema.aiEvaluations).where(and(eq(schema.aiEvaluations.valid, false), gte(schema.aiEvaluations.createdAt, since)));
  return { byFeature, byPlan, reported: reported[0].n, invalid: invalid[0].n, monthCostUsd: await monthAiCostUsd() };
}
