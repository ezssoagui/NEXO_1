import Link from "next/link";
import { eq } from "drizzle-orm";
import { Award, Flame, Lock, Sparkles, Trophy } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { gamificationSummary, ranking, userAchievementsList } from "@/modules/gamification/service";
import { getDb, schema } from "@/lib/db";
import { Badge, Card, CardHeader, InfoDetails, PageHeader, Progress, Tabs } from "@/components/ui";
import { CLASSES } from "@/config/pedagogy";
import { formatDate } from "@/lib/utils";
import { RankingToggle } from "./ranking-toggle";

export const metadata = { title: "Perfil" };

/** Perfil com histórico, conquistas e ranking, sem poluir o estudo (9.9) */
export default async function PerfilPage({ searchParams }: { searchParams: Promise<{ ranking?: string }> }) {
  const user = await requirePageUser();
  const sp = await searchParams;
  const period = (["semanal", "mensal", "historico"].includes(sp.ranking ?? "") ? sp.ranking : "semanal") as "semanal" | "mensal" | "historico";
  const [g, achievements, rank] = await Promise.all([gamificationSummary(user.userId), userAchievementsList(user.userId), ranking(period)]);
  const db = await getDb();
  const [pref] = await db.select().from(schema.preferences).where(eq(schema.preferences.userId, user.userId));
  const me = rank.find((r) => r.userId === user.userId);
  return (
    <div>
      <PageHeader title={user.profile.displayName} subtitle={`${user.profile.name} · ENEM ${user.profile.enemTargetYear}${user.profile.courseGoal ? ` · ${user.profile.courseGoal}` : ""}`} />
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 space-y-6 lg:col-span-7">
          <Card>
            <div className="grid gap-6 sm:grid-cols-3">
              <div><p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-muted"><Sparkles className="h-3.5 w-3.5" /> Experiência</p><p className="font-display text-3xl font-extrabold text-ink">{g.xp.toLocaleString("pt-BR")}</p><p className="text-xs text-muted">XP acumulados</p></div>
              <div><p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-muted"><Award className="h-3.5 w-3.5" /> Nível</p><p className="font-display text-3xl font-extrabold text-ink">{g.level}</p><p className="text-xs text-muted">Classe {g.className}</p></div>
              <div><p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-muted"><Flame className="h-3.5 w-3.5" /> Sequência</p><p className="font-display text-3xl font-extrabold text-ink">{g.streak}</p><p className="text-xs text-muted">dias · recorde {g.longestStreak}</p></div>
            </div>
            <div className="mt-6"><div className="mb-1 flex justify-between text-xs text-muted"><span>Nível {g.level}</span><span>{g.xpIntoLevel} / {g.xpForNext} XP</span></div><Progress value={g.progress * 100} tone="accent" label="Progresso do nível" /></div>
            <div className="mt-5 flex flex-wrap gap-1.5">{CLASSES.map((c) => <Badge key={c.name} tone={c.name === g.className ? "accent" : "neutral"}>{c.name} {c.fromLevel}+</Badge>)}</div>
            <InfoDetails summary="Como funciona a experiência" className="mt-5">XP por atividade concluída, independentemente de acerto: questão 5, flashcard 2, microaula 10, aula 20, explicação ativa 10, exercício discursivo 10, reescrita 10, redação completa 30. Sem bônus por desempenho, sem perda de nível por inatividade e sem influência nas recomendações pedagógicas.</InfoDetails>
          </Card>
          <Card>
            <CardHeader title="Conquistas" icon={<Trophy className="h-5 w-5" />} subtitle="Marcos de participação e aprendizado, sem XP extra." />
            <div className="grid gap-3 sm:grid-cols-2">
              {achievements.map((a) => (
                <div key={a.code} className={`flex items-start gap-3 rounded-xl border p-3 ${a.unlockedAt ? "border-accent/50 bg-warning-soft" : "border-line opacity-70"}`}>
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${a.unlockedAt ? "bg-accent text-on-accent" : "bg-surface-2 text-muted"}`}>{a.unlockedAt ? <Trophy className="h-4 w-4" /> : <Lock className="h-4 w-4" />}</span>
                  <div><p className="text-sm font-semibold text-ink">{a.title}</p><p className="text-xs text-muted">{a.description}</p>{a.unlockedAt && <p className="mt-0.5 text-[10px] text-muted">{formatDate(a.unlockedAt)}</p>}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
        <aside className="col-span-12 space-y-6 lg:col-span-5">
          <Card>
            <CardHeader title="Ranking por XP" subtitle="Participação voluntária, com nome de exibição. Sem notas, escola ou dados pessoais." />
            <RankingToggle optIn={pref?.rankingOptIn ?? false} isMinor={user.profile.isMinor} />
            <Tabs active={period} items={[{ key: "semanal", label: "Semana", href: "/perfil?ranking=semanal" }, { key: "mensal", label: "Mês", href: "/perfil?ranking=mensal" }, { key: "historico", label: "Histórico", href: "/perfil?ranking=historico" }]} />
            {rank.length ? (
              <ol className="space-y-1.5">
                {rank.slice(0, 20).map((r) => (
                  <li key={r.userId} className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${r.userId === user.userId ? "bg-soft font-semibold" : ""}`}>
                    <span className="w-6 text-right text-xs text-muted">{r.position}</span>
                    <span className="flex-1 text-ink">{r.displayName}</span>
                    <span className="text-xs text-muted">{r.xp.toLocaleString("pt-BR")} XP</span>
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-muted">Ninguém no ranking deste período ainda.</p>}
            {pref?.rankingOptIn && !me && <p className="mt-2 text-xs text-muted">Você ainda não tem XP neste período.</p>}
            <p className="mt-3 text-[11px] text-muted">Nenhum prêmio altera o acesso a conteúdos. Não há competição entre escolas.</p>
          </Card>
          <Link href="/configuracoes" className="block text-center text-xs font-semibold text-link">Editar nome de exibição e preferências</Link>
        </aside>
      </div>
    </div>
  );
}
