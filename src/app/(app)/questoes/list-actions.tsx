"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ListPlus, Sparkles } from "lucide-react";
import { api } from "@/lib/client";
import { Button } from "@/components/ui";
import type { QuestionFilters } from "@/modules/questions/service";

/** Dois modos de lista (5.3): prática adaptativa automática e lista manual com os filtros atuais */
export function ListActions({ filters }: { filters: QuestionFilters }) {
  const router = useRouter();
  const [size, setSize] = useState(10);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async (body: unknown) => {
    setError(null);
    try {
      const r = await api<{ id: string }>("/api/listas", body);
      router.push(`/questoes/lista/${r.id}`);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setOpen((o) => !o)}><ListPlus className="h-4 w-4" /> Montar lista</Button>
        <Button variant="accent" onClick={() => go({ mode: "adaptativa" })}><Sparkles className="h-4 w-4" /> Prática adaptativa</Button>
      </div>
      {open && (
        <div className="flex items-center gap-2 rounded-xl border border-line bg-surface p-2 text-xs">
          <span className="text-muted">Lista manual com os filtros atuais:</span>
          <select value={size} onChange={(e) => setSize(Number(e.target.value))} className="rounded-lg border border-line bg-surface px-2 py-1">{[5, 10, 15, 20, 30, 45].map((n) => <option key={n} value={n}>{n} questões</option>)}</select>
          <Button size="sm" onClick={() => go({ mode: "manual", filters, size })}>Criar</Button>
        </div>
      )}
      {error && <p className="max-w-sm rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p>}
    </div>
  );
}
