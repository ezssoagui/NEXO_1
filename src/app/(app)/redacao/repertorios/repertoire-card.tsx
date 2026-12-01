"use client";
import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { api } from "@/lib/client";
import { Badge, Card } from "@/components/ui";

export function RepertoireCard({ r }: { r: { id: string; title: string; concept: string; source: string; context: string; applications: string[]; axes: string[]; selected: boolean } }) {
  const [sel, setSel] = useState(r.selected);
  return (
    <Card id={r.id} className="scroll-mt-24">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-bold text-ink">{r.title}</h3>
        <button type="button" onClick={async () => { setSel(!sel); await api(`/api/redacao/repertorios/${r.id}`, { selected: !sel }).catch(() => setSel(sel)); }} className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold ${sel ? "bg-primary text-white" : "bg-surface-2 text-ink"}`} aria-pressed={sel}>
          {sel ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />} {sel ? "Entre meus principais" : "Usar como principal"}
        </button>
      </div>
      <p className="mt-2 text-sm text-ink">{r.concept}</p>
      <p className="mt-2 text-xs text-muted"><strong className="text-ink">Fonte:</strong> {r.source}</p>
      <p className="mt-1 text-xs text-muted"><strong className="text-ink">Contexto:</strong> {r.context}</p>
      <div className="mt-3"><p className="text-xs font-semibold text-ink">Aplicações produtivas</p><ul className="mt-1 list-disc pl-5 text-xs text-muted">{r.applications.map((a) => <li key={a}>{a}</li>)}</ul></div>
      <div className="mt-3 flex flex-wrap gap-1.5">{r.axes.map((a) => <Badge key={a} tone="soft">{a}</Badge>)}</div>
    </Card>
  );
}
