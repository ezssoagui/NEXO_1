/**
 * Cruzamento das questões do acervo com os itens oficiais dos microdados do Inep (ITENS_PROVA) — 3.7, 3.8.
 * Puro e determinístico; não acessa banco.
 *
 * O acervo veio de uma transcrição (enem.dev) de UM caderno por aplicação, sem CO_ITEM nem CO_PROVA.
 * Os microdados trazem todos os cadernos (cores, PPL, reaplicação, adaptados, digital), cada um com
 * sua própria ordem de itens. Por isso o caderno de origem é identificado pelos DADOS: para cada
 * ano/área, compara-se a sequência de gabaritos do acervo com a de cada CO_PROVA. Ao acaso, a
 * concordância esperada é ~20% (5 alternativas); o caderno transcrito concorda em quase tudo.
 */

export type InepItem = {
  co_item: number;
  co_prova: number;
  co_posicao: number;
  area: string;
  gabarito: string | null;
  habilidade: number | null;
  abandonado: boolean;
  motivo_abandono?: string | null;
  param_a: number | null;
  param_b: number | null;
  param_c: number | null;
  cor: string | null;
  lingua: string | null;
};

export type AcervoQuestion = {
  id: string;
  year: number;
  position: number | null;
  language: string | null;
  answerKey: string;
  areaCode: string;
};

export type MatchStatus = "confirmada" | "ambigua" | "nao_encontrada";

export type MatchResult = {
  questionId: string;
  status: MatchStatus;
  motivos: string[];
  /** correções de cadastro reveladas pelo cruzamento (ex.: área), sem afetar a identidade do item */
  divergencias: string[];
  coItem: number | null;
  cadernos: number[];
  posicaoInep: number | null;
  gabaritoInep: string | null;
  areaInep: string | null;
  paramA: number | null;
  paramB: number | null;
  paramC: number | null;
  habilidadeOficial: string | null;
  abandonado: boolean;
  motivoAbandono: string | null;
};

export type BookletScore = { coProva: number; areaInep: string; cor: string | null; comparadas: number; concordantes: number; concordancia: number };

export type AreaBooklets = { year: number; area: string; questoes: number; melhores: BookletScore[]; ranking: BookletScore[]; aceito: boolean };

/** caderno aceito como origem: concordância de gabarito ≥ 80% sobre ≥ 60% das questões da área */
export const BOOKLET_MIN_AGREEMENT = 0.8;
export const BOOKLET_MIN_COVERAGE = 0.6;

/**
 * Posição relativa dentro da área (1–45), independente da numeração do arquivo — que muda entre anos
 * (2016: LC numerada 1–45 nos microdados, aplicada como 91–135; 2017: inglês 1–5, espanhol 6–10,
 * comuns 11–50). LEM vem sempre primeiro em LC: itens de idioma ocupam as posições relativas 1..k
 * de cada idioma, e os comuns seguem a partir de k+1.
 */
type Unit = { coProva: number; area: string; cor: string | null; slots: Map<string, InepItem> };
const slotKey = (slot: number, lang: string | null) => `${slot}:${lang ?? "-"}`;

function buildUnits(items: InepItem[]): Unit[] {
  const groups = new Map<string, InepItem[]>();
  for (const it of items) {
    const k = `${it.co_prova}:${it.area}`;
    groups.set(k, [...(groups.get(k) ?? []), it]);
  }
  const units: Unit[] = [];
  for (const list of groups.values()) {
    const slots = new Map<string, InepItem>();
    const langs = [...new Set(list.map((i) => i.lingua).filter(Boolean))] as string[];
    let k = 0;
    for (const l of langs) {
      const li = list.filter((i) => i.lingua === l).sort((a, b) => a.co_posicao - b.co_posicao);
      li.forEach((it, i) => slots.set(slotKey(i + 1, l), it));
      k = Math.max(k, li.length);
    }
    const common = list.filter((i) => !i.lingua).sort((a, b) => a.co_posicao - b.co_posicao);
    const min = common.length ? common[0].co_posicao : 0;
    for (const it of common) slots.set(slotKey(it.co_posicao - min + 1 + k, null), it);
    units.push({ coProva: list[0].co_prova, area: list[0].area, cor: list[0].cor, slots });
  }
  return units;
}

/** posição relativa da questão do acervo (numeração real da prova, blocos de 45) */
const acervoSlot = (q: AcervoQuestion) => ((q.position! - 1) % 45) + 1;

function itemFor(u: Unit, q: AcervoQuestion): InepItem | null {
  const s = acervoSlot(q);
  if (q.language) return u.slots.get(slotKey(s, q.language)) ?? u.slots.get(slotKey(s, null)) ?? null;
  return u.slots.get(slotKey(s, null)) ?? null;
}

/**
 * Identifica, para um bloco do acervo (ano + área cadastrada), o(s) caderno(s) cuja sequência de
 * gabaritos corresponde. Testa TODAS as áreas do Inep, para revelar área cadastrada errada.
 */
export function scoreBooklets(year: number, area: string, questions: AcervoQuestion[], items: InepItem[]): AreaBooklets {
  const qs = questions.filter((q) => q.year === year && q.areaCode === area && q.position !== null);
  const units = buildUnits(items);
  const ranking: BookletScore[] = [];
  for (const u of units) {
    let comparadas = 0;
    let concordantes = 0;
    for (const q of qs) {
      const it = itemFor(u, q);
      if (!it || !it.gabarito || !/^[A-E]$/.test(q.answerKey)) continue;
      comparadas += 1;
      if (it.gabarito === q.answerKey) concordantes += 1;
    }
    ranking.push({ coProva: u.coProva, areaInep: u.area, cor: u.cor, comparadas, concordantes, concordancia: comparadas ? concordantes / comparadas : 0 });
  }
  ranking.sort((a, b) => b.concordantes - a.concordantes || b.concordancia - a.concordancia || a.coProva - b.coProva);
  const top = ranking[0];
  const melhores = top ? ranking.filter((r) => r.concordantes === top.concordantes && r.comparadas === top.comparadas) : [];
  const aceito = Boolean(top && top.concordancia >= BOOKLET_MIN_AGREEMENT && top.comparadas >= Math.ceil(qs.length * BOOKLET_MIN_COVERAGE));
  return { year, area, questoes: qs.length, melhores, ranking: ranking.slice(0, 5), aceito };
}

/** cruza cada questão com o item do(s) caderno(s) de origem e classifica a correspondência */
export function matchQuestions(questions: AcervoQuestion[], itemsByYear: Map<number, InepItem[]>): { results: MatchResult[]; booklets: AreaBooklets[] } {
  const results: MatchResult[] = [];
  const bookletsOut: AreaBooklets[] = [];
  const years = [...new Set(questions.map((q) => q.year))].sort();
  for (const year of years) {
    const items = itemsByYear.get(year) ?? [];
    const units = new Map(buildUnits(items).map((u) => [`${u.coProva}:${u.area}`, u]));
    for (const area of ["LC", "CH", "CN", "MT"]) {
      const qs = questions.filter((q) => q.year === year && q.areaCode === area);
      if (!qs.length) continue;
      const ab = scoreBooklets(year, area, qs, items);
      bookletsOut.push(ab);
      for (const q of qs) {
        const empty: MatchResult = { questionId: q.id, status: "nao_encontrada", motivos: [], divergencias: [], coItem: null, cadernos: [], posicaoInep: null, gabaritoInep: null, areaInep: null, paramA: null, paramB: null, paramC: null, habilidadeOficial: null, abandonado: false, motivoAbandono: null };
        if (!items.length) { results.push({ ...empty, motivos: ["ano sem microdados de itens"] }); continue; }
        if (!ab.aceito) { results.push({ ...empty, motivos: [`nenhum caderno com concordância ≥ ${BOOKLET_MIN_AGREEMENT * 100}% na área`] }); continue; }
        if (q.position === null) { results.push({ ...empty, motivos: ["questão sem posição"] }); continue; }
        const found = ab.melhores.map((m) => ({ coProva: m.coProva, it: itemFor(units.get(`${m.coProva}:${m.areaInep}`)!, q) })).filter((x): x is { coProva: number; it: InepItem } => x.it !== null);
        if (!found.length) { results.push({ ...empty, motivos: ["posição/idioma ausente no caderno de origem"] }); continue; }
        const distinct = [...new Set(found.map((f) => f.it.co_item))];
        const it = found[0].it;
        const base: MatchResult = {
          ...empty,
          coItem: distinct.length === 1 ? it.co_item : null,
          cadernos: found.map((f) => f.coProva),
          posicaoInep: it.co_posicao,
          gabaritoInep: it.gabarito,
          areaInep: it.area,
          paramA: distinct.length === 1 ? it.param_a : null,
          paramB: distinct.length === 1 ? it.param_b : null,
          paramC: distinct.length === 1 ? it.param_c : null,
          habilidadeOficial: distinct.length === 1 && it.habilidade ? `${it.area}-H${it.habilidade}` : null,
          abandonado: it.abandonado,
          motivoAbandono: it.abandonado ? (it.motivo_abandono ?? null) : null,
        };
        const motivos: string[] = [];
        if (distinct.length > 1) motivos.push(`cadernos empatados com itens diferentes (${distinct.join(", ")})`);
        if (it.abandonado) motivos.push(`item anulado pelo Inep${it.motivo_abandono ? `: ${it.motivo_abandono}` : ""}`);
        else if (it.gabarito !== q.answerKey) motivos.push(`gabarito divergente (acervo ${q.answerKey || "—"}, Inep ${it.gabarito ?? "—"})`);
        const status: MatchStatus = motivos.length === 0 ? "confirmada" : "ambigua";
        // identidade confirmada pela sequência de gabaritos; cadastro do acervo a corrigir (não altera o status)
        const divergencias = it.area !== q.areaCode ? [`área cadastrada ${q.areaCode}, Inep ${it.area}`] : [];
        if (status === "confirmada" && it.param_b === null) motivos.push("item sem NU_PARAM_B nos microdados");
        results.push({ ...base, status, motivos, divergencias });
      }
    }
  }
  return { results, booklets: bookletsOut };
}

/* ------------------------- propostas de faixas de dificuldade ------------------------- */

export type Band = "facil" | "media" | "dificil";

/** quantil por interpolação linear (q em 0..1) */
export function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return NaN;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function bandFixed(b: number, limits: { media: number; dificil: number }): Band {
  return b >= limits.dificil ? "dificil" : b >= limits.media ? "media" : "facil";
}

/** cortes por área a partir dos quantis da própria área (escalas TRI das áreas são independentes) */
export function cutsByArea(items: Array<{ area: string; b: number }>, qLow: number, qHigh: number): Record<string, { media: number; dificil: number }> {
  const out: Record<string, { media: number; dificil: number }> = {};
  for (const area of [...new Set(items.map((i) => i.area))]) {
    const s = items.filter((i) => i.area === area).map((i) => i.b).sort((a, b) => a - b);
    out[area] = { media: quantile(s, qLow), dificil: quantile(s, qHigh) };
  }
  return out;
}
