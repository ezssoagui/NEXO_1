"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Bookmark, BookmarkCheck, Pause, Play, Scissors, Timer, Undo2 } from "lucide-react";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Badge, Button } from "@/components/ui";
import type { PlayerQuestion } from "@/components/domain/question-player";
import { markdownToHtml } from "@/components/markdown";

type Ans = { selected?: string | null; marked?: boolean; eliminated?: string[]; confidence?: number | null };
const AREA: Record<string, string> = { LC: "Linguagens", MT: "Matemática", CN: "Natureza", CH: "Humanas" };

/**
 * Prova: navegação livre, marcação TEMPORÁRIA de questões para revisão (não são favoritos, 5.13),
 * eliminação visual, cronômetro conforme modalidade, sem IA/pistas/gabarito (5.9, 7.7).
 */
export function ExamPlayer(p: { attemptId: string; title: string; kind: string; durationMinutes: number | null; elapsedMs: number; paused: boolean; askConfidence: boolean; questions: PlayerQuestion[]; answers: Record<string, Ans> }) {
  const router = useRouter();
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Ans>>(p.answers);
  const [elapsed, setElapsed] = useState(p.elapsedMs);
  const [paused, setPaused] = useState(p.paused);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const q = p.questions[idx];
  const a = answers[q.id] ?? {};
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setElapsed((e) => e + 1000), 1000);
    return () => clearInterval(t);
  }, [paused]);
  const remainingMs = p.durationMinutes ? p.durationMinutes * 60_000 - elapsed : null;
  useEffect(() => {
    if (remainingMs !== null && remainingMs <= 0 && !finishing) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingMs]);
  const save = async (patch: Ans) => {
    setAnswers((s) => ({ ...s, [q.id]: { ...(s[q.id] ?? {}), ...patch } }));
    await api(`/api/simulados/${p.attemptId}/resposta`, { questionId: q.id, ...patch }).catch(() => {});
  };
  const finish = async () => {
    setFinishing(true);
    await api(`/api/simulados/${p.attemptId}/finalizar`, {});
    router.push(`/simulados/${p.attemptId}/resultado`);
  };
  const clock = (ms: number) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  };
  const answered = useMemo(() => p.questions.filter((x) => answers[x.id]?.selected).length, [answers, p.questions]);
  const canPause = p.kind !== "oficial";

  return (
    <div className="grid grid-cols-12 gap-6">
      <div className="col-span-12 lg:col-span-9">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="font-semibold text-ink">{p.title}</span>
            <Badge tone="soft">Questão {idx + 1} de {p.questions.length}</Badge>
            {q.areaCode && <Badge tone="neutral">{AREA[q.areaCode]}</Badge>}
            {q.isSyntheticSample && <Badge tone="accent">Amostra sintética</Badge>}
          </div>
          <div className="flex items-center gap-2">
            <span className={cn("flex items-center gap-1.5 rounded-xl bg-surface px-3 py-2 text-sm font-bold ring-1 ring-line", remainingMs !== null && remainingMs < 15 * 60_000 ? "text-danger" : "text-ink")}><Timer className="h-4 w-4" /> {remainingMs !== null ? clock(remainingMs) : clock(elapsed)}<span className="text-[10px] font-normal text-muted">{remainingMs !== null ? "restante" : "decorrido"}</span></span>
            {canPause && <Button size="sm" variant="secondary" onClick={async () => { const n = !paused; setPaused(n); await api(`/api/simulados/${p.attemptId}/pausa`, { pause: n }); if (n) router.push("/simulados"); }}>{paused ? <><Play className="h-3.5 w-3.5" /> Retomar</> : <><Pause className="h-3.5 w-3.5" /> Pausar</>}</Button>}
          </div>
        </div>
        <article className="rounded-2xl border border-line bg-surface p-6 shadow-card">
          {q.supportText && <blockquote className="mb-4 rounded-xl bg-surface-2 px-4 py-3 text-[15px] italic leading-relaxed text-ink">{q.supportText}{q.supportSource && <footer className="mt-2 text-[11px] not-italic text-muted">{q.supportSource}</footer>}</blockquote>}
          {q.images?.map((img) => <img key={img.url} src={img.url} alt={img.alt} className="mx-auto mb-4 max-h-72 rounded-lg" />)}
          <div className="prose-nexo text-ink" dangerouslySetInnerHTML={{ __html: markdownToHtml(q.stem) }} />{q.command && <p className="mt-4 rounded-xl bg-surface-2 p-4 text-base font-bold text-ink">{q.command}</p>}
          <div className="mt-6 space-y-3" role="radiogroup" aria-label="Alternativas">
            {q.alternatives.map((alt) => {
              const sel = a.selected === alt.letter;
              const el = a.eliminated?.includes(alt.letter);
              return (
                <div key={alt.letter} className={cn("flex items-stretch rounded-2xl border-[1.5px] transition", sel ? "border-primary-2 ring-2 ring-primary-2/20" : "border-line hover:border-primary-2/60", el && "opacity-55")}>
                  <button type="button" role="radio" aria-checked={sel} onClick={() => !el && save({ selected: sel ? null : alt.letter })} className="flex flex-1 items-center gap-4 p-4 text-left">
                    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold", sel ? "bg-primary text-white" : "bg-surface-2 text-ink")}>{alt.letter}</span>
                    <span className={cn("text-[15px] text-ink", el && "line-through")}>{alt.text}</span>{alt.imageUrl && <img src={alt.imageUrl} alt={`Alternativa ${alt.letter}`} className="max-h-24 rounded-lg" />}
                  </button>
                  <button type="button" aria-label={el ? `Restaurar ${alt.letter}` : `Descartar ${alt.letter}`} onClick={() => save({ eliminated: el ? (a.eliminated ?? []).filter((x) => x !== alt.letter) : [...(a.eliminated ?? []), alt.letter], selected: sel ? null : a.selected })} className="px-4 text-subtle hover:text-danger">{el ? <Undo2 className="h-4 w-4" /> : <Scissors className="h-4 w-4" />}</button>
                </div>
              );
            })}
          </div>
          {p.askConfidence && (
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-muted">
              Confiança (opcional):
              {[[1, "Baixa"], [2, "Média"], [3, "Alta"]].map(([v, l]) => <button key={v} type="button" onClick={() => save({ confidence: a.confidence === v ? null : (v as number) })} className={cn("rounded-full px-3 py-1 font-semibold", a.confidence === v ? "bg-primary text-white" : "bg-surface-2 text-ink")}>{l}</button>)}
            </div>
          )}
        </article>
        <div className="mt-4 flex items-center justify-between">
          <Button variant="ghost" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>Anterior</Button>
          <button type="button" onClick={() => save({ marked: !a.marked })} className={cn("flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold", a.marked ? "bg-accent-soft text-accent-text" : "text-muted hover:bg-surface-2")}>{a.marked ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />} {a.marked ? "Marcada para revisar" : "Marcar para revisar"}</button>
          <Button disabled={idx === p.questions.length - 1} onClick={() => setIdx(idx + 1)}>Próxima</Button>
        </div>
      </div>
      <aside className="col-span-12 lg:col-span-3">
        <div className="sticky top-24 rounded-2xl border border-line bg-surface p-4">
          <p className="mb-3 text-xs font-semibold text-ink">{answered} de {p.questions.length} respondidas</p>
          <div className="grid grid-cols-6 gap-1.5">
            {p.questions.map((x, i) => {
              const ax = answers[x.id];
              return <button key={x.id} type="button" onClick={() => setIdx(i)} aria-label={`Questão ${i + 1}`} className={cn("relative h-8 rounded-lg text-[11px] font-bold", i === idx ? "bg-primary text-white" : ax?.selected ? "bg-soft text-primary dark:text-link" : "bg-surface-2 text-muted")}>{i + 1}{ax?.marked && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-accent" />}</button>;
            })}
          </div>
          <div className="mt-4 space-y-1 text-[11px] text-muted"><p><span className="mr-1 inline-block h-2 w-2 rounded-full bg-accent" />marcada para revisar</p><p>Sem gabarito ou ajuda durante a prova.</p></div>
          {!confirmFinish ? (
            <Button variant="accent" className="mt-4 w-full" onClick={() => setConfirmFinish(true)}>Finalizar simulado</Button>
          ) : (
            <div className="mt-4 space-y-2 rounded-xl bg-warning-soft p-3 text-xs text-ink">
              <p>{p.questions.length - answered > 0 ? `${p.questions.length - answered} questões em branco.` : "Todas respondidas."} Finalizar agora?</p>
              <div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => setConfirmFinish(false)}>Voltar</Button><Button size="sm" disabled={finishing} onClick={finish}>{finishing ? "Corrigindo…" : "Finalizar"}</Button></div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
