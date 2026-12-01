import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, inArray, lte } from "drizzle-orm";
import { ArrowRight, BookOpen, ChevronRight, FileText, RotateCcw, TrendingUp } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { masteryMap } from "@/modules/performance/service";
import { findDiscipline } from "@/modules/curriculum/service";
import { getDb, schema } from "@/lib/db";
import { Badge, Card, CardHeader, InfoDetails, LinkButton, PageHeader, Progress } from "@/components/ui";
import { LiquidContainer } from "@/components/domain/liquid";
import { pct } from "@/lib/utils";

export default async function DisciplinaPage({ params }: { params: Promise<{ area: string; disciplina: string }> }) {
  const user = await requirePageUser();
  const { area: areaSlug, disciplina } = await params;
  const { areas, tree } = await masteryMap(user.userId);
  const found = findDiscipline(tree, areaSlug, disciplina);
  if (!found) notFound();
  const { area, discipline } = found;
  const node = areas.find((a) => a.key === area.code)!.children!.find((d) => d.key === discipline.slug)!;
  const subIds = discipline.topics.flatMap((t) => t.subtopics.map((s) => s.id));
  const skillIds = discipline.topics.flatMap((t) => t.subtopics.map((s) => s.skillId));
  const db = await getDb();
  const lessons = subIds.length ? await db.select().from(schema.lessons).where(and(inArray(schema.lessons.subtopicId, subIds), eq(schema.lessons.status, "publicado"))) : [];
  const progress = lessons.length ? await db.select().from(schema.lessonProgress).where(and(eq(schema.lessonProgress.userId, user.userId), inArray(schema.lessonProgress.lessonId, lessons.map((l) => l.id)))) : [];
  const reviews = skillIds.length ? await db.select().from(schema.reviewSchedules).where(and(eq(schema.reviewSchedules.userId, user.userId), eq(schema.reviewSchedules.status, "pendente"), inArray(schema.reviewSchedules.skillId, skillIds), lte(schema.reviewSchedules.dueAt, new Date(Date.now() + 3 * 86_400_000)))) : [];
  const [lastEv] = skillIds.length ? await db.select({ skillId: schema.learningEvidence.skillId }).from(schema.learningEvidence).where(and(eq(schema.learningEvidence.userId, user.userId), inArray(schema.learningEvidence.skillId, skillIds))).orderBy(desc(schema.learningEvidence.occurredAt)).limit(1) : [];
  const current = lastEv ? tree.bySkill.get(lastEv.skillId) : null;
  const currentTopic = current ? node.children!.find((t) => t.key === current.topicSlug) : null;
  const lessonsBySub = new Map<string, typeof lessons>();
  for (const l of lessons) lessonsBySub.set(l.subtopicId, [...(lessonsBySub.get(l.subtopicId) ?? []), l]);
  const done = new Set(progress.filter((p) => p.completedAt).map((p) => p.lessonId));
  const support = lessons.filter((l) => l.kind === "resumo" || l.kind === "visual" || l.kind === "exemplo_resolvido").slice(0, 4);

  return (
    <div>
      <PageHeader
        breadcrumb={[{ label: "Estudar", href: "/estudar" }, { label: area.name.split(" e suas")[0], href: "/estudar" }, { label: discipline.name }]}
        title={discipline.name}
        subtitle={`${discipline.topics.length} tópicos e ${node.total} subtópicos da matriz do ENEM. Estude em qualquer ordem: as recomendações apenas sugerem prioridades.`}
        action={<Badge tone="soft">• {area.name}</Badge>}
      />
      <section className="hero-petroleo mb-8 rounded-3xl p-8 text-white shadow-xl shadow-primary/10">
        {current && currentTopic ? (
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-xl">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">Tópico em andamento • continuar de onde parou</p>
              <h2 className="mt-2 text-2xl font-bold">{current.topicName}: {current.name}</h2>
              <p className="mt-2 text-xs text-white/80">{currentTopic.evaluated} de {currentTopic.total} subtópicos com evidências · {currentTopic.consolidated} consolidados</p>
              <div className="mt-4 flex items-center gap-3"><div className="h-2 w-64 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-accent" style={{ width: `${currentTopic.coverage}%` }} /></div><span className="text-xs font-semibold">{pct(currentTopic.coverage, 0)} coberto</span></div>
            </div>
            <LinkButton href={`/estudar/conteudo/${current.slug}`} variant="inverse" className="rounded-full">Continuar <ArrowRight className="h-4 w-4" /></LinkButton>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-xl">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">Ponto de partida</p>
              <h2 className="mt-2 text-2xl font-bold">Comece por um conteúdo de alta relevância</h2>
              <p className="mt-2 text-xs text-white/80">Sem diagnóstico obrigatório: o NEXO aprende com suas primeiras atividades.</p>
            </div>
            {discipline.topics[0]?.subtopics[0] && <LinkButton href={`/estudar/conteudo/${(discipline.topics.flatMap((t) => t.subtopics).find((s) => s.relevance === "alta") ?? discipline.topics[0].subtopics[0]).slug}`} variant="inverse" className="rounded-full">Começar <ArrowRight className="h-4 w-4" /></LinkButton>}
          </div>
        )}
      </section>

      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 space-y-4 lg:col-span-8">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-lg font-bold text-ink">Tópicos da trilha</h2>
              <p className="text-xs text-muted">{discipline.topics.length} tópicos · {lessons.length} materiais validados</p>
            </div>
          </div>
          {discipline.topics.map((t, idx) => {
            const tn = node.children!.find((x) => x.key === t.slug)!;
            const tLessons = t.subtopics.flatMap((s) => lessonsBySub.get(s.id) ?? []);
            const tDone = tLessons.filter((l) => done.has(l.id)).length;
            const altas = t.subtopics.filter((s) => s.relevance === "alta").length;
            const inProgress = tn.evaluated > 0 && tn.consolidated < tn.total;
            return (
              <Link key={t.slug} href={`/estudar/${area.slug}/${discipline.slug}/${t.slug}`} className={`block rounded-2xl border bg-surface p-5 shadow-sm transition hover:border-primary-2 ${current?.topicSlug === t.slug ? "border-primary-2 ring-1 ring-primary-2/30" : "border-line"}`}>
                <div className="flex items-start gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-soft text-sm font-bold text-primary dark:text-link">{idx + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <Badge tone={tn.consolidated === tn.total ? "success" : inProgress ? "primary" : "neutral"}>{tn.consolidated === tn.total && tn.total > 0 ? "Consolidado" : inProgress ? `Em andamento • ${pct(tn.coverage, 0)}` : "Disponível"}</Badge>
                      {altas > 0 && <Badge tone="accent">{altas} de alta relevância</Badge>}
                      {t.incidenceRef && <Badge tone="outline" >{String((t.incidenceRef as { share_pct?: number }).share_pct ?? "")}% da disciplina (dossiê 2025)</Badge>}
                    </div>
                    <h3 className="text-base font-bold text-ink">{t.name}</h3>
                    <p className="mt-0.5 truncate text-xs text-muted">{t.subtopics.slice(0, 4).map((s) => s.name).join(", ")}{t.subtopics.length > 4 ? "…" : ""}</p>
                    <div className="mt-3 flex items-center justify-between text-xs text-muted"><span>{t.subtopics.length} subtópicos · {tLessons.length} materiais</span><span className="font-semibold text-ink">{tn.consolidated} de {tn.total} consolidados{tLessons.length ? ` · ${tDone}/${tLessons.length} lidos` : ""}</span></div>
                    <Progress className="mt-2" value={tn.curricularMastery} label={`Domínio em ${t.name}`} />
                  </div>
                  <ChevronRight className="mt-3 h-4 w-4 shrink-0 text-subtle" />
                </div>
              </Link>
            );
          })}
        </div>
        <aside className="col-span-12 space-y-6 lg:col-span-4">
          <Card>
            <CardHeader title={`Seu domínio em ${discipline.name}`} icon={<TrendingUp className="h-5 w-5" />} />
            <div className="flex items-center gap-4 rounded-2xl bg-surface-2 p-4">
              <LiquidContainer value={node.curricularMastery} size={84} />
              <div className="text-xs text-muted">
                <p><strong className="text-ink">{node.consolidated}</strong> consolidadas de {node.total}</p>
                <p><strong className="text-ink">{node.evaluated}</strong> com evidências (cobertura {pct(node.coverage, 0)})</p>
                <p>Acertos: <strong className="text-ink">{node.answered ? pct((node.correct / node.answered) * 100, 0) : "—"}</strong></p>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {node.children!.filter((t) => t.evaluated > 0).slice(0, 5).map((t) => (
                <div key={t.key}>
                  <div className="flex justify-between text-xs"><span className="text-ink">{t.name}</span><span className="font-semibold text-ink">{pct(t.curricularMastery, 0)}</span></div>
                  <Progress value={t.curricularMastery} className="mt-1" label={t.name} />
                </div>
              ))}
            </div>
            <InfoDetails summary="Sem estimativa de nota TRI" className="mt-4">O NEXO mostra habilidades consolidadas, cobertura e acertos. Não estimamos nota TRI em nenhuma tela.</InfoDetails>
          </Card>
          <Card>
            <CardHeader title="Revisão espaçada" icon={<RotateCcw className="h-5 w-5" />} action={reviews.length ? <Badge tone="accent">{reviews.length} pendente{reviews.length > 1 ? "s" : ""}</Badge> : undefined} />
            {reviews.length ? (
              <ul className="space-y-2">
                {reviews.slice(0, 3).map((r) => {
                  const n = tree.bySkill.get(r.skillId);
                  return n ? <li key={r.id}><Link href={`/estudar/conteudo/${n.slug}`} className="block rounded-xl bg-surface-2 px-3 py-2.5 hover:bg-soft"><p className="text-sm font-semibold text-ink">{n.name}</p><p className="text-[11px] text-muted">{r.reason}</p></Link></li> : null;
                })}
              </ul>
            ) : <p className="text-xs text-muted">Nenhuma revisão desta disciplina nos próximos dias.</p>}
          </Card>
          <Card>
            <CardHeader title="Material de apoio" icon={<FileText className="h-5 w-5" />} action={<span className="text-xs text-muted">{support.length} itens</span>} />
            {support.length ? support.map((l) => (
              <Link key={l.id} href={`/estudar/aula/${l.id}`} className="flex items-center justify-between rounded-xl px-2 py-2.5 hover:bg-surface-2">
                <span className="flex items-center gap-3 text-sm text-ink"><BookOpen className="h-4 w-4 text-primary-2" />{l.title}</span>
                <ChevronRight className="h-4 w-4 text-subtle" />
              </Link>
            )) : <p className="text-xs text-muted">Resumos e exemplos resolvidos desta disciplina estão em produção.</p>}
          </Card>
        </aside>
      </div>
    </div>
  );
}
