import Link from "next/link";
import { notFound } from "next/navigation";
import { getQuestionAdmin, nextQuestionInQueue } from "@/modules/admin/questions";
import { getCurriculum } from "@/modules/curriculum/service";
import { aiConfigured } from "@/integrations/openai/client";
import { assetUrl } from "@/integrations/r2/storage";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui";
import { QuestionEditor } from "./question-editor";
import { formatDateTime } from "@/lib/utils";

/** Curadoria de uma questão: conferir → classificar → resolver → verificar direitos → publicar (12.5, 15.4) */
export default async function AdminQuestao({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ status?: string }> }) {
  const { id } = await params;
  const { status } = await searchParams;
  const data = await getQuestionAdmin(id).catch(() => null);
  if (!data) notFound();
  const { q, cls, source } = data;
  const tree = await getCurriculum();
  const options = [...tree.bySkill.values()].filter((n) => n.areaCode === q.areaCode).map((n) => ({ skillId: n.skillId, label: `${n.disciplineName} › ${n.topicName} › ${n.name}` }));
  const next = await nextQuestionInQueue(id, status ?? q.status);
  return (
    <div>
      <PageHeader
        breadcrumb={[{ label: "Conteúdos", href: `/admin/conteudo?tipo=questao&status=${status ?? q.status}` }, { label: `ENEM ${q.year} · Q${q.coPosicao ?? "?"}` }]}
        title={`ENEM ${q.year} — questão ${q.coPosicao ?? "?"}${q.language ? ` (${q.language})` : ""}`}
        subtitle={`Área ${q.areaCode} · ${q.applicationDay ?? "?"}º dia · versão ${q.version} · atualizada em ${formatDateTime(q.updatedAt)}`}
        action={<div className="flex flex-wrap gap-2"><Badge tone={q.status === "publicado" ? "success" : q.status === "em_validacao" ? "soft" : "neutral"}>{q.status}</Badge><Badge tone={q.rightsStatus === "pendente" ? "accent" : "outline"}>direitos: {q.rightsStatus}</Badge>{q.annulled && <Badge tone="danger">sem gabarito/anulada</Badge>}{next && <Link href={`/admin/conteudo/questao/${next}?status=${status ?? q.status}`} className="rounded-full bg-surface-2 px-3 py-1 text-xs font-semibold text-ink">Próxima da fila →</Link>}</div>}
      />
      {source && <p className="mb-4 rounded-xl border border-dashed border-accent bg-warning-soft px-4 py-3 text-xs text-ink">Fonte: <strong>{source.title}</strong>. {source.notes}</p>}
      {((q.images as Array<{ key: string; alt: string }> | null) ?? []).length > 0 && (
        <Card className="mb-6">
          <CardHeader title="Imagens da fonte" subtitle="Confira se correspondem à prova oficial. Antes de publicar, copie para o armazenamento próprio (R2) se os direitos permitirem." />
          <div className="flex flex-wrap gap-3">{(q.images as Array<{ key: string; alt: string }>).map((img) => <a key={img.key} href={assetUrl(img.key) ?? "#"} target="_blank" rel="noreferrer"><img src={assetUrl(img.key) ?? ""} alt={img.alt} className="max-h-48 rounded-lg border border-line" /></a>)}</div>
        </Card>
      )}
      <QuestionEditor
        id={q.id}
        status={q.status}
        initial={{ stem: q.stem, command: q.command, supportText: q.supportText, alternatives: q.alternatives as Array<{ letter: "A"; text: string; imageUrl?: string | null }>, answerKey: q.answerKey, difficulty: q.difficulty, solution: q.solution, rightsStatus: q.rightsStatus }}
        classification={{ principal: cls.find((c) => c.role === "principal")?.skillId ?? null, secondary: cls.filter((c) => c.role === "secundario").map((c) => c.skillId), official: cls.find((c) => c.role === "principal")?.officialSkillCode ?? null }}
        options={options}
        aiEnabled={aiConfigured()}
        areaCode={q.areaCode}
      />
    </div>
  );
}
