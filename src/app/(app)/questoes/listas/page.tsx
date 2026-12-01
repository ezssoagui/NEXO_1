import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ChevronRight, ListChecks } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { getDb, schema } from "@/lib/db";
import { Badge, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { QuestionsTabs } from "@/components/domain/questions-tabs";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Minhas listas" };

export default async function ListasPage() {
  const user = await requirePageUser();
  const db = await getDb();
  const lists = await db.select().from(schema.questionLists).where(eq(schema.questionLists.userId, user.userId)).orderBy(desc(schema.questionLists.createdAt)).limit(50);
  return (
    <div>
      <PageHeader title="Minhas listas" subtitle="Prática adaptativa (o motor escolhe conteúdos, quantidade e dificuldade) ou lista manual (você escolhe tudo). Correção ao final da bateria." />
      <QuestionsTabs active="listas" />
      {!lists.length ? (
        <EmptyState icon={<ListChecks className="h-5 w-5" />} title="Nenhuma lista ainda" text="Crie uma lista pelo banco de questões ou use a prática adaptativa." action={<LinkButton href="/questoes">Ir ao banco</LinkButton>} />
      ) : (
        <ul className="space-y-3">
          {lists.map((l) => {
            const n = (l.questionIds as string[]).length;
            const answered = Object.values(l.answers as Record<string, { selected?: string | null }>).filter((a) => a?.selected).length;
            return (
              <li key={l.id}>
                <Link href={`/questoes/lista/${l.id}`} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 hover:border-primary-2">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex gap-2"><Badge tone={l.mode === "adaptativa" ? "accent" : "soft"}>{l.mode === "adaptativa" ? "Prática adaptativa" : "Lista manual"}</Badge><Badge tone={l.status === "finalizada" ? "success" : "neutral"}>{l.status === "finalizada" ? "Corrigida" : "Em andamento"}</Badge></div>
                    <p className="text-sm font-semibold text-ink">{n} questões · {answered} respondidas</p>
                    <p className="text-[11px] text-muted">Criada em {formatDateTime(l.createdAt)}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-subtle" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
