import { notFound } from "next/navigation";
import { requirePageUser } from "@/modules/auth/guards";
import { getCurriculum } from "@/modules/curriculum/service";
import { activitiesForSkill, explanationHistory } from "@/modules/explanations/service";
import { quotaStatus } from "@/modules/quotas/service";
import { PageHeader, Badge } from "@/components/ui";
import { ExplanationBox } from "@/components/domain/explanation-box";
import { formatDateTime } from "@/lib/utils";

const SCORE = ["Insuficiente", "Parcial", "Adequada", "Profunda"];

export default async function ExplicacaoPage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requirePageUser();
  const { slug } = await params;
  const tree = await getCurriculum();
  const node = tree.bySubtopicSlug.get(slug);
  if (!node) notFound();
  const [acts, quota, history] = await Promise.all([activitiesForSkill(node.skillId), quotaStatus(user.userId, "explicacoes_ativas"), explanationHistory(user.userId)]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader breadcrumb={[{ label: "Estudar", href: "/estudar" }, { label: node.name, href: `/estudar/conteudo/${slug}` }, { label: "Explicação ativa" }]} title="Explique com suas palavras" subtitle={`Limite do seu plano: ${quota.limit === null ? "ilimitado" : `${quota.limit} por dia`} · restam ${quota.remaining ?? "∞"} hoje. Ao atingir o limite, as atividades sem IA continuam disponíveis.`} />
      <div className="space-y-6">
        {acts.map((a) => {
          const last = history.find((h) => h.activityId === a.id && h.status === "avaliada");
          return (
            <div key={a.id}>
              {last && <p className="mb-2 text-xs text-muted">Última avaliação: <Badge tone="soft">{SCORE[last.score ?? 0]}</Badge> em {formatDateTime(last.createdAt)}</p>}
              <ExplanationBox activityId={a.id} prompt={a.prompt} quota={{ remaining: quota.remaining, limit: quota.limit }} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
