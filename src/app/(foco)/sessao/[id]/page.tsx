import { notFound } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { requirePageUser } from "@/modules/auth/guards";
import { getSession } from "@/modules/adaptive-engine/service";
import { getCurriculum } from "@/modules/curriculum/service";
import { getPublicQuestion, attemptCorrection } from "@/modules/questions/service";
import { getTwinPublic } from "@/modules/questions/twins";
import { getActivity } from "@/modules/explanations/service";
import { cardsByIds } from "@/modules/flashcards/service";
import { quotaStatus } from "@/modules/quotas/service";
import { getDb, schema } from "@/lib/db";
import { SessionPlayer, type SessionActivityView } from "./session-player";
import type { PlanActivity } from "@/modules/adaptive-engine/engine";
import { CATEGORY_LABEL } from "@/modules/adaptive-engine/engine";

export default async function SessaoPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const { id } = await params;
  const s = await getSession(user.userId, id).catch(() => null);
  if (!s) notFound();
  const tree = await getCurriculum();
  const node = s.skillId ? tree.bySkill.get(s.skillId) : null;
  const plan = s.plan as { activities: PlanActivity[]; notes: string[] };
  const db = await getDb();
  const views: SessionActivityView[] = [];
  for (const a of plan.activities) {
    if (a.kind === "teoria") {
      const [l] = await db.select().from(schema.lessons).where(eq(schema.lessons.id, a.lessonId));
      views.push({ kind: "teoria", title: a.title, minutes: a.minutes, body: l?.bodyMd ?? "", reason: a.reason, lessonId: a.lessonId });
    } else if (a.kind === "questao") {
      const q = a.itemKind === "oficial" ? await getPublicQuestion(a.itemId).catch(() => null) : await getTwinPublic(a.itemId).catch(() => null);
      if (q) views.push({ kind: "questao", q: { ...q, isTwin: a.itemKind === "gemea" } as never });
      else views.push({ kind: "indisponivel", text: "Item retirado do acervo após a criação da sessão." });
    } else if (a.kind === "explicacao") {
      const act = await getActivity(a.activityId).catch(() => null);
      views.push(act ? { kind: "explicacao", activityId: act.id, prompt: act.prompt } : { kind: "indisponivel", text: "Atividade indisponível." });
    } else if (a.kind === "flashcards") {
      const cards = await cardsByIds(a.cardIds);
      views.push({ kind: "flashcards", cards: cards.map((c) => ({ id: c.id, front: c.front, back: c.back })) });
    }
  }
  let corrections: Awaited<ReturnType<typeof attemptCorrection>>[] = [];
  if (s.status === "concluida") {
    const attempts = await db.select({ id: schema.questionAttempts.id, questionId: schema.questionAttempts.questionId }).from(schema.questionAttempts).where(and(eq(schema.questionAttempts.userId, user.userId), eq(schema.questionAttempts.contextId, s.id)));
    corrections = await Promise.all(attempts.filter((a) => a.questionId).map((a) => attemptCorrection(user.userId, a.id)));
  }
  const quota = await quotaStatus(user.userId, "explicacoes_ativas");
  void inArray;
  return (
    <SessionPlayer
      sessionId={s.id}
      title={node?.name ?? "Sessão de estudo"}
      subtitle={node ? `${node.disciplineName} · ${node.topicName}` : ""}
      category={CATEGORY_LABEL[s.category as keyof typeof CATEGORY_LABEL] ?? s.category}
      status={s.status}
      startIndex={s.currentIndex}
      results={(s.results as Array<{ index: number; selected?: string | null }>) ?? []}
      activities={views}
      notes={plan.notes}
      corrections={corrections}
      explanationQuota={{ remaining: quota.remaining, limit: quota.limit }}
      contentSlug={node?.slug ?? null}
    />
  );
}
