import { Badge } from "@/components/ui";
import type { MasteryState } from "@/config/pedagogy";
import { STATE_LABEL } from "@/modules/mastery/calc";
import { DIFFICULTY_SOURCE_LABEL } from "@/modules/questions/rules";
import { CheckCircle2, Circle, Clock3, Hourglass } from "lucide-react";

export function StateBadge({ state }: { state: MasteryState }) {
  const tone = state === "consolidado" ? "success" : state === "provisorio" ? "soft" : state === "em_aprendizagem" ? "accent" : "outline";
  return <Badge tone={tone}>{STATE_LABEL[state]}</Badge>;
}

export function StateIcon({ state }: { state: MasteryState }) {
  const cls = "h-4 w-4";
  if (state === "consolidado") return <span className="flex h-7 w-7 items-center justify-center rounded-full bg-success-soft text-success"><CheckCircle2 className={cls} /></span>;
  if (state === "provisorio") return <span className="flex h-7 w-7 items-center justify-center rounded-full bg-soft text-primary dark:text-link"><Hourglass className={cls} /></span>;
  if (state === "em_aprendizagem") return <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent-soft text-accent-text"><Clock3 className={cls} /></span>;
  return <span className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-2 text-subtle"><Circle className={cls} /></span>;
}

export function RelevanceBadge({ relevance, status }: { relevance: "baixa" | "media" | "alta"; status?: string }) {
  const label = relevance === "alta" ? "Alta relevância" : relevance === "media" ? "Relevância média" : "Base / menor recorrência";
  return (
    <Badge tone={relevance === "alta" ? "accent" : relevance === "media" ? "soft" : "neutral"}>
      {label}
      {status && status !== "checklist_v1" ? " · provisória" : ""}
    </Badge>
  );
}

export function SyntheticBadge() {
  return <Badge tone="accent" className="uppercase tracking-wide">Amostra sintética · não oficial</Badge>;
}

export const AREA_LABEL: Record<string, string> = { LC: "Linguagens", MT: "Matemática", CN: "Natureza", CH: "Humanas" };
export const EDITION_LABEL: Record<string, string> = { regular: "Regular", ppl: "PPL", reaplicacao: "Reaplicação", digital: "Digital", amostra_sintetica: "Amostra sintética" };
export const DIFFICULTY_LABEL: Record<string, string> = { facil: "Fácil", media: "Média", dificil: "Difícil" };

export function DifficultyBadge({ difficulty, source }: { difficulty: string; source?: string }) {
  const dot = difficulty === "facil" ? "bg-success-fill" : difficulty === "media" ? "bg-accent" : "bg-danger";
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted" title={DIFFICULTY_SOURCE_LABEL[source ?? ""] ?? DIFFICULTY_SOURCE_LABEL.pedagogica_provisoria}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} /> {DIFFICULTY_LABEL[difficulty] ?? difficulty}
    </span>
  );
}
