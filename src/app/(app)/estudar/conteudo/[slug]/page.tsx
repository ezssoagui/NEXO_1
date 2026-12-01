import Link from "next/link";
import { notFound } from "next/navigation";
import { and, count, eq } from "drizzle-orm";
import { BookOpen, CheckCircle2, ChevronRight, ClipboardCheck, Layers, Lock, Lightbulb, Sparkles } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { getCurriculum } from "@/modules/curriculum/service";
import { lessonsForSubtopic, lessonAccess } from "@/modules/lessons/service";
import { activitiesForSkill } from "@/modules/explanations/service";
import { getDb, schema } from "@/lib/db";
import { Badge, Card, CardHeader, InfoDetails, PageHeader, Progress } from "@/components/ui";
import { RelevanceBadge, StateBadge } from "@/components/domain/badges";
import { StartSessionButton } from "./start-session";
import { STATE_LABEL } from "@/modules/mastery/calc";
import type { MasteryState } from "@/config/pedagogy";

const KIND_LABEL: Record<string, string> = { aula: "Aula completa", microaula: "Microaula", resumo: "Resumo", exemplo_resolvido: "Exemplo resolvido", visual: "Representação visual" };

/** Página do subtópico: roteiro de aprendizagem (teoria, prática, explicação, revisão) — combinável, nunca obrigatório (2.3) */
export default async function ConteudoPage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requirePageUser();
  const { slug } = await params;
  const tree = await getCurriculum();
  const node = tree.bySubtopicSlug.get(slug);
  if (!node) notFound();
  const db = await getDb();
  const area = tree.areas.find((a) => a.code === node.areaCode)!;
  const [lessons, activities] = await Promise.all([lessonsForSubtopic(node.id), activitiesForSkill(node.skillId)]);
  const progress = await db.select().from(schema.lessonProgress).where(eq(schema.lessonProgress.userId, user.userId));
  const doneSet = new Set(progress.filter((p) => p.completedAt).map((p) => p.lessonId));
  const [m] = await db.select().from(schema.skillMastery).where(and(eq(schema.skillMastery.userId, user.userId), eq(schema.skillMastery.skillId, node.skillId)));
  const [{ n: qCount }] = await db.select({ n: count() }).from(schema.questionClassifications).innerJoin(schema.questions, eq(schema.questions.id, schema.questionClassifications.questionId)).where(and(eq(schema.questionClassifications.skillId, node.skillId), eq(schema.questionClassifications.role, "principal"), eq(schema.questions.status, "publicado")));
  const [{ n: cardCount }] = await db.select({ n: count() }).from(schema.flashcards).where(eq(schema.flashcards.skillId, node.skillId));
  const access = await Promise.all(lessons.map((l) => lessonAccess(user.userId, l)));
  const state = (m?.state as MasteryState) ?? "nao_avaliado";
  const deps = tree.connections.filter((c) => c.to === node.skillId).map((c) => tree.bySkill.get(c.from)).filter(Boolean);
  const next = tree.connections.filter((c) => c.from === node.skillId).map((c) => tree.bySkill.get(c.to)).filter(Boolean);
  const explanation = (m?.evidenceSummary as { explanation?: string[] } | undefined)?.explanation ?? [];

  return (
    <div>
      <PageHeader
        breadcrumb={[{ label: "Estudar", href: "/estudar" }, { label: node.disciplineName, href: `/estudar/${area.slug}/${node.disciplineSlug}` }, { label: node.topicName, href: `/estudar/${area.slug}/${node.disciplineSlug}/${node.topicSlug}` }, { label: node.name }]}
        eyebrow={`${node.areaName} · ${node.disciplineName}`}
        title={node.name}
        action={<div className="flex flex-wrap gap-2"><StateBadge state={state} /><RelevanceBadge relevance={node.relevance} status={node.relevanceStatus} /></div>}
      />
      <section className="hero-petroleo mb-8 rounded-3xl p-8 text-white">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">Sessão adaptativa</p>
            <h2 className="mt-2 text-2xl font-bold">Uma sessão montada para o seu momento neste conteúdo</h2>
            <p className="mt-2 text-xs text-white/80">O motor combina teoria, questões oficiais, explicação ativa e revisão conforme suas evidências. Você vê e ajusta a composição antes de começar.</p>
            <div className="mt-4 flex flex-wrap gap-4 text-xs text-white/85">
              <span className="flex items-center gap-1.5"><BookOpen className="h-4 w-4" /> {lessons.length} materiais</span>
              <span className="flex items-center gap-1.5"><ClipboardCheck className="h-4 w-4" /> {Number(qCount)} questões classificadas</span>
              <span className="flex items-center gap-1.5"><Sparkles className="h-4 w-4" /> {activities.length} atividades conceituais</span>
              <span className="flex items-center gap-1.5"><Layers className="h-4 w-4" /> {Number(cardCount)} flashcards</span>
            </div>
          </div>
          <StartSessionButton skillId={node.skillId} />
        </div>
      </section>

      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 space-y-4 lg:col-span-8">
          <div>
            <h2 className="text-lg font-bold text-ink">Roteiro de aprendizagem</h2>
            <p className="text-xs text-muted">Recursos combináveis, não etapas obrigatórias. Ler não comprova domínio: pratique e explique.</p>
          </div>
          {lessons.map((l, i) => (
            <Link key={l.id} href={`/estudar/aula/${l.id}`} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:border-primary-2">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${doneSet.has(l.id) ? "bg-success-soft text-success" : "bg-soft text-primary dark:text-link"}`}>{doneSet.has(l.id) ? <CheckCircle2 className="h-5 w-5" /> : access[i] ? <BookOpen className="h-5 w-5" /> : <Lock className="h-5 w-5" />}</span>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2 text-[11px] text-muted"><span className="font-semibold uppercase tracking-wide">{KIND_LABEL[l.kind]}</span>· {l.minutes} min {!access[i] && <Badge tone="accent">Plus e Pro</Badge>} {doneSet.has(l.id) && <Badge tone="success">Lido</Badge>}</div>
                <h3 className="truncate text-base font-semibold text-ink">{l.title}</h3>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-subtle" />
            </Link>
          ))}
          {!lessons.length && <div className="rounded-2xl border border-dashed border-line-strong p-5 text-sm text-muted">Material teórico deste subtópico em produção e validação. Você já pode praticar com questões, explicações e flashcards.</div>}
          <Link href={`/questoes?subtopico=${node.slug}`} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:border-primary-2">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-soft text-primary dark:text-link"><ClipboardCheck className="h-5 w-5" /></span>
            <div className="flex-1"><p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Prática livre</p><h3 className="text-base font-semibold text-ink">Questões oficiais deste subtópico ({Number(qCount)})</h3></div>
            <ChevronRight className="h-4 w-4 text-subtle" />
          </Link>
          {activities.length > 0 && (
            <Link href={`/estudar/conteudo/${node.slug}/explicacao`} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:border-primary-2">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-soft text-primary dark:text-link"><Sparkles className="h-5 w-5" /></span>
              <div className="flex-1"><p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Compreensão</p><h3 className="text-base font-semibold text-ink">Explique com suas palavras ({activities.length} atividades)</h3></div>
              <ChevronRight className="h-4 w-4 text-subtle" />
            </Link>
          )}
          <div className="flex items-start gap-4 rounded-2xl border border-line bg-surface p-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-white"><Lightbulb className="h-5 w-5" /></span>
            <div>
              <h3 className="text-sm font-bold text-ink">Dica pedagógica NEXO</h3>
              <p className="mt-0.5 text-xs text-muted">Tente recuperar o conteúdo de memória antes de consultar a teoria: a recuperação ativa fortalece a retenção. Use a teoria quando travar, não como primeiro passo obrigatório.</p>
            </div>
          </div>
        </div>
        <aside className="col-span-12 space-y-6 lg:col-span-4">
          <Card>
            <CardHeader title="Seu desempenho" action={<StateBadge state={state} />} />
            {m && m.state !== "nao_avaliado" ? (
              <div className="space-y-3">
                {[["Resolução", m.r], ["Compreensão", m.c], ["Transferência", m.t], ["Retenção", m.m]].map(([label, v]) => (
                  <div key={label as string}>
                    <div className="flex justify-between text-xs"><span className="text-muted">{label as string}</span><span className="font-semibold text-ink">{v === null ? "sem evidência" : `${Math.round(v as number)}`}</span></div>
                    <Progress value={(v as number | null) ?? 0} className="mt-1" label={label as string} />
                  </div>
                ))}
                <InfoDetails summary="Como o estado é calculado">
                  Índice ponderado D = 0,50·Resolução + 0,25·Compreensão + 0,15·Transferência + 0,10·Retenção{m.d !== null ? ` (atual: ${m.d.toFixed(1)})` : ""}. Ausência de evidência não vale zero. Estado atual: {STATE_LABEL[state]}. {explanation.join(" ")}
                </InfoDetails>
              </div>
            ) : <p className="text-sm text-muted">Ainda sem evidências. Comece por uma sessão ou pela prática livre — não presumimos que você desconhece o conteúdo.</p>}
          </Card>
          {(deps.length > 0 || next.length > 0) && (
            <Card>
              <CardHeader title="Conexões" subtitle="Bases úteis e conteúdos relacionados. Nada fica bloqueado." />
              {deps.map((d) => <Link key={d!.slug} href={`/estudar/conteudo/${d!.slug}`} className="block rounded-xl px-2 py-2 text-sm text-ink hover:bg-surface-2">↳ Base: {d!.name}</Link>)}
              {next.map((d) => <Link key={d!.slug} href={`/estudar/conteudo/${d!.slug}`} className="block rounded-xl px-2 py-2 text-sm text-ink hover:bg-surface-2">→ Aplica em: {d!.name}</Link>)}
            </Card>
          )}
          {node.relevanceNote && <InfoDetails summary="Sobre a relevância deste conteúdo">{node.relevanceNote}</InfoDetails>}
        </aside>
      </div>
    </div>
  );
}
