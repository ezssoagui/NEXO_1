import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";
import { requirePageUser } from "@/modules/auth/guards";
import { getCurriculum } from "@/modules/curriculum/service";
import { questionCount, searchQuestions, type QuestionFilters } from "@/modules/questions/service";
import { quotaStatus } from "@/modules/quotas/service";
import { Badge, Card, PageHeader, inputClass } from "@/components/ui";
import { QuestionsTabs } from "@/components/domain/questions-tabs";
import { DifficultyBadge, EDITION_LABEL } from "@/components/domain/badges";
import { ListActions } from "./list-actions";

export const metadata = { title: "Banco de questões" };

const plain = (s: string) => s.replace(/[*_#>`|]/g, "").replace(/\s+/g, " ").trim();

const AREAS = [["", "Todas as áreas"], ["MT", "Matemática e suas Tecnologias"], ["CN", "Ciências da Natureza"], ["CH", "Ciências Humanas"], ["LC", "Linguagens e Códigos"]] as const;

/** Banco exclusivamente de questões oficiais do ENEM, com filtros opcionais e recolhíveis (5.2, 5.3) */
export default async function QuestoesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePageUser();
  const sp = await searchParams;
  const tree = await getCurriculum();
  const filters: QuestionFilters = {
    area: sp.area || undefined, discipline: sp.disciplina || undefined, topic: sp.topico || undefined,
    subtopics: sp.subtopico ? sp.subtopico.split(",") : undefined, difficulty: (sp.dificuldade as QuestionFilters["difficulty"]) || undefined,
    edition: sp.edicao || undefined, yearFrom: sp.de ? Number(sp.de) : undefined, yearTo: sp.ate ? Number(sp.ate) : undefined,
    myStatus: (sp.status as QuestionFilters["myStatus"]) || undefined, q: sp.q || undefined,
  };
  const page = Math.max(1, Number(sp.pagina ?? 1));
  const [result, total, quota] = await Promise.all([searchQuestions(user.userId, filters, page, 10), questionCount(), quotaStatus(user.userId, "questoes_oficiais")]);
  const disciplines = tree.areas.filter((a) => !filters.area || a.code === filters.area).flatMap((a) => a.disciplines);
  const topics = disciplines.find((d) => d.slug === filters.discipline)?.topics ?? [];
  const pages = Math.max(1, Math.ceil(result.total / 10));
  const qs = (o: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...o }).filter(([, v]) => v !== undefined && v !== "") as Array<[string, string]>);
    return `/questoes?${p.toString()}`;
  };
  const activeFilters = Object.entries({ disciplina: sp.disciplina, topico: sp.topico, subtopico: sp.subtopico, dificuldade: sp.dificuldade, edicao: sp.edicao, status: sp.status }).filter(([, v]) => v);
  const sample = (await searchQuestions(user.userId, {}, 1, 1)).items[0];

  return (
    <div>
      <PageHeader eyebrow="• Matriz de referência ENEM" title="Banco de Questões" subtitle="Pratique com questões oficiais do ENEM organizadas pelo currículo e por dificuldade." action={<ListActions filters={filters} />} />
      <QuestionsTabs active="banco" />
      {sample?.isSyntheticSample && <p className="mb-4 rounded-xl border border-dashed border-accent bg-warning-soft px-4 py-3 text-xs text-ink">Ambiente de desenvolvimento: o banco contém apenas a <strong>amostra sintética</strong> (não oficial). As questões oficiais do Inep entram pelo pipeline de importação, após verificação de direitos e validação.</p>}
      <Card className="mb-6 p-5">
        <form method="get" action="/questoes">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input name="q" defaultValue={sp.q} placeholder="Buscar por palavras-chave, ano ou trecho do enunciado..." className={`${inputClass} pl-9`} />
            </div>
            <span className="text-xs text-muted">• {total.toLocaleString("pt-BR")} questões disponíveis</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {AREAS.map(([k, l]) => <Link key={k} href={qs({ area: k || undefined, disciplina: undefined, topico: undefined, pagina: undefined })} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${filters.area === (k || undefined) ? "bg-primary text-white" : "bg-surface-2 text-ink hover:bg-soft"}`}>{l}</Link>)}
          </div>
          <details className="mt-4" open={activeFilters.length > 0}>
            <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-semibold text-link"><SlidersHorizontal className="h-3.5 w-3.5" /> Filtros {activeFilters.length ? `(${activeFilters.length})` : ""}</summary>
            {filters.area && <input type="hidden" name="area" value={filters.area} />}
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <label className="text-[11px] font-semibold uppercase text-muted">Disciplina
                <select name="disciplina" defaultValue={sp.disciplina ?? ""} className={`${inputClass} mt-1 normal-case`}><option value="">Todas</option>{disciplines.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}</select>
              </label>
              <label className="text-[11px] font-semibold uppercase text-muted">Tópico
                <select name="topico" defaultValue={sp.topico ?? ""} className={`${inputClass} mt-1 normal-case`}><option value="">{topics.length ? "Todos" : "Escolha a disciplina"}</option>{topics.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</select>
              </label>
              <label className="text-[11px] font-semibold uppercase text-muted">Dificuldade
                <select name="dificuldade" defaultValue={sp.dificuldade ?? ""} className={`${inputClass} mt-1 normal-case`}><option value="">Qualquer</option><option value="facil">Fácil</option><option value="media">Média</option><option value="dificil">Difícil</option></select>
              </label>
              <label className="text-[11px] font-semibold uppercase text-muted">Edição
                <select name="edicao" defaultValue={sp.edicao ?? ""} className={`${inputClass} mt-1 normal-case`}><option value="">Todas</option><option value="regular">Regular</option><option value="ppl">PPL</option><option value="reaplicacao">Reaplicação</option><option value="digital">Digital</option></select>
              </label>
              <label className="text-[11px] font-semibold uppercase text-muted">Meu status
                <select name="status" defaultValue={sp.status ?? ""} className={`${inputClass} mt-1 normal-case`}><option value="">Todas</option><option value="nao_respondidas">Não respondidas</option><option value="erradas">Erradas</option><option value="acertadas">Acertadas</option></select>
              </label>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <button type="submit" className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white">Aplicar filtros</button>
              <Link href="/questoes" className="text-xs text-muted hover:text-ink">Limpar filtros</Link>
            </div>
          </details>
        </form>
      </Card>
      {quota.limit !== null && <p className="mb-4 text-xs text-muted">Plano Gratuito: {quota.remaining} de {quota.limit} questões oficiais restantes hoje.</p>}
      <div className="space-y-5">
        {result.items.map((q) => (
          <Card key={q.id} className="p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="neutral">{q.isSyntheticSample ? "Amostra sintética" : `ENEM ${q.year} ${EDITION_LABEL[q.editionType] ?? q.editionType}`}</Badge>
                {q.classification.filter((c) => c.role === "principal").map((c) => <Badge key={c.subtopic} tone="soft">{c.discipline}</Badge>)}
                {q.classification.filter((c) => c.role === "principal").map((c) => <Badge key={`${c.subtopic}-t`} tone="outline">{c.subtopic}</Badge>)}
              </div>
              <div className="flex items-center gap-3"><DifficultyBadge difficulty={q.difficulty} source={q.difficultySource} /><span className="text-[11px] text-muted">{q.myStatus === "acertou" ? "• Acertada" : q.myStatus === "errou" ? "• Errada" : "Não respondida"}</span></div>
            </div>
            {q.supportText && <blockquote className="mb-3 line-clamp-3 rounded-xl bg-surface-2 px-4 py-3 text-sm italic text-ink">{q.supportText}</blockquote>}
            <p className="line-clamp-4 text-[15px] leading-relaxed text-ink">{plain(q.stem)}</p>{q.command && <p className="mt-2 line-clamp-2 text-sm font-semibold text-ink">{plain(q.command)}</p>}
            <ul className="mt-4 space-y-2">
              {q.alternatives.map((a) => <li key={a.letter} className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2.5 text-sm text-ink"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-surface text-xs font-bold">{a.letter}</span>{a.text || (a.imageUrl ? "(alternativa em imagem)" : "")}</li>)}
            </ul>
            <div className="mt-4 flex items-center justify-between">
              <Link href={`/questoes/${q.id}`} className="rounded-xl bg-primary-dark px-5 py-2 text-sm font-semibold text-white hover:bg-primary">Responder</Link>
              <span className="text-[11px] text-muted">Resolução comentada após a confirmação</span>
            </div>
          </Card>
        ))}
        {!result.items.length && <Card className="text-center text-sm text-muted">Nenhuma questão com esses filtros.</Card>}
      </div>
      {pages > 1 && (
        <nav className="mt-8 flex items-center justify-between text-xs text-muted" aria-label="Paginação">
          <span>Mostrando {(page - 1) * 10 + 1}–{Math.min(page * 10, result.total)} de {result.total}</span>
          <div className="flex gap-2">
            {page > 1 && <Link href={qs({ pagina: page - 1 })} className="rounded-xl bg-surface px-3 py-2 ring-1 ring-line">‹ Anterior</Link>}
            <span className="rounded-xl bg-primary px-3 py-2 font-semibold text-white">{page}</span>
            {page < pages && <Link href={qs({ pagina: page + 1 })} className="rounded-xl bg-surface px-3 py-2 ring-1 ring-line">Próxima ›</Link>}
          </div>
        </nav>
      )}
    </div>
  );
}
