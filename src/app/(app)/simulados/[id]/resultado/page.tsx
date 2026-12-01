import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, MinusCircle, XCircle } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { examReview } from "@/modules/simulations/service";
import { listThemes } from "@/modules/essays/service";
import { Badge, Card, InfoDetails, LinkButton, PageHeader, Progress } from "@/components/ui";
import { pct } from "@/lib/utils";
import { EssayFromExam } from "./essay-from-exam";

const AREA: Record<string, string> = { LC: "Linguagens", CH: "Humanas", CN: "Natureza", MT: "Matemática" };

/** Resultados em acertos/percentuais por área e geral; nenhuma estimativa TRI (8.8) */
export default async function ResultadoPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const { id } = await params;
  const data = await examReview(user.userId, id).catch(() => null);
  if (!data) notFound();
  const r = data.attempt.result as { correct: number; total: number; pct: number; byArea: Record<string, { correct: number; total: number; answered: number; pct: number }> };
  const minutes = Math.round(data.attempt.elapsedMs / 60000);
  const themes = data.exam.includesEssay ? await listThemes("oficial") : [];
  return (
    <div>
      <PageHeader breadcrumb={[{ label: "Simulados", href: "/simulados" }, { label: "Resultado" }]} title={data.exam.title} subtitle={`Tempo total: ${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}min. Resultado em acertos: a dificuldade oficial serve à seleção e ao diagnóstico, não a uma nota estimada.`} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Acertos totais</p>
          <p className="mt-2 font-display text-5xl font-extrabold text-ink">{r.correct}<span className="text-xl font-semibold text-muted">/{r.total}</span></p>
          <p className="mt-1 text-sm text-muted">{pct(r.pct, 1)} de acertos</p>
          <InfoDetails summary="Sem nota TRI" className="mt-4">Comparar simulados de composições diferentes exige cautela: use a evolução por área e o mapa de domínio.</InfoDetails>
        </Card>
        <Card className="lg:col-span-2">
          <h2 className="mb-4 text-base font-bold text-ink">Por área</h2>
          <div className="space-y-4">
            {Object.entries(r.byArea).map(([area, v]) => (
              <div key={area}>
                <div className="flex justify-between text-sm"><span className="font-semibold text-ink">{AREA[area]}</span><span className="text-muted">{v.correct}/{v.total} · {pct(v.pct, 1)} · {v.answered} respondidas</span></div>
                <Progress value={v.pct} className="mt-1.5" label={AREA[area]} />
              </div>
            ))}
          </div>
        </Card>
      </div>
      {data.exam.includesEssay && <EssayFromExam themes={themes.slice(0, 6).map((t) => ({ id: t.id, title: t.title, year: t.year }))} />}
      <h2 className="mb-3 mt-8 text-lg font-bold text-ink">Revisão das questões</h2>
      <div className="space-y-2">
        {data.items.map((it) => {
          const ok = it.selected === it.answerKey;
          return (
            <details key={it.questionId} className="rounded-2xl border border-line bg-surface">
              <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
                {it.annulled ? <MinusCircle className="h-5 w-5 text-muted" /> : !it.selected ? <MinusCircle className="h-5 w-5 text-subtle" /> : ok ? <CheckCircle2 className="h-5 w-5 text-success" /> : <XCircle className="h-5 w-5 text-danger" />}
                <span className="text-sm font-semibold text-ink">{it.position}.</span>
                <Badge tone="neutral">{AREA[it.areaCode]}</Badge>
                <span className="truncate text-xs text-muted">{it.stem}</span>
                <span className="ml-auto shrink-0 text-xs font-semibold text-muted">{it.selected ?? "—"} / {it.answerKey}</span>
              </summary>
              <div className="border-t border-line px-5 py-4 text-sm text-ink">
                <p className="mb-3 whitespace-pre-line">{it.stem}</p>
                {it.solution && <p className="rounded-xl bg-surface-2 p-3 text-sm">{it.solution}</p>}
                <Link href={`/questoes/${it.questionId}`} className="mt-3 inline-block text-xs font-semibold text-link">Abrir questão</Link>
              </div>
            </details>
          );
        })}
      </div>
      <div className="mt-8 flex gap-2"><LinkButton href="/desempenho?aba=simulados">Ver evolução</LinkButton><LinkButton href="/simulados" variant="secondary">Novo simulado</LinkButton></div>
    </div>
  );
}
