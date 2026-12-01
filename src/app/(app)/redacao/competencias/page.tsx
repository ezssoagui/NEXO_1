import Link from "next/link";
import { requirePageUser } from "@/modules/auth/guards";
import { COMPETENCIES, HUMAN_RIGHTS_PRINCIPLES, RUBRIC_SOURCE, ZERO_REASONS } from "@/modules/essays/rubric";
import { Card, PageHeader } from "@/components/ui";
import { EssayTabs } from "@/components/domain/essay-tabs";

export const metadata = { title: "Competências da redação" };

const TIPS: Record<number, string[]> = {
  1: ["Revise concordância, regência, crase e pontuação.", "Evite marcas de oralidade e gírias.", "Prefira períodos claros a frases muito longas."],
  2: ["Aborde o tema completo, não apenas o assunto geral.", "Use repertório pertinente e articulado ao argumento — não decorativo.", "Mantenha proposição, argumentação e conclusão."],
  3: ["Planeje um projeto de texto antes de escrever.", "Desenvolva os argumentos com explicação e evidência.", "Busque autoria: vá além dos textos motivadores."],
  4: ["Varie conectivos e retomadas, sem exagero.", "Articule parágrafos entre si e ideias dentro deles.", "Coesão é relação lógica, não quantidade de conectivos."],
  5: ["Inclua agente, ação, modo/meio, finalidade e um detalhamento.", "Articule a proposta à discussão do texto.", "Respeite os direitos humanos."],
};

/** Teoria de cada competência (6.5) a partir da cartilha oficial — sem fórmula única de texto */
export default async function CompetenciasPage() {
  await requirePageUser();
  return (
    <div>
      <PageHeader title="As cinco competências" subtitle={`Critérios e níveis oficiais da ${RUBRIC_SOURCE.title} (Inep). Não existe fórmula única: estes são os critérios de avaliação.`} />
      <EssayTabs active="competencias" />
      <div className="space-y-6">
        {COMPETENCIES.map((c) => (
          <Card key={c.n}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Competência {c.n} · {c.short}</p>
                <h2 className="mt-1 text-lg font-bold text-ink">{c.title}</h2>
                <p className="mt-1 text-xs text-muted">Observa: {c.focus.join(", ")}.</p>
              </div>
              <Link href={`/redacao/exercicios?c=${c.n}`} className="rounded-xl bg-soft px-3 py-2 text-xs font-semibold text-primary dark:text-link">Exercícios da C{c.n}</Link>
            </div>
            <div className="mt-4 grid gap-2">
              {Object.entries(c.levels).sort((a, b) => Number(b[0]) - Number(a[0])).map(([score, desc]) => (
                <div key={score} className="flex gap-3 rounded-xl bg-surface-2 p-3 text-sm"><span className="w-12 shrink-0 font-display font-extrabold text-ink">{score}</span><span className="text-ink">{desc}</span></div>
              ))}
            </div>
            <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muted">{TIPS[c.n].map((t) => <li key={t}>{t}</li>)}</ul>
            {c.n === 5 && <p className="mt-3 text-xs text-muted">Princípios norteadores dos direitos humanos considerados: {HUMAN_RIGHTS_PRINCIPLES.join("; ")}.</p>}
          </Card>
        ))}
        <Card>
          <h2 className="text-lg font-bold text-ink">Situações de nota zero</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink">{Object.values(ZERO_REASONS).map((z) => <li key={z}>{z}</li>)}</ul>
          <p className="mt-3 text-xs text-muted">Trechos copiados dos textos motivadores são desconsiderados na contagem mínima de linhas.</p>
        </Card>
      </div>
    </div>
  );
}
