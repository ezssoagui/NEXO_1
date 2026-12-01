"use client";
import { useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { api, requestId as newRequestId } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Badge, Button, textareaClass } from "@/components/ui";

type Result = { id: string; status: string; score: number | null; feedback: { justification: string; feedback: string; nextStep: string; keyPointsHit: string[]; misconceptions: string[]; simulated?: boolean } | null };
const SCORE = ["Insuficiente", "Parcial", "Adequada", "Profunda"];
const MAX = 1200;

/** Explicação ativa (2.5, 5.4, 7.4): texto digitado, sem pistas antes do envio; avaliação de conteúdo, não de estilo */
export function ExplanationBox({ activityId, prompt, quota, onDone }: { activityId: string; prompt: string; quota?: { remaining: number | null; limit: number | null }; onDone?: (r: Result) => void }) {
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [reqId] = useState(newRequestId);
  const [reported, setReported] = useState(false);
  const submit = async () => {
    setSending(true);
    setError(null);
    try {
      const r = await api<Result>("/api/explicacoes", { activityId, answer, requestId: reqId });
      setResult(r);
      onDone?.(r);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  };
  return (
    <section className="rounded-2xl border border-line bg-surface p-6 shadow-card">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-lg font-bold text-ink"><Sparkles className="h-5 w-5 text-primary-2" /> Explicação ativa</h3>
        <Badge tone="soft">Compreensão conceitual</Badge>
      </div>
      <div className="rounded-2xl bg-surface-2 p-5">
        <p className="text-[15px] font-medium leading-relaxed text-ink">{prompt}</p>
        {!result ? (
          <>
            <textarea value={answer} onChange={(e) => setAnswer(e.target.value.slice(0, MAX))} rows={6} placeholder="Digite sua explicação aqui, sem consultar pistas…" className={cn(textareaClass, "mt-4 bg-surface")} aria-label="Sua explicação" />
            <div className="mt-1 text-right text-[11px] font-semibold text-muted">{answer.length} / {MAX} caracteres</div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-md text-xs text-muted">Sem ajuda ou pistas durante a resposta. A avaliação verifica sua compreensão do conceito.{quota && quota.limit !== null ? ` Restam ${quota.remaining} hoje.` : ""}</p>
              <Button onClick={submit} disabled={answer.trim().length < 20 || sending}>{sending ? "Avaliando…" : "Enviar explicação"} <Send className="h-4 w-4" /></Button>
            </div>
            {error && <p className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">{error}</p>}
          </>
        ) : result.status === "avaliada" && result.feedback ? (
          <div className="mt-4 space-y-3">
            {result.feedback.simulated && <p className="rounded-xl border border-dashed border-accent bg-warning-soft px-3 py-2 text-xs text-ink">Avaliação simulada do ambiente local (sem IA configurada): não gera evidência nem consome franquia.</p>}
            <div className="flex items-center gap-2">
              <Badge tone={result.score! >= 2 ? "success" : result.score === 1 ? "accent" : "danger"}>{SCORE[result.score ?? 0]} ({result.score}/3)</Badge>
            </div>
            <p className="text-sm text-ink">{result.feedback.feedback}</p>
            {result.feedback.keyPointsHit.length > 0 && <p className="text-xs text-muted"><strong className="text-ink">Pontos contemplados:</strong> {result.feedback.keyPointsHit.join("; ")}</p>}
            {result.feedback.misconceptions.length > 0 && <p className="text-xs text-danger"><strong>Atenção:</strong> {result.feedback.misconceptions.join("; ")}</p>}
            <p className="text-xs text-muted"><strong className="text-ink">Próximo passo:</strong> {result.feedback.nextStep}</p>
            <details className="text-xs text-muted"><summary className="cursor-pointer">Ver justificativa</summary><p className="mt-1">{result.feedback.justification}</p></details>
            {!reported ? <button type="button" className="text-[11px] font-semibold text-muted hover:text-ink" onClick={async () => { await api(`/api/explicacoes/${result.id}/reportar`, { message: "Avaliação considerada inadequada pelo estudante." }); setReported(true); }}>Reportar avaliação inadequada</button> : <p className="text-[11px] text-muted">Obrigado, vamos revisar.</p>}
          </div>
        ) : (
          <p className="mt-4 rounded-xl bg-warning-soft px-3 py-2 text-sm text-ink">
            {result.status === "indisponivel" ? "A avaliação por IA está indisponível agora. Nenhuma franquia foi consumida — você pode seguir com atividades sem IA." : "Não foi possível avaliar sua explicação. Nenhuma franquia foi consumida e seu domínio não foi alterado. Tente novamente mais tarde."}
          </p>
        )}
      </div>
    </section>
  );
}
