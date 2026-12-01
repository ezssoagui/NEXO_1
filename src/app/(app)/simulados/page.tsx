import Link from "next/link";
import { ChevronRight, ClipboardList, ShieldCheck, Timer } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { examHistory, listExams } from "@/modules/simulations/service";
import { quotaStatus } from "@/modules/quotas/service";
import { Badge, Card, CardHeader, EmptyState, InfoDetails, PageHeader } from "@/components/ui";
import { NewExamForm, DiagnosticButton, StartOfficialButton } from "./new-exam";
import { formatDateTime, pct } from "@/lib/utils";

export const metadata = { title: "Simulados" };

/** Simulados opcionais e preparação real (4.11, 5.9): administrar tempo, familiarizar-se com a prova, achar dificuldades */
export default async function SimuladosPage({ searchParams }: { searchParams: Promise<{ diagnostico?: string }> }) {
  const user = await requirePageUser();
  const sp = await searchParams;
  const [exams, history, quota] = await Promise.all([listExams(), examHistory(user.userId), quotaStatus(user.userId, "simulados")]);
  const lang = user.profile.foreignLanguage;
  const officialExams = exams.filter((e) => { const l = (e.config as { language?: string | null }).language; return !l || !lang || l === lang; });
  return (
    <div>
      <PageHeader title="Simulados" subtitle="Treine o formato real do ENEM: 1º dia com 90 questões e redação em 5h30; 2º dia com 90 questões em 5h. Correção ao final e resultados em acertos — sem estimativa de nota TRI." />
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 space-y-6 lg:col-span-8">
          <Card>
            <CardHeader title="Simulado personalizado" icon={<Timer className="h-5 w-5" />} subtitle="Montado só com questões oficiais de diferentes edições, distribuição representativa de áreas e dificuldades, priorizando itens que você ainda não viu." />
            <NewExamForm hasLanguage={Boolean(user.profile.foreignLanguage)} />
            {quota.limit !== null && <p className="mt-3 text-xs text-muted">Plano Gratuito: {quota.remaining} de {quota.limit} simulado por mês.</p>}
          </Card>
          <Card>
            <CardHeader title="Provas oficiais anteriores" icon={<ClipboardList className="h-5 w-5" />} subtitle="Cadernos completos importados do Inep, na composição original." />
            {officialExams.length ? (
              <div className="max-h-[420px] overflow-y-auto pr-1">
                {officialExams.map((e) => {
                  const cfg = e.config as { itens?: number; faltantes?: number; provisorio?: boolean };
                  return (
                    <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3 first:border-t-0">
                      <div>
                        <p className="text-sm font-semibold text-ink">{e.title}</p>
                        <p className="text-[11px] text-muted">{cfg.itens ?? "?"} questões{cfg.faltantes ? ` (${cfg.faltantes} em revisão)` : ""} · {Math.floor((e.durationMinutes ?? 0) / 60)}h{String((e.durationMinutes ?? 0) % 60).padStart(2, "0")}{e.includesEssay ? " · com redação" : ""}{cfg.provisorio ? " · transcrição não revisada" : ""}</p>
                      </div>
                      <StartOfficialButton examId={e.id} />
                    </div>
                  );
                })}
              </div>
            ) : <p className="text-sm text-muted">As provas oficiais aparecem aqui assim que o acervo do ENEM for importado e publicado (Admin → Conteúdos).</p>}
          </Card>
          <section>
            <h2 className="mb-3 text-lg font-bold text-ink">Histórico</h2>
            {!history.length ? <EmptyState title="Nenhum simulado ainda" text="Simulados são opcionais. Quando fizer, o histórico aparece aqui." /> : (
              <ul className="space-y-2">
                {history.map(({ attempt, exam }) => {
                  const r = attempt.result as { correct: number; total: number; pct: number } | null;
                  return (
                    <li key={attempt.id}>
                      <Link href={attempt.status === "finalizado" ? `/simulados/${attempt.id}/resultado` : `/simulados/${attempt.id}`} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 hover:border-primary-2">
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex gap-2"><Badge tone={exam.kind === "diagnostico" ? "accent" : "soft"}>{exam.kind === "diagnostico" ? "Diagnóstico" : exam.kind === "oficial" ? "Prova oficial" : "Personalizado"}</Badge><Badge tone={attempt.status === "finalizado" ? "success" : "neutral"}>{attempt.status === "finalizado" ? "Finalizado" : attempt.status === "pausado" ? "Pausado" : "Em andamento"}</Badge></div>
                          <p className="text-sm font-semibold text-ink">{exam.title}</p>
                          <p className="text-[11px] text-muted">{formatDateTime(attempt.startedAt)}</p>
                        </div>
                        {r && <span className="text-sm font-bold text-ink">{r.correct}/{r.total} · {pct(r.pct, 0)}</span>}
                        <ChevronRight className="h-4 w-4 text-subtle" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
        <aside className="col-span-12 space-y-6 lg:col-span-4">
          <Card className={sp.diagnostico ? "ring-2 ring-primary-2" : ""}>
            <CardHeader title="Diagnóstico completo (opcional)" icon={<ShieldCheck className="h-5 w-5" />} />
            <p className="text-sm text-muted">180 questões das quatro áreas, sem cronômetro, com pausa e retomada e relatório ao final. Você pode informar sua confiança em cada resposta. Não é necessário para estudar.</p>
            <DiagnosticButton />
            <InfoDetails summary="Diagnóstico não é simulado" className="mt-4">O diagnóstico não tem cronômetro e não consome a franquia de simulados. A redação diagnóstica independente pode ser feita na seção Redação.</InfoDetails>
          </Card>
          <InfoDetails summary="Por que não mostramos nota TRI?">A nota TRI depende do padrão de respostas da população e dos parâmetros oficiais de cada aplicação. Estimá-la a partir de acertos geraria números enganosos. Mostramos acertos, percentuais por área e evolução.</InfoDetails>
        </aside>
      </div>
    </div>
  );
}
