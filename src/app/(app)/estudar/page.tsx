import Link from "next/link";
import { Atom, BookOpen, Calculator, ChevronRight, Dna, FlaskConical, Globe2, Landmark, Languages, Palette, PersonStanding, Scale, ScrollText, Brain, MonitorSmartphone } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { masteryMap } from "@/modules/performance/service";
import { PageHeader, Progress } from "@/components/ui";
import { StudyTabs } from "@/components/domain/study-tabs";
import { pct } from "@/lib/utils";

export const metadata = { title: "Estudar" };

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  matematica: Calculator, biologia: Dna, fisica: Atom, quimica: FlaskConical, historia: Landmark, geografia: Globe2, sociologia: Scale, filosofia: Brain,
  "lingua-portuguesa": BookOpen, literatura: ScrollText, artes: Palette, "lingua-estrangeira": Languages, "educacao-fisica": PersonStanding, "tecnologias-comunicacao": MonitorSmartphone,
};

/** Currículo comum a todos: navegação livre por área → disciplina → tópico → subtópico (3.1, 4.6) */
export default async function EstudarPage() {
  const user = await requirePageUser();
  const { areas, tree } = await masteryMap(user.userId);
  return (
    <div>
      <PageHeader title="Trilhas e conteúdos" subtitle="O mesmo currículo para todos; o NEXO ajusta a ordem e a intensidade às suas evidências. Você pode estudar qualquer conteúdo, sem bloqueios." breadcrumb={[{ label: "Estudar" }, { label: "Trilhas & Conteúdos" }]} />
      <StudyTabs active="conteudos" />
      <div className="space-y-10">
        {areas.map((a) => {
          const area = tree.areas.find((x) => x.code === a.key)!;
          return (
            <section key={a.key}>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-ink">{a.name}</h2>
                  <p className="text-xs text-muted">{a.total} habilidades · cobertura {pct(a.coverage, 0)} · domínio curricular {pct(a.curricularMastery, 0)}</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {a.children!.map((d) => {
                  const Icon = ICONS[d.key] ?? BookOpen;
                  return (
                    <Link key={d.key} href={`/estudar/${area.slug}/${d.key}`} className="group rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:-translate-y-px hover:border-primary-2 hover:shadow-md">
                      <div className="flex items-start justify-between">
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-soft text-primary dark:text-link"><Icon className="h-5 w-5" /></span>
                        <ChevronRight className="h-4 w-4 text-subtle transition group-hover:translate-x-0.5 group-hover:text-primary-2" />
                      </div>
                      <h3 className="mt-4 text-base font-bold text-ink">{d.name}</h3>
                      <p className="mt-0.5 text-xs text-muted">{d.children!.length} tópicos · {d.total} subtópicos</p>
                      <div className="mt-4 space-y-1.5">
                        <div className="flex justify-between text-[11px] text-muted"><span>Domínio curricular</span><span className="font-semibold text-ink">{pct(d.curricularMastery, 0)}</span></div>
                        <Progress value={d.curricularMastery} label={`Domínio curricular em ${d.name}`} />
                        <div className="flex justify-between text-[11px] text-muted"><span>Cobertura</span><span>{d.evaluated}/{d.total}</span></div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
