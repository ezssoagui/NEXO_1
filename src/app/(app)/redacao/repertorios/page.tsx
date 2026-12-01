import { requirePageUser } from "@/modules/auth/guards";
import { listRepertoires, essayIndicators } from "@/modules/essays/service";
import { PageHeader } from "@/components/ui";
import { EssayTabs } from "@/components/domain/essay-tabs";
import { RepertoireCard } from "./repertoire-card";

export const metadata = { title: "Repertórios" };

/**
 * Banco validado de repertórios (6.7): conceito, fonte, contexto e aplicações.
 * O aluno seleciona seus repertórios principais, sem mínimo — recurso pedagógico, não favoritos (5.13).
 */
export default async function RepertoriosPage() {
  const user = await requirePageUser();
  const [reps, ind] = await Promise.all([listRepertoires(user.userId), essayIndicators(user.userId)]);
  const selected = reps.filter((r) => r.selected);
  return (
    <div>
      <PageHeader title="Repertórios socioculturais" subtitle="Repertório produtivo é pertinente ao tema, legitimado e articulado ao argumento. Não force repertórios desconectados do tema." />
      <EssayTabs active="repertorios" />
      {ind.weakest === 2 && <p className="mb-4 rounded-xl bg-surface-2 px-4 py-3 text-xs text-ink">Recomendação: sua média mais baixa está na Competência 2 — explorar repertórios e praticar o uso articulado pode ajudar.</p>}
      {selected.length > 0 && <p className="mb-4 text-sm text-muted">{selected.length} repertório{selected.length > 1 ? "s" : ""} entre seus principais.</p>}
      <div className="grid gap-5 md:grid-cols-2">
        {reps.map((r) => <RepertoireCard key={r.id} r={{ id: r.id, title: r.title, concept: r.concept, source: r.sourceRef, context: r.context, applications: r.applications as string[], axes: r.axes as string[], selected: r.selected }} />)}
      </div>
    </div>
  );
}
