import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { ChevronRight, RotateCcw } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { getDb, schema } from "@/lib/db";
import { getCurriculum } from "@/modules/curriculum/service";
import { dueCount } from "@/modules/flashcards/service";
import { Badge, EmptyState, InfoDetails, LinkButton, PageHeader } from "@/components/ui";
import { StudyTabs } from "@/components/domain/study-tabs";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Revisões" };

const HORIZON: Record<string, string> = { curto: "Curto prazo", medio: "Médio prazo", longo: "Longo prazo" };

/** Revisões curriculares integradas (2.10, 2.11, 5.10): sem cronograma obrigatório; estudo livre válido satisfaz revisão */
export default async function RevisoesPage() {
  const user = await requirePageUser();
  const db = await getDb();
  const tree = await getCurriculum();
  const rows = await db.select().from(schema.reviewSchedules).where(and(eq(schema.reviewSchedules.userId, user.userId), eq(schema.reviewSchedules.status, "pendente"))).orderBy(asc(schema.reviewSchedules.dueAt));
  const due = await dueCount(user.userId);
  const now = Date.now();
  const groups = { agora: rows.filter((r) => r.dueAt.getTime() <= now), proximas: rows.filter((r) => r.dueAt.getTime() > now) };
  return (
    <div>
      <PageHeader breadcrumb={[{ label: "Estudar", href: "/estudar" }, { label: "Revisões" }]} title="Revisões" subtitle="Recuperação ativa antes de consultar a teoria. Qualquer atividade com evidência suficiente — questão inédita, flashcard ou explicação — conta como revisão." />
      <StudyTabs active="revisoes" />
      {due > 0 && (
        <div className="mb-6 flex items-center justify-between rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-center gap-3"><RotateCcw className="h-5 w-5 text-primary-2" /><p className="text-sm text-ink"><strong>{due}</strong> flashcards vencidos no FSRS.</p></div>
          <LinkButton href="/estudar/flashcards" size="sm">Revisar cartões</LinkButton>
        </div>
      )}
      {!rows.length ? (
        <EmptyState icon={<RotateCcw className="h-5 w-5" />} title="Nenhuma revisão pendente" text="As revisões curriculares aparecem conforme você gera evidências. Inatividade não gera penalidade: o NEXO apenas aumenta a prioridade de revisão quando você voltar." />
      ) : (
        <div className="space-y-8">
          {(["agora", "proximas"] as const).map((g) => groups[g].length > 0 && (
            <section key={g}>
              <h2 className="mb-3 text-base font-bold text-ink">{g === "agora" ? "Para revisar agora" : "Próximas"}</h2>
              <ul className="space-y-2">
                {groups[g].map((r) => {
                  const n = tree.bySkill.get(r.skillId);
                  if (!n) return null;
                  return (
                    <li key={r.id}>
                      <Link href={`/estudar/conteudo/${n.slug}`} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 hover:border-primary-2">
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex flex-wrap gap-2"><Badge tone="soft">{HORIZON[r.horizon]}</Badge><span className="text-[11px] text-muted">{g === "agora" ? "desde" : "a partir de"} {formatDate(r.dueAt)}</span></div>
                          <p className="text-sm font-semibold text-ink">{n.name} <span className="font-normal text-muted">· {n.disciplineName}</span></p>
                          <p className="text-xs text-muted">{r.reason}</p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-subtle" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
      <InfoDetails summary="Como as revisões são agendadas" className="mt-8">
        Um motor curricular (separado do FSRS) agenda revisões de curto, médio e longo prazo conforme o estado de cada habilidade, sua relevância e a proximidade do ENEM, que aumenta gradualmente a prioridade. Não existe quantidade fixa de revisões nem modo obrigatório de reta final.
      </InfoDetails>
    </div>
  );
}
