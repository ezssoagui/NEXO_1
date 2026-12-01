import Link from "next/link";
import { and, eq, inArray } from "drizzle-orm";
import { BookOpen, ChevronRight, FileText } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { getDb, schema } from "@/lib/db";
import { getCurriculum } from "@/modules/curriculum/service";
import { errorNotebook } from "@/modules/questions/service";
import { examDateFor } from "@/modules/adaptive-engine/service";
import { Badge, Card, CardHeader, EmptyState, InfoDetails, PageHeader } from "@/components/ui";
import { StudyTabs } from "@/components/domain/study-tabs";

export const metadata = { title: "Meus materiais" };

/**
 * Meus materiais (2.11, 5.11): resumos personalizados montados a partir de blocos JÁ validados e
 * armazenados (aulas, fórmulas, erros recorrentes), sem gerar material novo por IA durante o uso.
 */
export default async function MateriaisPage({ searchParams }: { searchParams: Promise<{ area?: string }> }) {
  const user = await requirePageUser();
  const { area } = await searchParams;
  const db = await getDb();
  const tree = await getCurriculum();
  const mastery = await db.select().from(schema.skillMastery).where(eq(schema.skillMastery.userId, user.userId));
  const weak = mastery.filter((m) => m.state === "em_aprendizagem" || (m.d !== null && m.d < 70)).map((m) => tree.bySkill.get(m.skillId)).filter((n) => n && (!area || n.areaCode === area));
  const relevantNew = [...tree.bySkill.values()].filter((n) => n.relevance === "alta" && !mastery.some((m) => m.skillId === n.skillId) && (!area || n.areaCode === area)).slice(0, 6);
  const subIds = [...weak, ...relevantNew].map((n) => n!.id);
  const lessons = subIds.length ? await db.select().from(schema.lessons).where(and(inArray(schema.lessons.subtopicId, subIds), eq(schema.lessons.status, "publicado"), inArray(schema.lessons.kind, ["resumo", "microaula", "exemplo_resolvido", "visual"]))) : [];
  const errors = (await errorNotebook(user.userId, { status: "aberto" })).filter((e) => !area || e.node?.areaCode === area).slice(0, 8);
  const exam = await examDateFor(user.profile.enemTargetYear);
  const days = exam ? Math.ceil((exam.getTime() - Date.now()) / 86_400_000) : null;
  return (
    <div>
      <PageHeader breadcrumb={[{ label: "Estudar", href: "/estudar" }, { label: "Materiais" }]} title="Meus materiais" subtitle="Material de revisão montado com conteúdos validados do acervo, seus erros recorrentes e conteúdos relevantes ainda não estudados." />
      <StudyTabs active="materiais" />
      <div className="mb-6 flex flex-wrap gap-2">
        {[["", "Todas as áreas"], ["LC", "Linguagens"], ["CH", "Humanas"], ["CN", "Natureza"], ["MT", "Matemática"]].map(([k, l]) => (
          <Link key={k} href={k ? `/estudar/materiais?area=${k}` : "/estudar/materiais"} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${area === k || (!area && !k) ? "bg-primary text-white" : "bg-surface text-muted ring-1 ring-line"}`}>{l}</Link>
        ))}
      </div>
      {days !== null && days <= 90 && days >= 0 && (
        <InfoDetails summary={`Reta final: faltam ${days} dias`} className="mb-6">
          Na reta final, o NEXO aumenta gradualmente a prioridade de revisões, prática e simulados. {days > 7 ? "Antes do 1º dia, priorize Linguagens, Humanas e redação; entre os dias, Matemática e Natureza." : "Na véspera, se quiser, faça apenas uma revisão leve."} Nada disso é obrigatório.
        </InfoDetails>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Resumos para suas lacunas" icon={<BookOpen className="h-5 w-5" />} subtitle="Microaulas, resumos e exemplos de conteúdos em aprendizagem." />
          {lessons.length ? lessons.map((l) => {
            const n = [...tree.bySkill.values()].find((x) => x.id === l.subtopicId);
            return (
              <Link key={l.id} href={`/estudar/aula/${l.id}`} className="flex items-center justify-between rounded-xl px-2 py-2.5 hover:bg-surface-2">
                <span className="text-sm text-ink">{l.title}<span className="block text-[11px] text-muted">{n?.disciplineName} · {n?.name}</span></span>
                <ChevronRight className="h-4 w-4 text-subtle" />
              </Link>
            );
          }) : <p className="text-sm text-muted">Quando houver conteúdos em aprendizagem com material validado, eles aparecerão aqui.</p>}
        </Card>
        <Card>
          <CardHeader title="Erros recorrentes" icon={<FileText className="h-5 w-5" />} subtitle="Do seu caderno de erros, ainda não superados." action={<Link href="/questoes/caderno-de-erros" className="text-xs font-semibold text-link">Ver caderno</Link>} />
          {errors.length ? errors.map((e) => (
            <Link key={e.id} href={`/questoes/caderno-de-erros#${e.id}`} className="block rounded-xl px-2 py-2.5 hover:bg-surface-2">
              <p className="line-clamp-2 text-sm text-ink">{e.question?.stem}</p>
              <p className="mt-0.5 text-[11px] text-muted">{e.node?.name} · {e.attempts} tentativa{e.attempts > 1 ? "s" : ""}</p>
            </Link>
          )) : <p className="text-sm text-muted">Nenhum erro em aberto.</p>}
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Relevantes ainda não estudados" subtitle="Conteúdos de alta relevância sem evidências até agora." />
          {relevantNew.length ? (
            <div className="flex flex-wrap gap-2">{relevantNew.map((n) => <Link key={n!.slug} href={`/estudar/conteudo/${n!.slug}`}><Badge tone="soft" className="px-3 py-1.5 text-xs">{n!.name} · {n!.disciplineName}</Badge></Link>)}</div>
          ) : <EmptyState title="Tudo coberto por aqui" />}
        </Card>
      </div>
    </div>
  );
}
