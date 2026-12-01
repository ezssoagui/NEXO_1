"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, BookOpen, Calculator, ChevronDown, Clock, FlaskConical, Globe2, Languages, Layers, Sparkles, X } from "lucide-react";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Badge, Button } from "@/components/ui";

export type RecItem = { id: string; skillId: string; category: string; reason: string; subtopic: string; discipline: string; areaCode: string; topic: string; slug: string };
const CAT_LABEL: Record<string, string> = { aprender: "Aprender", melhorar: "Melhorar", aprofundar: "Aprofundar", revisar: "Revisar" };
const AREA_ICON: Record<string, React.ComponentType<{ className?: string }>> = { MT: Calculator, CN: FlaskConical, CH: Globe2, LC: Languages };

type Plan = { category: string; activities: Array<{ kind: string; title?: string; difficulty?: string; prompt?: string; cardIds?: string[] }>; notes: string[]; questionTarget: { total: number; thisSession: number; deferred: number } };

/** Fila única filtrável por Aprender/Melhorar/Aprofundar/Revisar (4.3); motivo visível sem sobrecarga */
export function RecommendationList({ items, initialFilter }: { items: RecItem[]; initialFilter?: string }) {
  const [filter, setFilter] = useState(initialFilter ?? "todas");
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [removed, setRemoved] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const visible = items.filter((i) => !hidden.has(i.id) && (filter === "todas" || i.category === filter));

  const act = async (id: string, action: "adiar" | "dispensar") => {
    setHidden((h) => new Set(h).add(id));
    await api(`/api/recomendacoes/${id}`, { action }).catch(() => {});
  };
  const preview = async (it: RecItem) => {
    if (open === it.id) return setOpen(null);
    setOpen(it.id);
    setPlan(null);
    setRemoved(new Set());
    setError(null);
    try {
      setPlan(await api<Plan>("/api/sessoes/previa", { skillId: it.skillId, category: it.category }));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const start = async (it: RecItem) => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ id: string }>("/api/sessoes", { skillId: it.skillId, category: it.category, origin: "recomendacao", removeIndexes: [...removed] });
      router.push(`/sessao/${r.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filtrar recomendações">
        {["todas", "aprender", "melhorar", "aprofundar", "revisar"].map((f) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} className={cn("rounded-full px-3.5 py-1.5 text-xs font-semibold transition", filter === f ? "bg-primary text-on-primary" : "bg-surface text-muted ring-1 ring-line hover:text-ink")}>
            {f === "todas" ? "Todas" : CAT_LABEL[f]}
          </button>
        ))}
      </div>
      <ul className="space-y-3">
        {visible.map((it) => {
          const Icon = AREA_ICON[it.areaCode] ?? BookOpen;
          const isOpen = open === it.id;
          return (
            <li key={it.id} className={cn("rounded-2xl border bg-surface shadow-sm transition", isOpen ? "border-primary-2" : "border-line hover:border-primary-2")}>
              <div className="flex items-center gap-4 p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-soft text-primary dark:text-link"><Icon className="h-5 w-5" /></span>
                <button type="button" onClick={() => preview(it)} className="min-w-0 flex-1 text-left" aria-expanded={isOpen}>
                  <h4 className="truncate text-sm font-bold text-ink">
                    {it.discipline} • <span className="font-semibold">{it.subtopic}</span>
                  </h4>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Badge tone={it.category === "melhorar" ? "accent" : it.category === "revisar" ? "neutral" : "soft"}>{CAT_LABEL[it.category]}</Badge>
                    <span className="truncate text-xs text-muted">{it.reason}</span>
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" onClick={() => act(it.id, "adiar")} title="Adiar por 3 dias" aria-label={`Adiar ${it.subtopic}`} className="rounded-lg p-1.5 text-subtle hover:bg-surface-2 hover:text-ink"><Clock className="h-4 w-4" /></button>
                  <button type="button" onClick={() => act(it.id, "dispensar")} title="Dispensar" aria-label={`Dispensar ${it.subtopic}`} className="rounded-lg p-1.5 text-subtle hover:bg-surface-2 hover:text-ink"><X className="h-4 w-4" /></button>
                  <button type="button" onClick={() => preview(it)} aria-label="Ver sessão" className="rounded-lg p-1.5 text-primary-2 hover:bg-surface-2"><ChevronDown className={cn("h-4 w-4 transition", isOpen && "rotate-180")} /></button>
                </div>
              </div>
              {isOpen && (
                <div className="border-t border-line px-4 pb-4 pt-3">
                  {!plan && !error && <p className="text-xs text-muted">Montando a sessão…</p>}
                  {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p>}
                  {plan && (
                    <>
                      <p className="mb-2 text-xs text-muted">Composição definida antes do início; você pode remover atividades. Ela não muda durante a sessão.</p>
                      <ol className="space-y-1.5">
                        {plan.activities.map((a, i) => (
                          <li key={i} className={cn("flex items-center justify-between rounded-xl border border-line px-3 py-2 text-xs", removed.has(i) && "opacity-40 line-through")}>
                            <span className="flex items-center gap-2 text-ink">
                              {a.kind === "teoria" ? <BookOpen className="h-3.5 w-3.5" /> : a.kind === "flashcards" ? <Layers className="h-3.5 w-3.5" /> : a.kind === "explicacao" ? <Sparkles className="h-3.5 w-3.5" /> : <span className="h-1.5 w-1.5 rounded-full bg-primary-2" />}
                              {a.kind === "teoria" ? a.title : a.kind === "questao" ? `Questão (${a.difficulty})` : a.kind === "explicacao" ? "Explicação ativa" : `Flashcards (${a.cardIds?.length})`}
                            </span>
                            <button type="button" className="text-[11px] font-semibold text-muted hover:text-ink" onClick={() => setRemoved((r) => { const n = new Set(r); if (n.has(i)) n.delete(i); else n.add(i); return n; })}>{removed.has(i) ? "Incluir" : "Remover"}</button>
                          </li>
                        ))}
                      </ol>
                      {plan.notes.map((n, i) => <p key={i} className="mt-2 text-[11px] text-muted">• {n}</p>)}
                      <div className="mt-3 flex flex-wrap justify-end gap-2">
                        <a href={`/estudar/conteudo/${it.slug}`} className="inline-flex h-9 items-center rounded-xl px-3 text-xs font-semibold text-muted hover:bg-surface-2">Estudar livremente</a>
                        <Button size="sm" disabled={busy || plan.activities.length === removed.size} onClick={() => start(it)}>Começar sessão <ArrowRight className="h-3.5 w-3.5" /></Button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
        {!visible.length && <li className="rounded-2xl border border-dashed border-line-strong p-6 text-center text-sm text-muted">Nenhuma recomendação nesta categoria agora. Você pode estudar livremente pelo currículo.</li>}
      </ul>
    </div>
  );
}
