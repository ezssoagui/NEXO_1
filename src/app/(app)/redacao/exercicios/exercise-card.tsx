"use client";
import { useState } from "react";
import { api, requestId } from "@/lib/client";
import { Badge, Button, Card, textareaClass } from "@/components/ui";

type Feedback = { adequacy: string; feedback: string; improvements: string[]; simulated?: boolean };

export function ExerciseCard({ exercise, last }: { exercise: { id: string; competency: number; title: string; prompt: string; guidance: string }; last: { answer: string; feedback: Feedback } | null }) {
  const [answer, setAnswer] = useState("");
  const [fb, setFb] = useState<Feedback | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reqId, setReqId] = useState(requestId);
  return (
    <Card>
      <div className="mb-2 flex items-center gap-2"><Badge tone="soft">C{exercise.competency}</Badge><h3 className="text-base font-bold text-ink">{exercise.title}</h3></div>
      <p className="text-sm text-ink">{exercise.prompt}</p>
      <details className="mt-2 text-xs text-muted"><summary className="cursor-pointer font-semibold">Orientação</summary><p className="mt-1">{exercise.guidance}</p></details>
      <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} rows={5} className={`${textareaClass} mt-3`} placeholder="Escreva sua resposta (sem sugestões de IA durante a escrita)" />
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
      <Button size="sm" className="mt-3" disabled={busy || answer.trim().length < 20} onClick={async () => {
        setBusy(true); setError(null);
        try { const r = await api<{ status: string; feedback: Feedback | null }>("/api/redacao/exercicios", { exerciseId: exercise.id, answer, requestId: reqId }); setStatus(r.status); setFb(r.feedback); setReqId(requestId()); }
        catch (e) { setError((e as Error).message); } finally { setBusy(false); }
      }}>{busy ? "Avaliando…" : "Enviar para avaliação"}</Button>
      {status && status !== "avaliada" && <p className="mt-3 rounded-xl bg-warning-soft px-3 py-2 text-xs text-ink">Avaliação indisponível agora; nenhuma franquia foi consumida.</p>}
      {(fb ?? last?.feedback) && (
        <div className="mt-4 rounded-xl bg-surface-2 p-4 text-sm">
          {(fb ?? last!.feedback).simulated && <p className="mb-2 text-[11px] text-accent-text">Avaliação simulada do ambiente local (sem IA).</p>}
          <Badge tone="soft">{(fb ?? last!.feedback).adequacy}</Badge>
          <p className="mt-2 text-ink">{(fb ?? last!.feedback).feedback}</p>
          <ul className="mt-2 list-disc pl-5 text-xs text-muted">{(fb ?? last!.feedback).improvements.map((i) => <li key={i}>{i}</li>)}</ul>
        </div>
      )}
    </Card>
  );
}
