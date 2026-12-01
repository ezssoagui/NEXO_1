import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Lock } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { getLesson, lessonsForSubtopic } from "@/modules/lessons/service";
import { activitiesForSkill } from "@/modules/explanations/service";
import { getPublicQuestion } from "@/modules/questions/service";
import { quotaStatus } from "@/modules/quotas/service";
import { getCurriculum } from "@/modules/curriculum/service";
import { getDb, schema } from "@/lib/db";
import { Badge, Card, LinkButton, Notice, Progress } from "@/components/ui";
import { Markdown } from "@/components/markdown";
import { ExplanationBox } from "@/components/domain/explanation-box";
import { QuestionPlayer } from "@/components/domain/question-player";
import { CompleteLessonButton } from "./complete-button";

export default async function AulaPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const { id } = await params;
  const data = await getLesson(user.userId, id).catch(() => null);
  if (!data) notFound();
  const { lesson, allowed, progress, node } = data;
  const siblings = await lessonsForSubtopic(lesson.subtopicId);
  const idx = siblings.findIndex((s) => s.id === lesson.id);
  const db = await getDb();
  const prog = await db.select().from(schema.lessonProgress).where(eq(schema.lessonProgress.userId, user.userId));
  const done = new Set(prog.filter((p) => p.completedAt).map((p) => p.lessonId));
  const tree = await getCurriculum();
  const area = node ? tree.areas.find((a) => a.code === node.areaCode) : null;
  const activities = node ? await activitiesForSkill(node.skillId) : [];
  const quota = await quotaStatus(user.userId, "explicacoes_ativas");
  const [fix] = node ? await db.select({ id: schema.questions.id }).from(schema.questions).innerJoin(schema.questionClassifications, and(eq(schema.questionClassifications.questionId, schema.questions.id), eq(schema.questionClassifications.skillId, node.skillId), eq(schema.questionClassifications.role, "principal"))).where(eq(schema.questions.status, "publicado")).limit(1) : [];
  const fixQ = fix ? await getPublicQuestion(fix.id) : null;
  const [pref] = await db.select().from(schema.preferences).where(eq(schema.preferences.userId, user.userId));

  return (
    <div>
      {node && area && (
        <nav className="mb-3 flex flex-wrap items-center gap-1 text-xs text-muted" aria-label="Trilha de navegação">
          <Link href="/estudar" className="hover:text-ink">Estudar</Link> › <Link href={`/estudar/${area.slug}/${node.disciplineSlug}`} className="hover:text-ink">{node.disciplineName}</Link> › <Link href={`/estudar/${area.slug}/${node.disciplineSlug}/${node.topicSlug}`} className="hover:text-ink">{node.topicName}</Link> › <Link href={`/estudar/conteudo/${node.slug}`} className="hover:text-ink">{node.name}</Link> › <span className="font-medium text-ink">{lesson.title}</span>
        </nav>
      )}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Badge tone="soft">• Material {idx + 1} de {siblings.length}</Badge>
          <Badge tone="outline">{lesson.minutes} min</Badge>
          {fixQ && <Badge tone="outline">Questão de fixação</Badge>}
        </div>
        <div className="flex flex-wrap gap-2">
          {idx > 0 && <LinkButton href={`/estudar/aula/${siblings[idx - 1].id}`} variant="secondary" size="sm"><ArrowLeft className="h-3.5 w-3.5" /> Anterior</LinkButton>}
          {allowed && <CompleteLessonButton id={lesson.id} done={Boolean(progress?.completedAt)} />}
          {idx < siblings.length - 1 && <LinkButton href={`/estudar/aula/${siblings[idx + 1].id}`} size="sm">Próximo <ArrowRight className="h-3.5 w-3.5" /></LinkButton>}
        </div>
      </div>
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 space-y-8 lg:col-span-8">
          <div>
            <h1 className="font-display text-[28px] font-extrabold leading-tight tracking-tight text-ink">{lesson.title}</h1>
            {node && <p className="mt-1.5 text-sm text-muted">{node.disciplineName} · {node.topicName} · {node.name}</p>}
          </div>
          <Card className="p-7">
            {allowed ? <Markdown source={lesson.bodyMd} /> : (
              <div className="py-6 text-center">
                <Lock className="mx-auto mb-3 h-8 w-8 text-muted" />
                <h2 className="text-lg font-bold text-ink">Material completo nos planos Plus e Pro</h2>
                <p className="mt-1 text-sm text-muted">No Gratuito você acessa aulas essenciais selecionadas, além de questões, flashcards, mapa e repertórios.</p>
                <LinkButton href="/planos" className="mt-4">Ver planos</LinkButton>
              </div>
            )}
            <p className="mt-6 border-t border-line pt-4 text-[11px] text-muted">Material escrito e validado pela equipe NEXO. A leitura não altera seu domínio: pratique e explique para gerar evidências.</p>
          </Card>
          {activities[0] && <ExplanationBox activityId={activities[0].id} prompt={activities[0].prompt} quota={{ remaining: quota.remaining, limit: quota.limit }} />}
          {fixQ && (
            <section>
              <h2 className="mb-3 text-lg font-bold text-ink">Exercício de fixação</h2>
              <QuestionPlayer q={fixQ} mode="avulsa" initialLayout={(pref?.questionLayout as "vertical") ?? "vertical"} />
            </section>
          )}
        </div>
        <aside className="col-span-12 space-y-6 lg:col-span-4">
          <Card>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Materiais do subtópico</p>
            <h3 className="mt-1 text-base font-bold text-ink">{node?.name}</h3>
            <Progress className="mt-3" value={siblings.length ? (siblings.filter((s) => done.has(s.id)).length / siblings.length) * 100 : 0} label="Materiais concluídos" />
            <p className="mt-1 text-[11px] text-muted">{siblings.filter((s) => done.has(s.id)).length} de {siblings.length} concluídos</p>
            <ul className="mt-4 space-y-2">
              {siblings.map((s, i) => (
                <li key={s.id}>
                  <Link href={`/estudar/aula/${s.id}`} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${s.id === lesson.id ? "border border-primary-2 bg-soft font-semibold text-ink" : "bg-surface-2 text-ink hover:bg-soft"}`}>
                    <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${done.has(s.id) ? "bg-success-soft text-success" : "bg-surface text-muted"}`}>{done.has(s.id) ? <CheckCircle2 className="h-4 w-4" /> : i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">{s.title}<span className="block text-[11px] font-normal text-muted">{s.minutes} min{s.id === lesson.id ? " · agora" : ""}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          {node && <LinkButton href={`/estudar/conteudo/${node.slug}`} variant="soft" className="w-full"><BookOpen className="h-4 w-4" /> Voltar ao roteiro do subtópico</LinkButton>}
          <Notice>Sem professor virtual ou chat durante o estudo: as dúvidas viram atividades de prática e explicação, avaliadas após o envio.</Notice>
        </aside>
      </div>
    </div>
  );
}
