import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { requirePageUser } from "@/modules/auth/guards";
import { getPublicQuestion } from "@/modules/questions/service";
import { getDb, schema } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { QuestionPlayer } from "@/components/domain/question-player";

export default async function QuestaoPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const { id } = await params;
  const q = await getPublicQuestion(id).catch(() => null);
  if (!q) notFound();
  const db = await getDb();
  const [pref] = await db.select().from(schema.preferences).where(eq(schema.preferences.userId, user.userId));
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader breadcrumb={[{ label: "Questões", href: "/questoes" }, { label: "Resolver questão" }]} title="Resolver questão" subtitle="Questão avulsa: a correção comentada aparece logo após você confirmar." />
      <QuestionPlayer q={q} mode="avulsa" initialLayout={(pref?.questionLayout as "vertical" | "dividido") ?? "vertical"} showTimerDefault={pref?.showTimer ?? false} />
    </div>
  );
}
