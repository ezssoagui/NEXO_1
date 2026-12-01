import Link from "next/link";
import { ChevronRight, PenLine } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { essayHistory, essayIndicators, listThemes } from "@/modules/essays/service";
import { quotaStatus } from "@/modules/quotas/service";
import { COMPETENCIES } from "@/modules/essays/rubric";
import { Badge, Card, CardHeader, EmptyState, InfoDetails, PageHeader, Progress } from "@/components/ui";
import { EssayTabs } from "@/components/domain/essay-tabs";
import { ThemePicker } from "./theme-picker";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Redação" };

const STATUS: Record<string, string> = { rascunho: "Rascunho", em_avaliacao: "Em avaliação", avaliada: "Avaliada", invalida: "Não avaliada", falha: "Falhou", indisponivel: "IA indisponível" };

/** Módulo de redação (etapa 6): teoria, exercícios, repertórios, correção e reescrita */
export default async function RedacaoPage({ searchParams }: { searchParams: Promise<{ tema?: string }> }) {
  const user = await requirePageUser();
  const sp = await searchParams;
  const [themes, history, ind, essayQ, rewriteQ, exQ] = await Promise.all([listThemes(), essayHistory(user.userId), essayIndicators(user.userId), quotaStatus(user.userId, "redacoes_completas"), quotaStatus(user.userId, "reescritas"), quotaStatus(user.userId, "exercicios_discursivos")]);
  return (
    <div>
      <PageHeader title="Redação" subtitle="Correção nas cinco competências do ENEM, com justificativas que citam trechos do seu texto. A nota é uma estimativa da IA — não é a avaliação oficial do Inep." />
      <EssayTabs active="inicio" />
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 space-y-6 lg:col-span-8">
          <Card>
            <CardHeader title="Escrever nova redação" icon={<PenLine className="h-5 w-5" />} subtitle="Temas oficiais (regulares, PPL e reaplicações) e temas inéditos validados. Escrita exclusivamente digital, sem sugestões de IA durante a escrita." />
            <ThemePicker themes={themes.map((t) => ({ id: t.id, title: t.title, kind: t.kind, year: t.year, axis: t.axis }))} initial={sp.tema} />
          </Card>
          <section>
            <h2 className="mb-3 text-lg font-bold text-ink">Suas redações</h2>
            {!history.length ? <EmptyState icon={<PenLine className="h-5 w-5" />} title="Nenhuma redação ainda" text="Escolha um tema e comece. Seu rascunho é salvo automaticamente." /> : (
              <ul className="space-y-2">
                {history.map((e) => (
                  <li key={e.id}>
                    <Link href={e.status === "rascunho" ? `/redacao/escrever/${e.id}` : `/redacao/${e.id}`} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 hover:border-primary-2">
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex gap-2"><Badge tone={e.status === "avaliada" ? "success" : e.status === "rascunho" ? "neutral" : "accent"}>{STATUS[e.status] ?? e.status}</Badge>{e.versionNumber > 1 && <Badge tone="outline">Versão {e.versionNumber}</Badge>}{e.kind === "diagnostica" && <Badge tone="outline">Diagnóstica</Badge>}</div>
                        <p className="truncate text-sm font-semibold text-ink">{e.themeTitle}</p>
                        <p className="text-[11px] text-muted">{formatDate(e.submittedAt ?? e.createdAt)} · {e.wordCount} palavras</p>
                      </div>
                      {e.evaluation?.total !== null && e.evaluation?.total !== undefined && <span className="font-display text-xl font-extrabold text-ink">{e.evaluation.total}</span>}
                      <ChevronRight className="h-4 w-4 text-subtle" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <aside className="col-span-12 space-y-6 lg:col-span-4">
          <Card>
            <CardHeader title="Suas notas" subtitle="Última, média, máxima e evolução por competência." />
            {ind.count ? (
              <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[["Última", ind.last], ["Média", ind.avg], ["Máxima", ind.max]].map(([l, v]) => <div key={l as string} className="rounded-xl bg-surface-2 p-3"><p className="text-[10px] font-semibold uppercase text-muted">{l as string}</p><p className="font-display text-xl font-extrabold text-ink">{v as number}</p></div>)}
                </div>
                <div className="mt-4 space-y-2.5">
                  {ind.perComp.map((c) => (
                    <div key={c.n}>
                      <div className="flex justify-between text-xs"><span className="text-ink">C{c.n} · {COMPETENCIES[c.n - 1].short}</span><span className="font-semibold text-ink">{c.avg ?? "—"}<span className="text-muted">/200</span></span></div>
                      <Progress value={((c.avg ?? 0) / 200) * 100} className="mt-1" label={`C${c.n}`} />
                    </div>
                  ))}
                </div>
                {ind.weakest && <p className="mt-4 text-xs text-muted">Sugestão: pratique exercícios da <Link href={`/redacao/exercicios?c=${ind.weakest}`} className="font-semibold text-link">Competência {ind.weakest}</Link> e reescreva trechos ligados a ela.</p>}
              </>
            ) : <p className="text-sm text-muted">Suas notas estimadas aparecem aqui depois da primeira correção.</p>}
          </Card>
          <Card>
            <CardHeader title="Limites do seu plano" subtitle="Mesma qualidade de correção em todos os planos." />
            {[["Redações completas", essayQ], ["Reescritas", rewriteQ], ["Exercícios discursivos", exQ]].map(([l, q]) => {
              const s = q as typeof essayQ;
              return <div key={l as string} className="flex justify-between border-t border-line py-2 text-sm first:border-t-0"><span className="text-muted">{l as string}</span><span className="font-semibold text-ink">{s.limit === null ? "ilimitado" : `${s.remaining} de ${s.limit} no mês`}</span></div>;
            })}
            <p className="mt-2 text-[11px] text-muted">Falhas técnicas ou avaliações inválidas não consomem franquia. Materiais armazenados não usam IA.</p>
          </Card>
          <InfoDetails summary="Como a correção funciona">Uma única correção completa por envio, com modelo de IA superior, orientada pela cartilha oficial do Inep 2026 e por critérios recuperados por competência. Notas em passos de 40 por competência (0 a 200), total de 0 a 1000. A nota atual é independente das anteriores; o histórico só orienta recomendações.</InfoDetails>
        </aside>
      </div>
    </div>
  );
}
