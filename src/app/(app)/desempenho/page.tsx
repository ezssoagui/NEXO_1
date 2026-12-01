import Link from "next/link";
import { CheckCircle2, CircleDashed, Hourglass, PenLine, Target } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { accuracyByDifficulty, errorTypeBreakdown, masteryMap, recentAttempts, weeklyAccuracy } from "@/modules/performance/service";
import { examHistory } from "@/modules/simulations/service";
import { essayIndicators } from "@/modules/essays/service";
import { userAnsweredStats } from "@/modules/questions/service";
import { COMPETENCIES } from "@/modules/essays/rubric";
import { ERROR_TYPES } from "@/config/pedagogy";
import { Badge, Card, CardHeader, EmptyState, InfoDetails, PageHeader, Progress, Tabs } from "@/components/ui";
import { LiquidContainer } from "@/components/domain/liquid";
import { MasteryTree } from "@/components/domain/mastery-tree";
import { formatDate, pct } from "@/lib/utils";

export const metadata = { title: "Desempenho" };

const TABS = [["geral", "Geral"], ["mapa", "Mapa de domínio"], ["questoes", "Questões"], ["simulados", "Simulados"], ["redacao", "Redação"]] as const;
const AREA: Record<string, string> = { LC: "Linguagens", CH: "Humanas", CN: "Natureza", MT: "Matemática" };

/** Página de desempenho (4.8, 8.9): acertos, cobertura e domínio separados; sem TRI */
export default async function DesempenhoPage({ searchParams }: { searchParams: Promise<{ aba?: string; periodo?: string }> }) {
  const user = await requirePageUser();
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.aba) ? sp.aba! : "geral";
  const recent = sp.periodo !== "todo";
  const since = recent ? new Date(Date.now() - 30 * 86_400_000) : undefined;
  const { areas, overall } = await masteryMap(user.userId, since);
  const qs = (o: Record<string, string>) => `/desempenho?${new URLSearchParams({ aba: tab, periodo: recent ? "30d" : "todo", ...o }).toString()}`;

  return (
    <div>
      <PageHeader title="Desempenho" subtitle="Indicadores internos de aprendizagem — não são garantia de aprovação nem nota oficial." />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs active={tab} items={TABS.map(([k, l]) => ({ key: k, label: l, href: `/desempenho?aba=${k}&periodo=${recent ? "30d" : "todo"}` }))} />
        <div className="mb-6 inline-flex rounded-xl border border-line bg-surface p-1 text-xs">
          <Link href={qs({ periodo: "30d" })} className={`rounded-lg px-3 py-1.5 font-semibold ${recent ? "bg-surface-2 text-ink" : "text-muted"}`}>Últimos 30 dias</Link>
          <Link href={qs({ periodo: "todo" })} className={`rounded-lg px-3 py-1.5 font-semibold ${!recent ? "bg-surface-2 text-ink" : "text-muted"}`}>Todo o histórico</Link>
        </div>
      </div>

      {(tab === "geral" || tab === "mapa") && (
        <>
          <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={<CheckCircle2 className="h-4 w-4" />} label="Habilidades consolidadas" value={`${overall.consolidated}`} suffix={`/ ${overall.total}`} hint={`${pct(overall.curricularMastery, 1)} de domínio curricular`} bar={overall.curricularMastery} />
            <StatCard icon={<Hourglass className="h-4 w-4" />} label="Provisórias" value={`${overall.provisional}`} suffix="em consolidação" hint="Aguardam evidência de transferência ou retenção" bar={(overall.provisional / Math.max(1, overall.total)) * 100} />
            <StatCard icon={<CircleDashed className="h-4 w-4" />} label="Aguardando evidência" value={`${overall.total - overall.evaluated}`} suffix="não avaliadas" hint="Ausência de evidência não conta como erro" bar={((overall.total - overall.evaluated) / Math.max(1, overall.total)) * 100} />
            <StatCard icon={<Target className="h-4 w-4" />} label="Cobertura curricular" value={pct(overall.coverage, 1)} suffix="" hint={`${overall.evaluated} habilidades com evidências`} bar={overall.coverage} />
          </div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-bold text-ink">Grandes áreas</h2>
            <span className="text-xs text-muted">Recipiente = % de habilidades consolidadas</span>
          </div>
          <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {areas.map((a) => (
              <Card key={a.key} className="flex flex-col items-center p-5 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{AREA[a.key]}</p>
                <h3 className="mb-3 mt-1 text-sm font-bold text-ink">{a.name.replace(" e suas Tecnologias", "")}</h3>
                <LiquidContainer value={a.curricularMastery} size={110} label="Domínio curricular" />
                <div className="mt-4 w-full space-y-1 border-t border-line pt-3 text-xs">
                  <div className="flex justify-between"><span className="text-muted">Cobertura</span><span className="font-semibold text-ink">{a.evaluated}/{a.total} hab.</span></div>
                  <div className="flex justify-between"><span className="text-muted">Consolidadas</span><span className="font-semibold text-ink">{a.consolidated}</span></div>
                  <div className="flex justify-between"><span className="text-muted">Acertos</span><span className="font-semibold text-ink">{a.answered ? pct((a.correct / a.answered) * 100, 0) : "—"}</span></div>
                </div>
              </Card>
            ))}
          </div>
          <Card>
            <CardHeader title="Árvore de competências" subtitle="Expanda área → disciplina → tópico → subtópico. Peso visual igual entre habilidades; a relevância atua na priorização, não na porcentagem." />
            <MasteryTree nodes={areas} />
          </Card>
          <InfoDetails summary="4 dimensões de aprendizagem" className="mt-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <p><strong className="text-ink">Resolução (50%)</strong> — acertos ponderados por dificuldade (fácil 50%, média 35%, difícil 15%).</p>
              <p><strong className="text-ink">Compreensão (25%)</strong> — explicações ativas e CPE avaliados após o envio.</p>
              <p><strong className="text-ink">Transferência (15%)</strong> — acertos em questões inéditas após prática em outras.</p>
              <p><strong className="text-ink">Retenção (10%)</strong> — evidência posterior (7+ dias) e revisões de flashcards.</p>
            </div>
            <p className="mt-3">D = 0,50R + 0,25C + 0,15T + 0,10M. Estados: provisório ≥ 70 com evidência mínima; consolidado ≥ 85 com todas as dimensões. Parâmetros experimentais, versionados e em calibração; sem evidência, a dimensão fica vazia (não vale zero). Inatividade não reduz domínio.</p>
          </InfoDetails>
        </>
      )}

      {tab === "questoes" && <QuestoesTab userId={user.userId} since={since} />}
      {tab === "simulados" && <SimuladosTab userId={user.userId} />}
      {tab === "redacao" && <RedacaoTab userId={user.userId} />}
    </div>
  );
}

function StatCard({ icon, label, value, suffix, hint, bar }: { icon: React.ReactNode; label: string; value: string; suffix: string; hint: string; bar: number }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between text-xs font-semibold text-ink">{label}<span className="text-muted">{icon}</span></div>
      <p className="mt-3 font-display text-3xl font-extrabold text-ink">{value} <span className="text-sm font-medium text-muted">{suffix}</span></p>
      <p className="mt-1 text-[11px] text-muted">{hint}</p>
      <Progress value={bar} className="mt-3 h-1.5" label={label} />
    </Card>
  );
}

async function QuestoesTab({ userId, since }: { userId: string; since?: Date }) {
  const [stats, byDiff, errors, weekly, recent] = await Promise.all([userAnsweredStats(userId, since), accuracyByDifficulty(userId, since), errorTypeBreakdown(userId), weeklyAccuracy(userId), recentAttempts(userId, 12)]);
  const label = Object.fromEntries(ERROR_TYPES.map((e) => [e.id, e.label]));
  if (!stats.total) return <EmptyState title="Nenhuma questão respondida neste período" text="Responda questões no banco, em listas ou sessões para ver seus indicadores." />;
  const max = Math.max(...weekly.map((w) => w.n), 1);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Acertos" subtitle="Respostas corretas / respostas consideradas, sem ponderação TRI." />
        <p className="font-display text-4xl font-extrabold text-ink">{pct((stats.correct / stats.total) * 100, 1)}</p>
        <p className="text-xs text-muted">{stats.correct} de {stats.total} questões</p>
        <div className="mt-5 space-y-3">
          {(["facil", "media", "dificil"] as const).map((d) => {
            const r = byDiff.find((x) => x.difficulty === d);
            const v = r && r.n ? (r.ok / r.n) * 100 : 0;
            return <div key={d}><div className="flex justify-between text-xs"><span className="text-ink">{d === "facil" ? "Fáceis" : d === "media" ? "Médias" : "Difíceis"}</span><span className="text-muted">{r ? `${r.ok}/${r.n}` : "—"}</span></div><Progress value={v} className="mt-1" label={d} /></div>;
          })}
        </div>
      </Card>
      <Card>
        <CardHeader title="Evolução semanal" subtitle="Questões respondidas e acertos por semana (últimas 12)." />
        <div className="flex h-40 items-end gap-2" role="img" aria-label="Gráfico de barras de questões por semana">
          {weekly.map((w) => (
            <div key={w.week} className="flex flex-1 flex-col items-center gap-1" title={`${formatDate(w.week)}: ${w.ok}/${w.n}`}>
              <div className="flex w-full flex-col justify-end overflow-hidden rounded-md bg-soft" style={{ height: `${(w.n / max) * 100}%` }}>
                <div className="w-full bg-primary dark:bg-link" style={{ height: `${w.n ? (w.ok / w.n) * 100 : 0}%` }} />
              </div>
              <span className="text-[9px] text-muted">{w.week.slice(5)}</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-muted">Barra clara: respondidas · parte escura: acertos.</p>
      </Card>
      <Card>
        <CardHeader title="Tipos de erro informados" subtitle="Classificação opcional em Matemática e Natureza. Um erro isolado não prova sua causa." />
        {errors.filter((e) => e.type).length ? errors.filter((e) => e.type).map((e) => <div key={e.type} className="flex justify-between border-t border-line py-2 text-sm first:border-t-0"><span className="text-ink">{label[e.type!] ?? e.type}</span><span className="font-semibold text-ink">{e.n}</span></div>) : <p className="text-sm text-muted">Nenhum tipo de erro informado.</p>}
        <Link href="/questoes/caderno-de-erros" className="mt-3 inline-block text-xs font-semibold text-link">Abrir caderno de erros →</Link>
      </Card>
      <Card>
        <CardHeader title="Histórico recente" />
        {recent.map((r) => <div key={r.id} className="flex items-center gap-3 border-t border-line py-2 text-xs first:border-t-0"><Badge tone={r.isCorrect ? "success" : "danger"}>{r.isCorrect ? "Acerto" : "Erro"}</Badge><span className="text-ink">{AREA[r.areaCode]}</span><span className="text-muted">{r.context}</span><span className="ml-auto text-muted">{formatDate(r.createdAt)}</span></div>)}
      </Card>
    </div>
  );
}

async function SimuladosTab({ userId }: { userId: string }) {
  const hist = (await examHistory(userId)).filter((h) => h.attempt.status === "finalizado");
  if (!hist.length) return <EmptyState title="Nenhum simulado finalizado" text="Os simulados são opcionais. Quando você fizer, a evolução por área aparece aqui." action={<Link href="/simulados" className="text-sm font-semibold text-link">Ir para simulados</Link>} />;
  return (
    <Card>
      <CardHeader title="Histórico de simulados" subtitle="Acertos e percentuais por área. Provas de composições diferentes não são diretamente comparáveis; nenhuma previsão de nota TRI." />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-muted"><th className="py-2">Data</th><th>Simulado</th>{["LC", "CH", "CN", "MT"].map((a) => <th key={a}>{AREA[a]}</th>)}<th>Total</th></tr></thead>
          <tbody>
            {hist.map(({ attempt, exam }) => {
              const r = attempt.result as { correct: number; total: number; pct: number; byArea: Record<string, { correct: number; total: number; pct: number }> };
              return (
                <tr key={attempt.id} className="border-t border-line">
                  <td className="py-2.5 text-muted">{formatDate(attempt.finishedAt)}</td>
                  <td><Link href={`/simulados/${attempt.id}/resultado`} className="font-semibold text-link">{exam.title}</Link></td>
                  {["LC", "CH", "CN", "MT"].map((a) => <td key={a} className="text-ink">{r.byArea[a] ? `${r.byArea[a].correct}/${r.byArea[a].total}` : "—"}</td>)}
                  <td className="font-bold text-ink">{r.correct}/{r.total} ({pct(r.pct, 0)})</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

async function RedacaoTab({ userId }: { userId: string }) {
  const ind = await essayIndicators(userId);
  if (!ind.count) return <EmptyState icon={<PenLine className="h-5 w-5" />} title="Nenhuma redação avaliada" text="As notas estimadas aparecem aqui após a primeira correção." action={<Link href="/redacao" className="text-sm font-semibold text-link">Escrever redação</Link>} />;
  const pts = ind.series.map((s, i) => ({ x: ind.series.length > 1 ? (i / (ind.series.length - 1)) * 100 : 50, y: 100 - (s.total / 1000) * 100, v: s.total }));
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Notas estimadas" subtitle="Última, média, máxima e evolução geral." />
        <div className="grid grid-cols-3 gap-3 text-center">
          {[["Última", ind.last], ["Média", ind.avg], ["Máxima", ind.max]].map(([l, v]) => <div key={l as string} className="rounded-xl bg-surface-2 p-3"><p className="text-[10px] font-semibold uppercase text-muted">{l as string}</p><p className="font-display text-2xl font-extrabold text-ink">{v as number}</p></div>)}
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="mt-5 h-40 w-full" role="img" aria-label="Evolução das notas de redação">
          <polyline fill="none" stroke="var(--primary-2)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" points={pts.map((p) => `${p.x},${p.y}`).join(" ")} />
          {pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="1.6" fill="var(--primary)"><title>{p.v}</title></circle>)}
        </svg>
      </Card>
      <Card>
        <CardHeader title="Por competência" subtitle="Média e última nota em cada competência." />
        <div className="space-y-3">
          {ind.perComp.map((c) => (
            <div key={c.n}>
              <div className="flex justify-between text-xs"><span className="text-ink">C{c.n} · {COMPETENCIES[c.n - 1].short}</span><span className="text-muted">média <strong className="text-ink">{c.avg}</strong> · última {c.last} · máx {c.max}</span></div>
              <Progress value={((c.avg ?? 0) / 200) * 100} className="mt-1" label={`C${c.n}`} />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
