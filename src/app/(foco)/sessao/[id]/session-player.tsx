"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BookOpen, CheckCircle2, ChevronDown, Layers, ListOrdered, Pause, Play, Sparkles } from "lucide-react";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, LinkButton, Notice } from "@/components/ui";
import { markdownToHtml } from "@/components/markdown";
import { QuestionPlayer, CorrectionPanel, type Correction, type PlayerQuestion } from "@/components/domain/question-player";
import { ExplanationBox } from "@/components/domain/explanation-box";
import { FlashcardReviewer } from "@/components/domain/flashcard-reviewer";

export type SessionActivityView =
  | { kind: "teoria"; title: string; minutes: number; body: string; reason: string; lessonId: string }
  | { kind: "questao"; q: PlayerQuestion }
  | { kind: "explicacao"; activityId: string; prompt: string }
  | { kind: "flashcards"; cards: Array<{ id: string; front: string; back: string }> }
  | { kind: "indisponivel"; text: string };

const LABEL = (a: SessionActivityView, i: number) => a.kind === "teoria" ? `Teoria: ${a.title}` : a.kind === "questao" ? `Questão ${i + 1}` : a.kind === "explicacao" ? "Explicação ativa" : a.kind === "flashcards" ? `Flashcards (${a.cards.length})` : "Indisponível";
const ICON = { teoria: BookOpen, questao: ListOrdered, explicacao: Sparkles, flashcards: Layers, indisponivel: ListOrdered } as const;

/** Uma atividade por vez; composição fixa; sem gráficos, ranking ou distrações (10.5) */
export function SessionPlayer(p: {
  sessionId: string; title: string; subtitle: string; category: string; status: string; startIndex: number;
  results: Array<{ index: number; selected?: string | null }>; activities: SessionActivityView[]; notes: string[];
  corrections: Correction[]; explanationQuota: { remaining: number | null; limit: number | null }; contentSlug: string | null;
}) {
  const router = useRouter();
  const total = p.activities.length;
  const [idx, setIdx] = useState(Math.min(p.startIndex, Math.max(0, total - 1)));
  const [done, setDone] = useState<Set<number>>(new Set(p.results.map((r) => r.index)));
  const [answers, setAnswers] = useState<Record<number, string | null>>(Object.fromEntries(p.results.map((r) => [r.index, r.selected ?? null])));
  const [menu, setMenu] = useState(false);
  const [paused, setPaused] = useState(p.status === "pausada");
  const [finishing, setFinishing] = useState(false);

  const record = async (index: number, outcome: Record<string, unknown>) => {
    setDone((d) => new Set(d).add(index));
    await api(`/api/sessoes/${p.sessionId}`, { action: "resultado", index, outcome }).catch(() => {});
  };
  const next = () => setIdx((i) => Math.min(total - 1, i + 1));

  if (p.status === "concluida") {
    const correct = p.corrections.filter((c) => c.isCorrect).length;
    return (
      <div className="mx-auto max-w-4xl">
        <Card className="mb-6 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
          <h1 className="mt-3 font-display text-2xl font-extrabold text-ink">Sessão concluída</h1>
          <p className="mt-1 text-sm text-muted">{p.title} · {p.category}{p.corrections.length ? ` · ${correct} de ${p.corrections.length} questões corretas` : ""}</p>
          <p className="mt-2 text-xs text-muted">Seu desempenho alimenta as próximas recomendações — a sessão em si não muda depois de iniciada.</p>
          <div className="mt-4 flex justify-center gap-2"><LinkButton href="/inicio">Voltar ao início</LinkButton>{p.contentSlug && <LinkButton href={`/estudar/conteudo/${p.contentSlug}`} variant="secondary">Ver conteúdo</LinkButton>}</div>
        </Card>
        {p.corrections.length > 0 && <h2 className="mb-3 text-lg font-bold text-ink">Correção das questões</h2>}
        <div className="space-y-4">{p.corrections.map((c) => <CorrectionPanel key={c.attemptId} c={c} />)}</div>
      </div>
    );
  }

  const a = p.activities[idx];
  const Icon = a ? ICON[a.kind] : ListOrdered;
  return (
    <div className="mx-auto max-w-5xl">
      <div className="sticky top-16 z-10 -mx-4 mb-6 border-b border-line bg-bg/95 px-4 pb-3 pt-1 backdrop-blur md:top-20 md:-mx-8 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs text-muted">{p.subtitle} · <Badge tone="soft">{p.category}</Badge></p>
            <h1 className="truncate text-lg font-bold text-ink">{p.title}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setMenu((m) => !m)} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-muted hover:bg-surface-2" aria-expanded={menu}>Sequência <ChevronDown className={cn("h-3.5 w-3.5 transition", menu && "rotate-180")} /></button>
            <Button size="sm" variant="secondary" onClick={async () => { const nextPaused = !paused; setPaused(nextPaused); await api(`/api/sessoes/${p.sessionId}`, { action: nextPaused ? "pausar" : "retomar" }); if (nextPaused) router.push("/inicio"); }}>{paused ? <><Play className="h-3.5 w-3.5" /> Retomar</> : <><Pause className="h-3.5 w-3.5" /> Pausar sessão</>}</Button>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-soft"><div className="h-full rounded-full bg-primary dark:bg-link" style={{ width: `${(done.size / total) * 100}%` }} /></div>
          <span className="text-[11px] font-semibold text-muted">{Math.round((done.size / total) * 100)}% concluído</span>
        </div>
        {menu && (
          <ol className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {p.activities.map((x, i) => {
              const I = ICON[x.kind];
              return <li key={i}><button type="button" onClick={() => { setIdx(i); setMenu(false); }} className={cn("flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs", i === idx ? "bg-primary text-white" : done.has(i) ? "bg-soft text-ink" : "bg-surface text-muted ring-1 ring-line")}>{done.has(i) ? <CheckCircle2 className="h-3.5 w-3.5" /> : <I className="h-3.5 w-3.5" />} {LABEL(x, p.activities.slice(0, i).filter((y) => y.kind === "questao").length)}</button></li>;
            })}
          </ol>
        )}
      </div>

      {p.notes.length > 0 && idx === 0 && <Notice className="mb-4">{p.notes.join(" ")}</Notice>}

      {a?.kind === "teoria" && (
        <Card className="p-7">
          <p className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted"><Icon className="h-4 w-4" /> {a.reason} · {a.minutes} min</p>
          <h2 className="mb-4 text-xl font-bold text-ink">{a.title}</h2>
          <div className="prose-nexo text-ink" dangerouslySetInnerHTML={{ __html: markdownToHtml(a.body) }} />
          <div className="mt-6 flex justify-end"><Button onClick={async () => { await record(idx, { read: true }); await api(`/api/aulas/${a.lessonId}/concluir`, {}).catch(() => {}); next(); }}>Concluí a leitura</Button></div>
        </Card>
      )}
      {a?.kind === "questao" && (
        <QuestionPlayer key={idx} q={a.q} mode="bateria" initialSelected={answers[idx] ?? null} position={{ index: p.activities.slice(0, idx).filter((y) => y.kind === "questao").length, total: p.activities.filter((y) => y.kind === "questao").length }} onAnswered={async (r) => {
          setAnswers((s) => ({ ...s, [idx]: r.selected }));
          await record(idx, { selected: r.selected, eliminated: r.eliminated, timeMs: r.timeMs });
          next();
        }} />
      )}
      {a?.kind === "explicacao" && (
        <div>
          <ExplanationBox activityId={a.activityId} prompt={a.prompt} quota={p.explanationQuota} onDone={async (r) => { await record(idx, { explanationId: r.id, status: r.status }); }} />
          <div className="mt-4 flex justify-end"><Button variant="ghost" onClick={async () => { if (!done.has(idx)) await record(idx, { skipped: true }); next(); }}>Seguir</Button></div>
        </div>
      )}
      {a?.kind === "flashcards" && <FlashcardReviewer cards={a.cards} onFinish={async () => { await record(idx, { reviewed: a.cards.length }); next(); }} />}
      {a?.kind === "indisponivel" && <Notice>{a.text}</Notice>}

      <div className="mt-8 flex items-center justify-between rounded-2xl border border-line bg-surface p-4">
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>Anterior</Button>
          <Button variant="ghost" size="sm" disabled={idx >= total - 1} onClick={next}>Próxima</Button>
        </div>
        <Button variant="accent" disabled={finishing || done.size === 0} onClick={async () => { setFinishing(true); await api(`/api/sessoes/${p.sessionId}`, { action: "concluir" }); router.refresh(); }}>{finishing ? "Concluindo…" : "Concluir sessão"}</Button>
      </div>
      {paused && <p className="mt-3 text-center text-xs text-muted">Sessão pausada — retome quando quiser; nada se perde.</p>}
      <p className="mt-6 text-center text-[11px] text-muted"><Link href="/inicio" className="hover:text-ink">Sair e continuar depois</Link></p>
    </div>
  );
}
