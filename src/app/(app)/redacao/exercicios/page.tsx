import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { requirePageUser } from "@/modules/auth/guards";
import { listExercises } from "@/modules/essays/service";
import { quotaStatus } from "@/modules/quotas/service";
import { getDb, schema } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { EssayTabs } from "@/components/domain/essay-tabs";
import { ExerciseCard } from "./exercise-card";
import { COMPETENCIES } from "@/modules/essays/rubric";

export const metadata = { title: "Exercícios de redação" };

/** Exercícios escritos isolados por competência (6.5), avaliados após envio, com franquia própria */
export default async function ExerciciosPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const user = await requirePageUser();
  const { c } = await searchParams;
  const comp = c ? Number(c) : undefined;
  const [exercises, quota] = await Promise.all([listExercises(comp), quotaStatus(user.userId, "exercicios_discursivos")]);
  const db = await getDb();
  const attempts = await db.select().from(schema.essayExerciseAttempts).where(eq(schema.essayExerciseAttempts.userId, user.userId)).orderBy(desc(schema.essayExerciseAttempts.createdAt));
  return (
    <div>
      <PageHeader title="Exercícios discursivos" subtitle={`Pratique partes do texto isoladamente. ${quota.limit === null ? "" : `Restam ${quota.remaining} de ${quota.limit} avaliações neste mês.`}`} />
      <EssayTabs active="exercicios" />
      <div className="mb-6 flex flex-wrap gap-2">
        <Link href="/redacao/exercicios" className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${!comp ? "bg-primary text-white" : "bg-surface text-muted ring-1 ring-line"}`}>Todas</Link>
        {COMPETENCIES.map((x) => <Link key={x.n} href={`/redacao/exercicios?c=${x.n}`} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${comp === x.n ? "bg-primary text-white" : "bg-surface text-muted ring-1 ring-line"}`}>C{x.n} · {x.short}</Link>)}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {exercises.map((e) => {
          const last = attempts.find((a) => a.exerciseId === e.id && a.status === "avaliada");
          return <ExerciseCard key={e.id} exercise={{ id: e.id, competency: e.competency, title: e.title, prompt: e.prompt, guidance: e.guidance }} last={last ? { answer: last.answer, feedback: last.feedback as never } : null} />;
        })}
      </div>
    </div>
  );
}
