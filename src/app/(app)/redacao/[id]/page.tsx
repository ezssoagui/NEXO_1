import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requirePageUser } from "@/modules/auth/guards";
import { essayDetail } from "@/modules/essays/service";
import { quotaStatus } from "@/modules/quotas/service";
import { COMPETENCIES, ZERO_REASONS } from "@/modules/essays/rubric";
import { Badge, Card, InfoDetails, Notice, PageHeader } from "@/components/ui";
import { EssayReview } from "./essay-review";
import { formatDateTime } from "@/lib/utils";

const BAND = (t: number) => (t >= 900 ? "Faixa excelente" : t >= 700 ? "Faixa boa" : t >= 500 ? "Faixa intermediária" : "Em desenvolvimento");

/** Avaliação detalhada (6.2, design "Redação — Competências") */
export default async function RedacaoAvaliacaoPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const { id } = await params;
  const d = await essayDetail(user.userId, id).catch(() => null);
  if (!d) notFound();
  if (d.essay.status === "rascunho") redirect(`/redacao/escrever/${id}`);
  const ev = d.evaluation;
  const comps = (ev?.competencies as Array<{ n: number; score: number; justification: string; quotes: string[]; strengths: string[]; issues: string[]; improvements: string[] }>) ?? [];
  const simulated = ev?.model === "simulado-local";
  const rewriteQ = await quotaStatus(user.userId, "reescritas");
  return (
    <div>
      <PageHeader
        breadcrumb={[{ label: "Redação", href: "/redacao" }, { label: "Avaliação detalhada" }]}
        title={d.theme?.title ?? "Redação"}
        subtitle={`Versão ${d.essay.versionNumber} · enviada em ${formatDateTime(d.essay.submittedAt)} · ${d.essay.wordCount} palavras · ${d.essay.lineEstimate} linhas estimadas`}
        action={<Badge tone="soft">{d.theme?.year ? `ENEM ${d.theme.year}` : "Tema inédito"}</Badge>}
      />
      {d.essay.status === "em_avaliacao" && <Notice className="mb-6">Sua redação está em avaliação. Atualize a página em instantes.</Notice>}
      {simulated && <Notice tone="accent" className="mb-6">Avaliação SIMULADA do ambiente local (sem IA configurada). As notas abaixo são fictícias, não entram nos indicadores e não consumiram franquia.</Notice>}
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 lg:col-span-7">
          <EssayReview essayId={d.essay.id} text={d.essay.text} comps={comps} rewriteQuota={{ remaining: rewriteQ.remaining, limit: rewriteQ.limit }} canRewrite={Boolean(ev && !ev.zeroReason)} themeId={d.essay.themeId} />
          {d.rewrites.length > 0 && (
            <Card className="mt-6">
              <h2 className="mb-3 text-base font-bold text-ink">Reescritas de trechos</h2>
              <div className="space-y-4">
                {d.rewrites.map((r) => {
                  const pe = (r.evaluation?.competencies as Array<{ competency: number; progress: string; feedback: string; improvements: string[]; original?: string }> | undefined)?.[0];
                  return (
                    <div key={r.id} className="rounded-xl border border-line p-4 text-sm">
                      <div className="mb-2 flex gap-2"><Badge tone="soft">C{r.focusCompetency}</Badge>{pe && <Badge tone={pe.progress === "melhorou" ? "success" : pe.progress === "piorou" ? "danger" : "neutral"}>{pe.progress}</Badge>}</div>
                      {pe?.original && <p className="text-xs text-muted line-through">{pe.original}</p>}
                      <p className="mt-1 text-ink">{r.text}</p>
                      {pe && <p className="mt-2 text-xs text-muted">{pe.feedback}</p>}
                      {!pe && <p className="mt-2 text-xs text-muted">{r.status === "avaliada" ? "" : "Avaliação indisponível; nenhuma franquia consumida."}</p>}
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-[11px] text-muted">Avaliação parcial da reescrita: não equivale a uma nota completa.</p>
            </Card>
          )}
        </div>
        <aside className="col-span-12 space-y-6 lg:col-span-5">
          <Card>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Nota estimada</p>
                <p className="font-display text-5xl font-extrabold text-ink">{ev?.total ?? (simulated ? "—" : "…")}<span className="text-lg font-semibold text-muted"> / 1000</span></p>
              </div>
              {ev?.total !== null && ev?.total !== undefined && <Badge tone="success">{BAND(ev.total)}</Badge>}
            </div>
            {ev?.zeroReason && <Notice tone="danger" className="mt-4">Nota zero: {ZERO_REASONS[ev.zeroReason as keyof typeof ZERO_REASONS] ?? ev.zeroReason}. {ev.model === "regra-oficial" ? "Aplicada pela regra oficial sem chamada de IA; nenhuma franquia consumida." : ""}</Notice>}
            <div className="mt-5 space-y-3 border-t border-line pt-4">
              {COMPETENCIES.map((c) => {
                const s = comps.find((x) => x.n === c.n)?.score;
                return (
                  <div key={c.n}>
                    <div className="flex justify-between text-xs"><span className="text-ink">C{c.n} • {c.short}</span><span className={s === 200 ? "font-bold text-success" : "font-semibold text-ink"}>{s ?? "—"} / 200</span></div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-soft"><div className={`h-full rounded-full ${s === 200 ? "bg-success-fill" : "bg-primary dark:bg-link"}`} style={{ width: `${((s ?? 0) / 200) * 100}%` }} /></div>
                  </div>
                );
              })}
            </div>
            {comps.some((c) => c.improvements.length) && (
              <div className="mt-5 border-t border-line pt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Sugestões de melhoria</p>
                <ul className="mt-2 space-y-1.5 text-xs text-ink">{comps.flatMap((c) => c.improvements.slice(0, 1).map((i) => <li key={`${c.n}-${i}`} className="rounded-lg bg-surface-2 px-3 py-2">C{c.n}: {i}</li>))}</ul>
              </div>
            )}
            {ev?.summary && <p className="mt-4 text-sm text-muted">{ev.summary}</p>}
          </Card>
          {d.versions.length > 1 && (
            <Card>
              <h3 className="mb-2 text-sm font-bold text-ink">Versões deste tema</h3>
              {d.versions.sort((a, b) => a.versionNumber - b.versionNumber).map((v) => <Link key={v.id} href={`/redacao/${v.id}`} className={`block rounded-lg px-3 py-2 text-sm ${v.id === d.essay.id ? "bg-soft font-semibold" : "hover:bg-surface-2"}`}>Versão {v.versionNumber} · {formatDateTime(v.createdAt)}</Link>)}
            </Card>
          )}
          <InfoDetails summary="Sobre esta nota">Estimativa de um avaliador por IA, orientada pela cartilha oficial do Inep 2026, com notas por competência em passos de 40. Não é a nota oficial. A correção é independente das suas notas anteriores. Modelo: {ev?.model ?? "—"} · prompt {ev?.promptVersion ?? "—"}.</InfoDetails>
        </aside>
      </div>
    </div>
  );
}
