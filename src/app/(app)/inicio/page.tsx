import Link from "next/link";
import { ArrowRight, BookOpen, ChevronRight, GraduationCap, Layers, RotateCcw, ShieldCheck } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { activeRecommendations, resumableSession } from "@/modules/adaptive-engine/service";
import { dashboardSummary } from "@/modules/performance/service";
import { gamificationSummary } from "@/modules/gamification/service";
import { dueCount } from "@/modules/flashcards/service";
import { getDb, schema } from "@/lib/db";
import { and, count, eq, lte } from "drizzle-orm";
import { Card, InfoDetails, LinkButton, Progress } from "@/components/ui";
import { LiquidContainer } from "@/components/domain/liquid";
import { RecommendationList, type RecItem } from "@/components/domain/recommendations";
import { pct } from "@/lib/utils";
import { CATEGORY_LABEL } from "@/modules/adaptive-engine/engine";

export const metadata = { title: "Início" };

/** Dashboard (4.9, 10.2): prioriza recomendações e retomada; resumo pessoal discreto; sem gráficos extensos */
export default async function InicioPage() {
  const user = await requirePageUser();
  const [recs, resume, summary, g, due] = await Promise.all([
    activeRecommendations(user.userId),
    resumableSession(user.userId),
    dashboardSummary(user.userId),
    gamificationSummary(user.userId),
    dueCount(user.userId),
  ]);
  const db = await getDb();
  const [{ reviews }] = await db.select({ reviews: count() }).from(schema.reviewSchedules).where(and(eq(schema.reviewSchedules.userId, user.userId), eq(schema.reviewSchedules.status, "pendente"), lte(schema.reviewSchedules.dueAt, new Date())));
  const isNew = summary.evaluated === 0 && summary.answered === 0;
  const firstName = user.profile.name.split(" ")[0];
  const items: RecItem[] = recs.filter((r) => r.node).map((r) => ({ id: r.id, skillId: r.skillId, category: r.category, reason: r.reason, subtopic: r.node!.name, discipline: r.node!.disciplineName, areaCode: r.node!.areaCode, topic: r.node!.topicName, slug: r.node!.slug }));

  return (
    <div className="grid grid-cols-12 items-start gap-8">
      <div className="col-span-12 space-y-8 xl:col-span-8">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">{isNew ? "Sua jornada começa aqui." : `Bom te ver, ${firstName}.`}</h1>
          <p className="mt-1.5 text-sm font-medium text-primary-2 dark:text-link">O NEXO aprende com você para descobrir o que realmente precisa estudar.</p>
        </div>

        <section className="hero-petroleo relative overflow-hidden rounded-3xl p-8 text-white shadow-xl shadow-primary/10">
          <div className="relative z-10 max-w-lg">
            {resume ? (
              <>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-accent">Continuar de onde parou</div>
                <h2 className="text-2xl font-bold leading-tight">{resume.node?.name ?? "Sessão de estudo"}</h2>
                <p className="mb-6 mt-2 text-xs text-white/85">
                  {resume.node ? `${resume.node.disciplineName} • ${resume.node.topicName}` : ""} · {CATEGORY_LABEL[resume.category as keyof typeof CATEGORY_LABEL] ?? resume.category} · atividade {Math.min(resume.currentIndex + 1, (resume.plan as { activities: unknown[] }).activities.length)} de {(resume.plan as { activities: unknown[] }).activities.length}
                </p>
                <LinkButton href={`/sessao/${resume.id}`} variant="inverse" className="rounded-full">Retomar sessão <ArrowRight className="h-4 w-4" /></LinkButton>
              </>
            ) : (
              <>
                <h2 className="text-2xl font-bold leading-tight">{isNew ? "Vamos descobrir seu próximo passo?" : "Seu próximo passo está pronto"}</h2>
                <p className="mb-6 mt-2 text-xs leading-relaxed text-white/85">Comece a estudar e, conforme você avança, o NEXO adapta suas recomendações ao seu conhecimento.</p>
                <LinkButton href={items[0] ? `/estudar/conteudo/${items[0].slug}` : "/estudar"} variant="inverse" className="rounded-full">Começar a estudar <ArrowRight className="h-4 w-4" /></LinkButton>
              </>
            )}
          </div>
          <div className="pointer-events-none absolute right-8 top-1/2 hidden h-56 w-56 -translate-y-1/2 items-center justify-center sm:flex" aria-hidden>
            <div className="absolute h-40 w-40 rounded-full bg-accent/20 blur-2xl" />
            <div className="glass-tile flex h-32 w-32 rotate-12 items-center justify-center rounded-3xl shadow-2xl">
              <GraduationCap className="h-16 w-16 text-white" strokeWidth={1.6} />
            </div>
          </div>
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <QuickAction href="/estudar" icon={<BookOpen className="h-5 w-5" />} title="Explorar conteúdos" text="Escolha livremente o que deseja estudar." />
          <QuickAction href="/simulados?diagnostico=1" icon={<ShieldCheck className="h-5 w-5" />} title="Realizar diagnóstico" text="Opcional: conheça melhor seu nível de preparação." />
        </div>

        <section>
          <div className="mb-4">
            <h3 className="text-lg font-bold tracking-tight text-ink">Recomendado para você</h3>
            <p className="text-xs text-muted">{isNew ? "Pontos de partida: conteúdos fundamentais e de alta relevância, com exploração entre as áreas." : "Prioridades calculadas a partir das suas evidências. Você decide o que estudar."}</p>
          </div>
          <RecommendationList items={items} />
        </section>
      </div>

      <aside className="col-span-12 space-y-6 xl:col-span-4">
        <Card className="rounded-3xl p-7">
          {isNew ? (
            <>
              <h3 className="text-xl font-bold leading-snug text-ink">Seu progresso começa com você.</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">À medida que você estuda, seu mapa de aprendizagem ganha forma.</p>
              <div className="my-8 flex justify-center"><LiquidContainer value={0} size={130} label="Habilidades consolidadas" /></div>
            </>
          ) : (
            <>
              <h3 className="text-lg font-bold text-ink">Seu resumo</h3>
              <div className="my-5 flex items-center gap-5">
                <LiquidContainer value={summary.curricularMastery} size={96} />
                <dl className="flex-1 space-y-2.5 text-xs">
                  <Row label="Domínio curricular" value={pct(summary.curricularMastery, 1)} hint={`${summary.consolidated} de ${summary.totalEligible} habilidades`} />
                  <Row label="Cobertura" value={pct(summary.coverage, 1)} hint={`${summary.evaluated} avaliadas`} />
                  <Row label="Acertos" value={summary.accuracy === null ? "—" : pct(summary.accuracy, 0)} hint={`${summary.correct}/${summary.answered} questões`} />
                </dl>
              </div>
              <div className="space-y-3 border-t border-line pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink">Nível {g.level} · {g.className}</span>
                  <span className="text-muted">{g.xpIntoLevel}/{g.xpForNext} XP</span>
                </div>
                <Progress value={g.progress * 100} tone="accent" label="Progresso do nível" />
                <p className="text-xs text-muted">Sequência atual: <strong className="text-ink">{g.streak} {g.streak === 1 ? "dia" : "dias"}</strong></p>
              </div>
              <InfoDetails summary="Como ler estes indicadores" className="mt-4">
                Acertos, cobertura e domínio são indicadores distintos. O recipiente mostra a porcentagem de habilidades <strong>consolidadas</strong>; cobertura é a parte do currículo já avaliada. Detalhes por dimensão (resolução, compreensão, transferência e retenção) ficam na página de Desempenho.
              </InfoDetails>
            </>
          )}
          <LinkButton href="/desempenho?aba=mapa" variant="soft" className="mt-6 w-full">Acessar mapa de domínio <ArrowRight className="h-3.5 w-3.5" /></LinkButton>
        </Card>
        {(reviews > 0 || due > 0) && (
          <Card className="rounded-3xl">
            <h3 className="mb-3 text-base font-bold text-ink">Revisões</h3>
            <div className="space-y-2">
              {reviews > 0 && <Link href="/estudar/revisoes" className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2.5 text-sm hover:bg-soft"><span className="flex items-center gap-2"><RotateCcw className="h-4 w-4 text-primary-2" /> {reviews} conteúdo{reviews > 1 ? "s" : ""} para revisar</span><ChevronRight className="h-4 w-4 text-muted" /></Link>}
              {due > 0 && <Link href="/estudar/flashcards" className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2.5 text-sm hover:bg-soft"><span className="flex items-center gap-2"><Layers className="h-4 w-4 text-primary-2" /> {due} flashcard{due > 1 ? "s" : ""} pendente{due > 1 ? "s" : ""}</span><ChevronRight className="h-4 w-4 text-muted" /></Link>}
            </div>
            <p className="mt-3 text-[11px] text-muted">Sem cronograma obrigatório: uma atividade livre com evidência suficiente também conta como revisão.</p>
          </Card>
        )}
      </aside>
    </div>
  );
}

function QuickAction({ href, icon, title, text }: { href: string; icon: React.ReactNode; title: string; text: string }) {
  return (
    <Link href={href} className="group flex items-center justify-between rounded-2xl border border-line bg-surface p-4 shadow-sm transition hover:border-primary-2 hover:shadow-md">
      <div className="flex items-center gap-3.5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-soft text-primary dark:text-link">{icon}</span>
        <div>
          <h4 className="text-sm font-bold text-ink">{title}</h4>
          <p className="text-xs text-muted">{text}</p>
        </div>
      </div>
      <ChevronRight className="ml-2 h-4 w-4 shrink-0 text-primary-2 transition group-hover:translate-x-0.5" />
    </Link>
  );
}

function Row({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div>
      <div className="flex justify-between"><dt className="text-muted">{label}</dt><dd className="font-bold text-ink">{value}</dd></div>
      <div className="text-[10px] text-subtle">{hint}</div>
    </div>
  );
}
