"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { PenLine, RefreshCw } from "lucide-react";
import { api, requestId } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, textareaClass } from "@/components/ui";
import { FeedbackButton } from "@/components/layout/topbar-client";

type Comp = { n: number; score: number; justification: string; quotes: string[]; strengths: string[]; issues: string[]; improvements: string[] };
const SHORT = ["", "Norma padrão", "Tema e repertório", "Argumentação", "Coesão", "Proposta de intervenção"];

/** Texto com trechos citados destacados por competência + reescrita direcionada (6.2, 6.6) */
export function EssayReview({ essayId, text, comps, rewriteQuota, canRewrite, themeId }: { essayId: string; text: string; comps: Comp[]; rewriteQuota: { remaining: number | null; limit: number | null }; canRewrite: boolean; themeId: string | null }) {
  const [active, setActive] = useState<number | null>(null);
  const [rw, setRw] = useState<{ competency: number; original: string; rewritten: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const segments = useMemo(() => {
    const marks: Array<{ start: number; end: number; n: number }> = [];
    const lower = text.toLowerCase();
    for (const c of comps) for (const q of c.quotes) {
      const clean = q.replace(/^["“]|["”]$/g, "").replace(/^\.\.\.|\.\.\.$/g, "").trim().toLowerCase();
      const i = clean ? lower.indexOf(clean) : -1;
      if (i >= 0 && !marks.some((m) => i < m.end && i + clean.length > m.start)) marks.push({ start: i, end: i + clean.length, n: c.n });
    }
    marks.sort((a, b) => a.start - b.start);
    const out: Array<{ t: string; n?: number }> = [];
    let pos = 0;
    for (const m of marks) {
      if (m.start > pos) out.push({ t: text.slice(pos, m.start) });
      out.push({ t: text.slice(m.start, m.end), n: m.n });
      pos = m.end;
    }
    out.push({ t: text.slice(pos) });
    return out;
  }, [text, comps]);
  const comp = comps.find((c) => c.n === active);

  return (
    <div>
      <Card className="p-7">
        <div className="mb-4 flex flex-wrap gap-2">
          {comps.map((c) => <button key={c.n} type="button" onClick={() => setActive(active === c.n ? null : c.n)} className={cn("rounded-full px-3 py-1.5 text-xs font-semibold", active === c.n ? "bg-primary text-white" : "bg-surface-2 text-ink")}>C{c.n} · {c.score}</button>)}
        </div>
        <div className="whitespace-pre-wrap text-justify text-[15.5px] leading-[2] text-ink">
          {segments.map((s, i) => s.n ? (
            <mark key={i} title={`C${s.n} · ${SHORT[s.n]}`} onClick={() => setActive(s.n!)} className={cn("cursor-pointer rounded px-0.5 text-ink", active === null || active === s.n ? "bg-success-soft ring-1 ring-success/30" : "bg-transparent")}>{s.t}</mark>
          ) : <span key={i}>{s.t}</span>)}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-xs text-muted">
          <span>Clique numa competência ou num trecho destacado para ver a justificativa.</span>
          <div className="flex items-center gap-3">
            <FeedbackButton targetKind="redacao" targetId={essayId} label="Reportar correção" />
            {themeId && <button type="button" className="flex items-center gap-1 font-semibold text-link" onClick={async () => { const r = await api<{ id: string }>("/api/redacao/rascunhos", { themeId, parentEssayId: essayId }); router.push(`/redacao/escrever/${r.id}`); }}><RefreshCw className="h-3.5 w-3.5" /> Reescrever versão completa</button>}
          </div>
        </div>
      </Card>
      {comp && (
        <Card className="mt-4">
          <div className="flex items-center justify-between"><h3 className="text-base font-bold text-ink">C{comp.n} · {SHORT[comp.n]}</h3><Badge tone="soft">{comp.score}/200</Badge></div>
          <p className="mt-2 text-sm text-ink">{comp.justification}</p>
          {comp.strengths.length > 0 && <p className="mt-2 text-xs text-success"><strong>Acertos:</strong> {comp.strengths.join("; ")}</p>}
          {comp.issues.length > 0 && <p className="mt-1 text-xs text-danger"><strong>Problemas:</strong> {comp.issues.join("; ")}</p>}
          <ul className="mt-2 list-disc pl-5 text-xs text-muted">{comp.improvements.map((i) => <li key={i}>{i}</li>)}</ul>
          {canRewrite && <Button size="sm" variant="secondary" className="mt-3" onClick={() => setRw({ competency: comp.n, original: comp.quotes[0]?.replace(/^["“]|["”]$/g, "") ?? "", rewritten: "" })}><PenLine className="h-3.5 w-3.5" /> Reescrever trecho desta competência</Button>}
        </Card>
      )}
      {rw && (
        <Card className="mt-4">
          <h3 className="text-base font-bold text-ink">Reescrita direcionada · C{rw.competency}</h3>
          <p className="mt-1 text-xs text-muted">Copie o trecho original da sua redação e reescreva-o. {rewriteQuota.limit !== null ? `Restam ${rewriteQuota.remaining} de ${rewriteQuota.limit} reescritas no mês.` : ""}</p>
          <label className="mt-3 block text-xs font-semibold text-ink">Trecho original</label>
          <textarea value={rw.original} onChange={(e) => setRw({ ...rw, original: e.target.value })} rows={3} className={`${textareaClass} mt-1`} />
          <label className="mt-3 block text-xs font-semibold text-ink">Sua reescrita</label>
          <textarea value={rw.rewritten} onChange={(e) => setRw({ ...rw, rewritten: e.target.value })} rows={4} className={`${textareaClass} mt-1`} />
          {error && <p className="mt-2 text-xs text-danger">{error}</p>}
          <div className="mt-3 flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setRw(null)}>Cancelar</Button>
            <Button size="sm" disabled={busy || rw.rewritten.trim().length < 30} onClick={async () => {
              setBusy(true); setError(null);
              try { await api("/api/redacao/reescrita", { parentEssayId: essayId, competency: rw.competency, originalExcerpt: rw.original, rewrittenExcerpt: rw.rewritten, requestId: requestId() }); setRw(null); router.refresh(); }
              catch (e) { setError((e as Error).message); } finally { setBusy(false); }
            }}>{busy ? "Avaliando…" : "Enviar reescrita"}</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
