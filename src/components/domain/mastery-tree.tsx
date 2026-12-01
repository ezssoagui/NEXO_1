"use client";
import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MapNode } from "@/modules/performance/service";

const STATE: Record<string, { label: string; cls: string }> = {
  consolidado: { label: "Consolidado", cls: "bg-success-soft text-success" },
  provisorio: { label: "Provisório", cls: "bg-soft text-primary dark:text-link" },
  em_aprendizagem: { label: "Em aprendizagem", cls: "bg-accent-soft text-accent-text" },
  nao_avaliado: { label: "Aguardando dados", cls: "bg-surface-2 text-muted" },
};
const ACTION: Record<string, string> = { consolidado: "Manter", provisorio: "Consolidar", em_aprendizagem: "Revisar", nao_avaliado: "Diagnosticar" };
const pct = (n: number) => `${Math.round(n)}%`;

/**
 * Hierarquia expansível área → disciplina → tópico → subtópico (8.9, 10.1).
 * Cada recipiente mostra acertos, cobertura e domínio, com atalho ao estudo direcionado.
 */
export function MasteryTree({ nodes, depth = 0 }: { nodes: MapNode[]; depth?: number }) {
  return (
    <ul className={cn(depth > 0 && "ml-3 border-l border-line pl-3")}>
      {nodes.map((n) => <Row key={n.key} n={n} depth={depth} />)}
    </ul>
  );
}

function Row({ n, depth }: { n: MapNode; depth: number }) {
  const [open, setOpen] = useState(false);
  if (n.level === "subtopico") {
    const s = STATE[n.state ?? "nao_avaliado"];
    return (
      <li className="flex flex-wrap items-center gap-3 border-b border-line py-3 last:border-b-0">
        <span className="min-w-0 flex-1 text-sm text-ink">{n.name}</span>
        <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", s.cls)}>{s.label}</span>
        <span className="w-20 text-right text-xs text-muted" title="Índice ponderado D (0–100) desta habilidade">{n.d !== null && n.d !== undefined ? `D ${Math.round(n.d)}` : "—"}</span>
        <span className="hidden w-24 text-right text-xs text-muted sm:inline" title="Acertos nas questões deste subtópico">{n.answered ? `${n.correct}/${n.answered} acertos` : "sem questões"}</span>
        <Link href={`/estudar/conteudo/${n.key}`} className="rounded-lg border border-line px-3 py-1 text-xs font-semibold text-ink hover:border-primary-2">{ACTION[n.state ?? "nao_avaliado"]}</Link>
      </li>
    );
  }
  return (
    <li className="py-1">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-surface-2">
        <ChevronRight className={cn("h-4 w-4 shrink-0 text-muted transition", open && "rotate-90")} />
        <span className={cn("min-w-0 flex-1 truncate text-ink", depth === 0 ? "text-sm font-bold" : "text-sm font-semibold")}>{n.name}</span>
        <span className="hidden text-xs text-muted md:inline">Cobertura {pct(n.coverage)}</span>
        <span className="hidden text-xs text-muted md:inline">Acertos {n.answered ? pct((n.correct / n.answered) * 100) : "—"}</span>
        <span className="w-28 text-right text-xs font-semibold text-ink">Domínio {pct(n.curricularMastery)}</span>
        <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-soft sm:block"><span className="block h-full rounded-full bg-primary dark:bg-link" style={{ width: `${n.curricularMastery}%` }} /></span>
      </button>
      {open && n.children && <MasteryTree nodes={n.children} depth={depth + 1} />}
    </li>
  );
}
