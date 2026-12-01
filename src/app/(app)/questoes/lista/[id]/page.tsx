import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { requirePageUser } from "@/modules/auth/guards";
import { getList, getPublicQuestion, listResult } from "@/modules/questions/service";
import { getDb, schema } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { ListPlayer } from "./list-player";
import { ListResult } from "./list-result";

export default async function ListaPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const { id } = await params;
  const list = await getList(user.userId, id).catch(() => null);
  if (!list) notFound();
  if (list.status === "finalizada") {
    const r = await listResult(user.userId, id);
    const qs = await Promise.all((list.questionIds as string[]).map((qid) => getPublicQuestion(qid).catch(() => null)));
    return (
      <div className="mx-auto max-w-5xl">
        <PageHeader breadcrumb={[{ label: "Questões", href: "/questoes" }, { label: "Minhas listas", href: "/questoes/listas" }, { label: "Correção" }]} title="Correção da lista" subtitle={`${r.correct} acertos em ${r.total} questões (${r.answered} respondidas). Acertos não são nota TRI.`} />
        <ListResult corrections={r.corrections} questions={qs.filter(Boolean) as NonNullable<(typeof qs)[number]>[]} />
      </div>
    );
  }
  const qs = await Promise.all((list.questionIds as string[]).map((qid) => getPublicQuestion(qid)));
  const db = await getDb();
  const [pref] = await db.select().from(schema.preferences).where(eq(schema.preferences.userId, user.userId));
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader breadcrumb={[{ label: "Questões", href: "/questoes" }, { label: list.mode === "adaptativa" ? "Prática adaptativa" : "Lista manual" }]} title={list.mode === "adaptativa" ? "Prática adaptativa" : "Lista personalizada"} subtitle="Responda no seu ritmo. A correção comentada é liberada ao finalizar a bateria." />
      <ListPlayer listId={list.id} questions={qs} answers={list.answers as Record<string, { selected: string | null }>} layout={(pref?.questionLayout as "vertical") ?? "vertical"} />
    </div>
  );
}
