import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { masteryMap } from "@/modules/performance/service";
import { findDiscipline } from "@/modules/curriculum/service";
import { progressForSubtopics } from "@/modules/lessons/service";
import { Badge, Card, CardHeader, InfoDetails, PageHeader, Progress } from "@/components/ui";
import { RelevanceBadge, StateBadge, StateIcon } from "@/components/domain/badges";
import { LiquidContainer } from "@/components/domain/liquid";
import { pct } from "@/lib/utils";
import type { MasteryState } from "@/config/pedagogy";

export default async function TopicoPage({ params }: { params: Promise<{ area: string; disciplina: string; topico: string }> }) {
  const user = await requirePageUser();
  const p = await params;
  const { areas, tree } = await masteryMap(user.userId);
  const found = findDiscipline(tree, p.area, p.disciplina);
  const topic = found?.discipline.topics.find((t) => t.slug === p.topico);
  if (!found || !topic) notFound();
  const tn = areas.find((a) => a.key === found.area.code)!.children!.find((d) => d.key === found.discipline.slug)!.children!.find((t) => t.key === topic.slug)!;
  const lp = await progressForSubtopics(user.userId, topic.subtopics.map((s) => s.id));
  const inc = topic.incidenceRef as { share_pct?: number; source?: string; locator?: string; note?: string } | null;
  return (
    <div>
      <PageHeader
        breadcrumb={[{ label: "Estudar", href: "/estudar" }, { label: found.discipline.name, href: `/estudar/${found.area.slug}/${found.discipline.slug}` }, { label: topic.name }]}
        title={topic.name}
        subtitle={`${topic.subtopics.length} subtópicos. Navegue livremente: conexões indicam bases úteis, mas nada fica bloqueado.`}
        action={<Badge tone="soft">• {found.discipline.name}</Badge>}
      />
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 space-y-3 lg:col-span-8">
          <h2 className="text-lg font-bold text-ink">Subtópicos</h2>
          {tn.children!.map((s, i) => {
            const sub = topic.subtopics[i];
            const pr = lp.get(sub.id);
            return (
              <Link key={s.key} href={`/estudar/conteudo/${s.key}`} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:border-primary-2">
                <StateIcon state={s.state as MasteryState} />
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <StateBadge state={s.state as MasteryState} />
                    <RelevanceBadge relevance={sub.relevance} status={sub.relevanceStatus} />
                  </div>
                  <h3 className="text-base font-bold text-ink">{s.name}</h3>
                  <p className="text-xs text-muted">{s.answered ? `${s.correct}/${s.answered} acertos` : "Sem questões respondidas"}{pr ? ` · ${pr.done}/${pr.total} materiais lidos` : ""}</p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-subtle" />
              </Link>
            );
          })}
        </div>
        <aside className="col-span-12 space-y-6 lg:col-span-4">
          <Card>
            <CardHeader title={`Seu domínio em ${topic.name}`} />
            <div className="flex items-center gap-4">
              <LiquidContainer value={tn.curricularMastery} size={90} />
              <div className="flex-1 space-y-2 text-xs">
                <div><div className="flex justify-between"><span className="text-muted">Consolidadas</span><span className="font-bold text-ink">{tn.consolidated}/{tn.total}</span></div></div>
                <div><div className="flex justify-between"><span className="text-muted">Cobertura</span><span className="font-bold text-ink">{pct(tn.coverage, 0)}</span></div><Progress value={tn.coverage} className="mt-1" label="Cobertura" /></div>
                <div className="flex justify-between"><span className="text-muted">Acertos</span><span className="font-bold text-ink">{tn.answered ? pct((tn.correct / tn.answered) * 100, 0) : "—"}</span></div>
              </div>
            </div>
          </Card>
          {topic.officialSkills.length > 0 && (
            <Card>
              <CardHeader title="Habilidades da matriz Inep" subtitle="Vínculo inferido pela curadoria do NEXO, pendente de validação." />
              <ul className="space-y-2 text-xs">
                {topic.officialSkills.map((o) => <li key={o.code} className="rounded-xl bg-surface-2 p-3"><strong className="text-ink">{o.code}</strong> <span className="text-muted">— {o.description}</span></li>)}
              </ul>
            </Card>
          )}
          {inc?.share_pct && (
            <InfoDetails summary={`Relevância de referência: ${inc.share_pct}% das questões da disciplina`}>
              {inc.source} ({inc.locator}). {inc.note}
            </InfoDetails>
          )}
        </aside>
      </div>
    </div>
  );
}
