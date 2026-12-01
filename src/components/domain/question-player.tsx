"use client";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Columns2, Eye, EyeOff, Flag, Rows3, Scissors, SkipForward, Timer, Undo2, XCircle, ZoomIn } from "lucide-react";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Badge, Button } from "@/components/ui";
import { markdownToHtml } from "@/components/markdown";
import { FeedbackButton } from "@/components/layout/topbar-client";

export type PlayerQuestion = {
  id: string; year?: number; editionType?: string; areaCode?: string; difficulty: string; difficultySource?: string;
  stem: string; supportText?: string | null; supportSource?: string | null; command?: string | null;
  alternatives: Array<{ letter: string; text: string; imageUrl?: string | null }>; images?: Array<{ url: string; alt: string }>;
  isSyntheticSample?: boolean; isTwin?: boolean; provisional?: boolean; classification?: Array<{ subtopic: string; discipline: string; role: string; officialSkill: string | null }>;
};

export type Correction = {
  attemptId: string; questionId: string; selected: string | null; isCorrect: boolean; answerKey: string; solution: string | null;
  cpe: { steps: ReadonlyArray<{ id: string; title: string; prompt: string }>; alternatives: string[] } | null; errorClassification: boolean; errorType?: string | null;
};

const AREA: Record<string, string> = { LC: "Linguagens", MT: "Matemática", CN: "Natureza", CH: "Humanas" };
const DIFF: Record<string, string> = { facil: "Fácil", media: "Média", dificil: "Difícil" };

/**
 * mode="avulsa": correção logo após confirmar (2.4).
 * mode="bateria": registra a resposta e segue, correção apenas ao final (listas, sessões).
 * Nenhuma IA, pista ou gabarito durante a resolução (7.7).
 */
export function QuestionPlayer({ q, mode, onAnswered, initialLayout = "vertical", showTimerDefault = false, position, initialSelected }: {
  q: PlayerQuestion; mode: "avulsa" | "bateria"; onAnswered?: (a: { selected: string | null; eliminated: string[]; timeMs: number; correction?: Correction }) => void;
  initialLayout?: "vertical" | "dividido"; showTimerDefault?: boolean; position?: { index: number; total: number }; initialSelected?: string | null;
}) {
  const [selected, setSelected] = useState<string | null>(initialSelected ?? null);
  const [eliminated, setEliminated] = useState<Set<string>>(new Set());
  const [layout, setLayout] = useState(initialLayout);
  const [showTimer, setShowTimer] = useState(showTimerDefault);
  const [elapsed, setElapsed] = useState(0);
  const [zoom, setZoom] = useState<string | null>(null);
  const [correction, setCorrection] = useState<Correction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const started = useRef(Date.now());

  useEffect(() => {
    setSelected(initialSelected ?? null);
    setEliminated(new Set());
    setCorrection(null);
    setError(null);
    started.current = Date.now();
    setElapsed(0);
  }, [q.id, initialSelected]);
  useEffect(() => {
    const t = setInterval(() => setElapsed(Date.now() - started.current), 1000);
    return () => clearInterval(t);
  }, [q.id]);

  const toggleElim = (l: string) => {
    if (correction) return;
    setEliminated((s) => {
      const n = new Set(s);
      if (n.has(l)) n.delete(l);
      else n.add(l);
      return n;
    });
    if (selected === l) setSelected(null);
  };
  const confirm = async (skip = false) => {
    const timeMs = Date.now() - started.current;
    if (mode === "bateria") {
      onAnswered?.({ selected: skip ? null : selected, eliminated: [...eliminated], timeMs });
      return;
    }
    if (!selected) return;
    setSending(true);
    setError(null);
    try {
      const c = await api<Correction>("/api/questoes/responder", { questionId: q.id, selected, eliminated: [...eliminated], timeMs });
      setCorrection(c);
      onAnswered?.({ selected, eliminated: [...eliminated], timeMs, correction: c });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  const mm = String(Math.floor(elapsed / 60000)).padStart(2, "0");
  const ss = String(Math.floor((elapsed % 60000) / 1000)).padStart(2, "0");

  const alternatives = (
    <div className="space-y-3" role="radiogroup" aria-label="Alternativas">
      {q.alternatives.map((a) => {
        const isSel = selected === a.letter;
        const isElim = eliminated.has(a.letter);
        const isKey = correction && correction.answerKey === a.letter;
        const isWrongSel = correction && isSel && !correction.isCorrect;
        return (
          <div key={a.letter} className={cn("group flex items-stretch rounded-2xl border-[1.5px] bg-surface transition", isKey ? "border-success bg-success-soft" : isWrongSel ? "border-danger bg-danger-soft" : isSel ? "border-primary-2 ring-2 ring-primary-2/20" : "border-line hover:border-primary-2/60", isElim && !correction && "opacity-55")}>
            <button type="button" role="radio" aria-checked={isSel} disabled={Boolean(correction)} onClick={() => !isElim && setSelected(a.letter)} className="flex flex-1 items-center gap-4 p-4 text-left">
              <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold", isKey ? "bg-success text-white" : isWrongSel ? "bg-danger text-white" : isSel ? "bg-primary text-white" : "bg-surface-2 text-ink")}>{a.letter}</span>
              <span className={cn("text-[15px] leading-relaxed text-ink", isElim && "line-through")}>{a.text}</span>
              {a.imageUrl && <img src={a.imageUrl} alt={`Alternativa ${a.letter}`} className="max-h-24 rounded-lg" />}
              {isSel && !correction && <Badge tone="soft" className="ml-auto">Selecionada</Badge>}
              {isKey && <CheckCircle2 className="ml-auto h-5 w-5 text-success" />}
              {isWrongSel && <XCircle className="ml-auto h-5 w-5 text-danger" />}
            </button>
            {!correction && (
              <button type="button" onClick={() => toggleElim(a.letter)} title={isElim ? "Restaurar alternativa" : "Descartar alternativa"} aria-label={isElim ? `Restaurar alternativa ${a.letter}` : `Descartar alternativa ${a.letter}`} className="px-4 text-subtle hover:text-danger">
                {isElim ? <Undo2 className="h-4 w-4" /> : <Scissors className="h-4 w-4" />}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {position && <Badge tone="soft">Questão {position.index + 1} de {position.total}</Badge>}
          {q.isSyntheticSample ? <Badge tone="accent">Amostra sintética · não oficial</Badge> : q.isTwin ? <Badge tone="accent">Questão gêmea · acervo NEXO (não oficial)</Badge> : q.year ? <Badge tone="neutral">ENEM {q.year} {q.editionType && q.editionType !== "regular" ? `· ${q.editionType.toUpperCase()}` : "Regular"}</Badge> : null}
          {q.areaCode && <Badge tone="neutral">{AREA[q.areaCode]}</Badge>}
          {q.provisional && <Badge tone="outline">Transcrição não revisada pela equipe</Badge>}
          <Badge tone={q.difficulty === "dificil" ? "danger" : q.difficulty === "media" ? "accent" : "success"}>• {DIFF[q.difficulty]}</Badge>
          {q.classification?.filter((c) => c.role === "principal").map((c) => <Badge key={c.subtopic} tone="outline">{c.subtopic}</Badge>)}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setShowTimer((s) => !s)} className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-muted hover:bg-surface-2" aria-label={showTimer ? "Ocultar cronômetro" : "Mostrar cronômetro (opcional)"}>
            <Timer className="h-4 w-4" /> {showTimer ? `${mm}:${ss}` : "Cronômetro"} {showTimer ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
          <button type="button" onClick={() => setLayout((l) => (l === "vertical" ? "dividido" : "vertical"))} className="hidden rounded-xl p-2 text-muted hover:bg-surface-2 lg:block" aria-label={layout === "vertical" ? "Ver lado a lado" : "Ver em coluna"} title={layout === "vertical" ? "Enunciado e alternativas lado a lado" : "Alternativas abaixo do enunciado"}>
            {layout === "vertical" ? <Columns2 className="h-4 w-4" /> : <Rows3 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <div className={cn("grid gap-6", layout === "dividido" && "lg:grid-cols-[1.15fr_1fr]")}>
        <article className="rounded-2xl border border-line bg-surface p-6 shadow-card">
          {q.supportText && (
            <blockquote className="mb-4 rounded-xl bg-surface-2 px-4 py-3 text-[15px] italic leading-relaxed text-ink">
              {q.supportText}
              {q.supportSource && <footer className="mt-2 text-[11px] not-italic text-muted">{q.supportSource}</footer>}
            </blockquote>
          )}
          {q.images?.map((img) => (
            <figure key={img.url} className="mb-4 rounded-xl border border-line bg-surface-2 p-3">
              <img src={img.url} alt={img.alt} className="mx-auto max-h-72 rounded-lg" />
              <button type="button" onClick={() => setZoom(img.url)} className="mt-2 flex items-center gap-1 text-xs font-semibold text-link"><ZoomIn className="h-3.5 w-3.5" /> Ampliar</button>
            </figure>
          ))}
          <div className="prose-nexo text-ink" dangerouslySetInnerHTML={{ __html: markdownToHtml(q.stem) }} />
          {q.command && <p className="mt-4 rounded-xl bg-surface-2 p-4 text-lg font-bold text-ink">{q.command}</p>}
          {layout === "vertical" && <div className="mt-6">{alternatives}</div>}
        </article>
        {layout === "dividido" && <div>{alternatives}</div>}
      </div>

      {error && <p className="mt-4 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger" role="alert">{error}</p>}
      {!correction && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-3 shadow-sm">
          <p className="px-2 text-xs text-muted">Selecione uma alternativa. Use a tesoura para descartar hipóteses durante o raciocínio.</p>
          <div className="flex gap-2">
            {mode === "bateria" && <Button variant="ghost" onClick={() => confirm(true)}><SkipForward className="h-4 w-4" /> Pular por enquanto</Button>}
            <Button onClick={() => confirm(false)} disabled={!selected || sending}>{sending ? "Enviando…" : mode === "bateria" ? "Salvar e avançar" : "Confirmar resposta"} <CheckCircle2 className="h-4 w-4" /></Button>
          </div>
        </div>
      )}
      {correction && <CorrectionPanel c={correction} areaCode={q.areaCode} />}

      {zoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6" role="dialog" aria-modal="true" aria-label="Imagem ampliada" onClick={() => setZoom(null)}>
          <img src={zoom} alt="Imagem ampliada" className="max-h-full max-w-full rounded-xl bg-white" />
        </div>
      )}
    </div>
  );
}

const ERRORS = [["lacuna", "Lacuna de conteúdo"], ["conceitual", "Erro conceitual"], ["interpretativa", "Interpretação do texto"], ["aplicacao", "Aplicação de fórmula"], ["procedimental", "Procedimento / cálculo"], ["atencao", "Atenção"], ["nao_sei", "Não tenho certeza"]] as const;

/** Correção comentada (2.4) + classificação opcional (2.7) ou CPE (2.6) */
export function CorrectionPanel({ c, areaCode, showEquivalent = true }: { c: Correction; areaCode?: string; showEquivalent?: boolean }) {
  const [errorType, setErrorType] = useState<string | null>(c.errorType ?? null);
  const [equiv, setEquiv] = useState<{ kind: string; id?: string; reason?: string } | null>(null);
  return (
    <section className="mt-6 rounded-2xl border border-line bg-surface p-6 shadow-card">
      <div className={cn("mb-4 flex items-center gap-3 rounded-xl px-4 py-3", c.isCorrect ? "bg-success-soft text-success" : "bg-danger-soft text-danger")}>
        {c.isCorrect ? <CheckCircle2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
        <p className="text-sm font-semibold">{c.isCorrect ? "Resposta correta." : `Resposta incorreta. Gabarito: ${c.answerKey}.`}</p>
      </div>
      <h3 className="mb-2 text-lg font-bold text-ink">Resolução comentada</h3>
      {c.solution ? <div className="prose-nexo text-ink" dangerouslySetInnerHTML={{ __html: markdownToHtml(c.solution) }} /> : <p className="text-sm text-muted">Resolução comentada em produção pela equipe. O gabarito acima é o oficial do Inep.</p>}

      {!c.isCorrect && c.errorClassification && (
        <div className="mt-6 rounded-2xl border border-line bg-surface-2 p-5">
          <h4 className="flex items-center gap-2 text-sm font-bold text-ink"><Flag className="h-4 w-4 text-accent-text" /> Se quiser, conte qual foi o ponto crítico</h4>
          <p className="mt-1 text-xs text-muted">Opcional. Um erro isolado não prova sua causa: o NEXO cruza essa informação com outras evidências.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {ERRORS.map(([id, label]) => (
              <button key={id} type="button" onClick={async () => { setErrorType(id); await api(`/api/questoes/tentativas/${c.attemptId}/erro`, { errorType: id }).catch(() => {}); }} className={cn("rounded-xl border px-3 py-2 text-xs font-semibold", errorType === id ? "border-primary-2 bg-primary text-white" : "border-line bg-surface text-ink hover:border-primary-2")}>{label}</button>
            ))}
          </div>
        </div>
      )}
      {!c.isCorrect && c.cpe && <CpeFlow attemptId={c.attemptId} />}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <FeedbackButton targetKind="questao" targetId={c.questionId} label="Reportar erro na questão" />
        {showEquivalent && (
          <div className="flex items-center gap-2">
            {equiv?.kind === "nenhuma" && <span className="text-xs text-muted">{equiv.reason}</span>}
            {equiv && equiv.kind !== "nenhuma" && equiv.id && <a href={equiv.kind === "oficial" ? `/questoes/${equiv.id}` : `/questoes/gemea/${equiv.id}`} className="text-xs font-semibold text-link">Abrir questão equivalente →</a>}
            {!equiv && <Button size="sm" variant="soft" onClick={async () => setEquiv(await api(`/api/questoes/${c.questionId}/equivalente`, {}))}>Praticar questão equivalente</Button>}
          </div>
        )}
      </div>
    </section>
  );
}

/** CPE: Comando, Prova e Eliminação — etapas dispensáveis, sem formulário obrigatório (2.6) */
function CpeFlow({ attemptId }: { attemptId: string }) {
  const [opts, setOpts] = useState<{ commandOptions: string[]; evidenceOptions: string[]; reasonOptions: string[] } | null>(null);
  const [open, setOpen] = useState(false);
  const [ans, setAns] = useState<{ comando?: string; prova?: string; eliminacao?: string }>({});
  const [result, setResult] = useState<{ checks: Record<string, boolean | null>; expected: Record<string, string | null> } | null>(null);
  const load = async () => {
    setOpen(true);
    if (!opts) setOpts(await api(`/api/questoes/tentativas/${attemptId}/cpe`, undefined, "GET"));
  };
  const steps: Array<{ key: "comando" | "prova" | "eliminacao"; title: string; prompt: string; options?: string[] }> = [
    { key: "comando", title: "Comando", prompt: "O que exatamente a questão pede?", options: opts?.commandOptions },
    { key: "prova", title: "Prova", prompt: "Qual trecho sustenta a resposta correta?", options: opts?.evidenceOptions },
    { key: "eliminacao", title: "Eliminação", prompt: "Por que a alternativa que você marcou é incompatível?", options: opts?.reasonOptions },
  ];
  return (
    <div className="mt-6 rounded-2xl border border-line bg-surface-2 p-5">
      <h4 className="text-sm font-bold text-ink">Método CPE — Comando, Prova e Eliminação</h4>
      <p className="mt-1 text-xs text-muted">Opcional: reconstrua o raciocínio para entender o erro. Pule as etapas que você já domina.</p>
      {!open && <Button size="sm" variant="secondary" className="mt-3" onClick={load}>Fazer o CPE</Button>}
      {open && opts && (
        <div className="mt-4 space-y-4">
          {steps.map((s) => (
            <fieldset key={s.key}>
              <legend className="mb-1.5 text-xs font-semibold text-ink">{s.title} — <span className="font-normal text-muted">{s.prompt}</span></legend>
              <div className="grid gap-1.5">
                {s.options?.map((o) => {
                  const chosen = ans[s.key] === o;
                  const verdict = result && chosen ? result.checks[s.key] : null;
                  const expected = result && result.expected[s.key] === o;
                  return (
                    <button key={o} type="button" disabled={Boolean(result)} onClick={() => setAns((a) => ({ ...a, [s.key]: a[s.key] === o ? undefined : o }))} className={cn("rounded-xl border px-3 py-2 text-left text-xs", expected ? "border-success bg-success-soft text-success" : verdict === false ? "border-danger bg-danger-soft text-danger" : chosen ? "border-primary-2 bg-surface text-ink" : "border-line bg-surface text-muted")}>{o}</button>
                  );
                })}
              </div>
            </fieldset>
          ))}
          {!result ? (
            <Button size="sm" disabled={!Object.values(ans).some(Boolean)} onClick={async () => setResult(await api(`/api/questoes/tentativas/${attemptId}/cpe`, ans))}>Conferir CPE</Button>
          ) : (
            <p className="text-xs text-muted">Etapas conferidas. O erro continua registrado no caderno, e o CPE soma evidência de compreensão.</p>
          )}
        </div>
      )}
    </div>
  );
}
