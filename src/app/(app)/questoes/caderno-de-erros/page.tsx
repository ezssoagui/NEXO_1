import Link from "next/link";
import { BookX } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { errorNotebook } from "@/modules/questions/service";
import { Badge, Card, EmptyState, InfoDetails, PageHeader } from "@/components/ui";
import { QuestionsTabs } from "@/components/domain/questions-tabs";
import { DifficultyBadge } from "@/components/domain/badges";
import { formatDate } from "@/lib/utils";
import { ERROR_TYPES } from "@/config/pedagogy";

export const metadata = { title: "Caderno de erros" };

const STATUS: Record<string, { label: string; tone: "danger" | "accent" | "success" }> = { aberto: { label: "Em aberto", tone: "danger" }, em_recuperacao: { label: "Em recuperação", tone: "accent" }, superado: { label: "Superado", tone: "success" } };

/**
 * Caderno de erros automático (5.7): questão, resposta, gabarito, conteúdo, dificuldade, data, tentativas,
 * tipo de erro, CPE e estado de recuperação. Sem anotações pessoais ou favoritos (5.12, 5.13).
 */
export default async function CadernoPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await requirePageUser();
  const { status } = await searchParams;
  const rows = await errorNotebook(user.userId, { status });
  const label = Object.fromEntries(ERROR_TYPES.map((e) => [e.id, e.label]));
  return (
    <div>
      <PageHeader title="Caderno de erros" subtitle="Preenchido automaticamente. Um erro só é marcado como superado com novas evidências em questões diferentes — não basta acertar a mesma questão." />
      <QuestionsTabs active="erros" />
      <div className="mb-6 flex flex-wrap gap-2">
        {[["", "Todos"], ["aberto", "Em aberto"], ["em_recuperacao", "Em recuperação"], ["superado", "Superados"]].map(([k, l]) => (
          <Link key={k} href={k ? `/questoes/caderno-de-erros?status=${k}` : "/questoes/caderno-de-erros"} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${(status ?? "") === k ? "bg-primary text-white" : "bg-surface text-muted ring-1 ring-line"}`}>{l}</Link>
        ))}
      </div>
      {!rows.length ? <EmptyState icon={<BookX className="h-5 w-5" />} title="Nenhum erro registrado" text="Os erros entram aqui automaticamente quando você responde questões." /> : (
        <div className="space-y-4">
          {rows.map((r) => (
            <Card key={r.id} id={r.id} className="scroll-mt-24 p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                {r.node && <Badge tone="soft">{r.node.disciplineName} · {r.node.name}</Badge>}
                {r.question && <DifficultyBadge difficulty={r.question.difficulty} />}
                {r.errorType && <Badge tone="outline">{label[r.errorType] ?? r.errorType}</Badge>}
                {Boolean(r.cpe) && <Badge tone="outline">CPE realizado</Badge>}
                <span className="ml-auto text-[11px] text-muted">{formatDate(r.createdAt)} · {r.attempts} tentativa{r.attempts > 1 ? "s" : ""}</span>
              </div>
              {r.question && (
                <>
                  <p className="line-clamp-3 text-sm text-ink">{r.question.stem}</p>
                  <p className="mt-2 text-xs text-muted">Sua resposta: <strong className="text-danger">{r.selectedAnswer}</strong> · Gabarito: <strong className="text-success">{r.question.answerKey}</strong></p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <Link href={`/questoes/${r.question.id}`} className="text-xs font-semibold text-link">Refazer questão</Link>
                    {r.node && <Link href={`/estudar/conteudo/${r.node.slug}`} className="text-xs font-semibold text-link">Estudar o conteúdo</Link>}
                    {r.question.solution && (
                      <InfoDetails summary="Ver resolução" className="w-full">{r.question.solution}</InfoDetails>
                    )}
                  </div>
                </>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
