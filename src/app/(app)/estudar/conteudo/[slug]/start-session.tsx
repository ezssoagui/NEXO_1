"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Play } from "lucide-react";
import { api } from "@/lib/client";
import { Button } from "@/components/ui";

const CATS = [["", "Automática"], ["aprender", "Aprender"], ["melhorar", "Melhorar"], ["aprofundar", "Aprofundar"], ["revisar", "Revisar"]] as const;
type Plan = { category: string; activities: Array<{ kind: string; title?: string; difficulty?: string; cardIds?: string[] }>; notes: string[] };

/** Prévia e personalização antes do início; plano fixo após começar (4.4, 5.8) */
export function StartSessionButton({ skillId }: { skillId: string }) {
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState("");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [removed, setRemoved] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const load = async (c: string) => {
    setCat(c);
    setPlan(null);
    setRemoved(new Set());
    setError(null);
    try {
      setPlan(await api<Plan>("/api/sessoes/previa", { skillId, category: c || undefined }));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <>
      <Button variant="inverse" size="lg" className="rounded-full" onClick={() => { setOpen(true); load(""); }}><Play className="h-4 w-4" /> Montar sessão</Button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#202824]/50 px-4" role="dialog" aria-modal="true" aria-label="Montar sessão" onClick={() => setOpen(false)}>
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-surface p-6 text-ink shadow-pop" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold">Sessão adaptativa</h2>
            <p className="mt-1 text-xs text-muted">Escolha o foco (ou deixe automático) e remova o que não quiser fazer agora.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {CATS.map(([id, label]) => <button key={id} type="button" onClick={() => load(id)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${cat === id ? "bg-primary text-white" : "bg-surface-2 text-muted"}`}>{label}</button>)}
            </div>
            {error && <p className="mt-4 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
            {!plan && !error && <p className="mt-4 text-xs text-muted">Montando…</p>}
            {plan && (
              <>
                <ol className="mt-4 space-y-1.5">
                  {plan.activities.map((a, i) => (
                    <li key={i} className={`flex items-center justify-between rounded-xl border border-line px-3 py-2 text-xs ${removed.has(i) ? "opacity-40 line-through" : ""}`}>
                      <span>{a.kind === "teoria" ? `Teoria: ${a.title}` : a.kind === "questao" ? `Questão (${a.difficulty})` : a.kind === "explicacao" ? "Explicação ativa" : `Flashcards (${a.cardIds?.length})`}</span>
                      <button type="button" className="font-semibold text-muted" onClick={() => setRemoved((r) => { const n = new Set(r); if (n.has(i)) n.delete(i); else n.add(i); return n; })}>{removed.has(i) ? "Incluir" : "Remover"}</button>
                    </li>
                  ))}
                </ol>
                {plan.notes.map((n, i) => <p key={i} className="mt-2 text-[11px] text-muted">• {n}</p>)}
                <div className="mt-5 flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
                  <Button disabled={!plan.activities.length || removed.size === plan.activities.length} onClick={async () => {
                    try { const r = await api<{ id: string }>("/api/sessoes", { skillId, category: cat || undefined, origin: "livre", removeIndexes: [...removed] }); router.push(`/sessao/${r.id}`); } catch (e) { setError((e as Error).message); }
                  }}>Começar</Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
