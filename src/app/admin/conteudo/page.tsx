import Link from "next/link";
import { contentCounts, contentQueue, type ContentKind } from "@/modules/admin/service";
import { getCurriculum } from "@/modules/curriculum/service";
import { Badge, Card, CardHeader, InfoDetails, PageHeader } from "@/components/ui";
import { ContentReview } from "./content-review";
import { ImportEnem } from "./import-enem";
import { AcervoPanel } from "./acervo-panel";
import { provisionalStatus } from "@/modules/questions/provisional";

const KINDS: Array<[ContentKind, string]> = [["questao", "Questões oficiais"], ["aula", "Aulas e materiais"], ["atividade", "Atividades conceituais"], ["tema", "Temas de redação"], ["exercicio", "Exercícios de redação"], ["repertorio", "Repertórios"], ["baralho", "Baralhos"]];

/** Fluxo de conteúdo (12.5): criar/importar → validar integridade, qualidade, classificação e direitos → publicar */
export default async function AdminConteudo({ searchParams }: { searchParams: Promise<{ tipo?: string; status?: string }> }) {
  const sp = await searchParams;
  const kind = (KINDS.find(([k]) => k === sp.tipo)?.[0] ?? "questao") as ContentKind;
  const status = sp.status ?? "em_validacao";
  const [counts, queue, tree] = await Promise.all([contentCounts(), contentQueue(kind, status), getCurriculum()]);
  return (
    <div>
      <PageHeader title="Conteúdos" subtitle={`Currículo ${tree.version} · ${tree.eligibleSkillIds.length} habilidades elegíveis. Nada é publicado sem validação e situação autoral verificada (A.3 regra 8).`} />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {KINDS.map(([k, l]) => (
          <Link key={k} href={`/admin/conteudo?tipo=${k}&status=${status}`}>
            <Card className={`p-4 hover:border-primary-2 ${k === kind ? "ring-2 ring-primary-2" : ""}`}>
              <p className="text-sm font-semibold text-ink">{l}</p>
              <p className="mt-1 text-xs text-muted">{Object.entries(counts[k] ?? {}).map(([s, n]) => `${s}: ${n}`).join(" · ") || "vazio"}</p>
            </Card>
          </Link>
        ))}
      </div>
      <Card className="mb-6 ring-2 ring-primary-2/40">
        <CardHeader title="Acervo completo do ENEM (2009–2023)" subtitle="Acervo provisório decidido pelos sócios: importa da API enem.dev, classifica automaticamente no currículo (confiança registrada), publica o que tem gabarito e texto íntegro com selo de 'transcrição não revisada' e monta as provas oficiais. Itens com imagem quebrada ou sem gabarito ficam na fila. Reversível." />
        <AcervoPanel status={await provisionalStatus()} />
      </Card>
      <Card className="mb-6">
        <CardHeader title="Importar questões do ENEM via API" subtitle="Fonte: API pública enem.dev (transcrição comunitária das provas do Inep, 2009–2023). Não é fonte oficial: as questões entram como rascunho/em validação, com direitos pendentes. Para publicar, confira com a prova oficial, classifique, escreva a resolução e verifique direitos." />
        <ImportEnem />
      </Card>
      <div className="mb-4 flex gap-2">
        {["rascunho", "em_validacao", "publicado", "desativado"].map((s) => <Link key={s} href={`/admin/conteudo?tipo=${kind}&status=${s}`} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${status === s ? "bg-primary text-white" : "bg-surface text-muted ring-1 ring-line"}`}>{s}</Link>)}
      </div>
      <Card>
        <CardHeader title={`Fila: ${KINDS.find(([k]) => k === kind)![1]} · ${status}`} subtitle="Itens importados pelo pipeline (scripts/import-enem) ou produzidos em lote (scripts/content-generation)." />
        {queue.length ? (
          <ul className="divide-y divide-line">
            {queue.map((row) => {
              const r = row as Record<string, unknown>;
              const title = String(r.title ?? r.stem ?? r.prompt ?? r.id).slice(0, 140);
              return (
                <li key={String(r.id)} className="flex flex-wrap items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    {kind === "questao" ? <Link href={`/admin/conteudo/questao/${String(r.id)}?status=${status}`} className="text-sm font-medium text-link hover:underline">{r.year ? `ENEM ${String(r.year)} · Q${String(r.coPosicao ?? "?")} · ` : ""}{title}</Link> : <p className="text-sm text-ink">{title}</p>}
                    <div className="mt-1 flex flex-wrap gap-2"><Badge tone="outline">direitos: {String(r.rightsStatus)}</Badge><Badge tone="outline">v{String(r.version)}</Badge>{Boolean(r.isSyntheticSample) && <Badge tone="accent">amostra sintética</Badge>}</div>
                  </div>
                  <ContentReview kind={kind} id={String(r.id)} status={status} />
                </li>
              );
            })}
          </ul>
        ) : <p className="text-sm text-muted">Nenhum item nesta fila.</p>}
      </Card>
      <InfoDetails summary="Importação e produção em lote" className="mt-6">
        Questões oficiais: <code>python scripts/import-enem/pipeline.py</code> (provas, gabaritos e microdados do Inep; checksums, deduplicação de cadernos, NU_PARAM_B, relatório de falhas). Materiais e cartões: <code>scripts/content-generation</code> gera rascunhos que entram nesta fila — a criação administrativa em lote não se confunde com geração dinâmica durante o uso (5.11).
      </InfoDetails>
    </div>
  );
}
