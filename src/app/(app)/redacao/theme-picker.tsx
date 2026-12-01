"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Badge, Button } from "@/components/ui";

type Theme = { id: string; title: string; kind: string; year: number | null; axis: string | null };

export function ThemePicker({ themes, initial }: { themes: Theme[]; initial?: string }) {
  const [kind, setKind] = useState<"oficial" | "inedito">(themes.find((t) => t.id === initial)?.kind === "inedito" ? "inedito" : "oficial");
  const [selected, setSelected] = useState<string | null>(initial ?? null);
  const [diag, setDiag] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const list = useMemo(() => themes.filter((t) => t.kind === kind), [themes, kind]);
  return (
    <div>
      <div className="mb-3 flex gap-2">
        {(["oficial", "inedito"] as const).map((k) => <button key={k} type="button" onClick={() => setKind(k)} className={cn("rounded-full px-3.5 py-1.5 text-xs font-semibold", kind === k ? "bg-primary text-white" : "bg-surface-2 text-muted")}>{k === "oficial" ? "Temas oficiais do ENEM" : "Temas inéditos NEXO"}</button>)}
      </div>
      <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
        {list.map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => setSelected(t.id)} className={cn("flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm", selected === t.id ? "border-primary-2 bg-soft" : "border-line hover:border-primary-2")}>
              {t.year && <Badge tone="neutral">{t.year}</Badge>}
              {t.axis && <Badge tone="soft">{t.axis}</Badge>}
              <span className="text-ink">{t.title}</span>
            </button>
          </li>
        ))}
      </ul>
      <label className="mt-3 flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={diag} onChange={(e) => setDiag(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" /> Marcar como redação diagnóstica (opcional)</label>
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
      <Button className="mt-3" disabled={!selected} onClick={async () => {
        try { const r = await api<{ id: string }>("/api/redacao/rascunhos", { themeId: selected, kind: diag ? "diagnostica" : "completa" }); router.push(`/redacao/escrever/${r.id}`); } catch (e) { setError((e as Error).message); }
      }}>Começar a escrever</Button>
    </div>
  );
}
