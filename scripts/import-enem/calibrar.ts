/**
 * Calibração da dificuldade pelos microdados do Inep — ETAPA DE ANÁLISE (somente leitura).
 * Não altera nenhuma questão: lê o banco em 2 consultas, cruza com data/inep_staging/itens/<ano>.json
 * (gerados por inep_itens.py) e grava o relatório em data/inep_staging/calibracao/.
 *
 * Uso:
 *   python scripts/import-enem/inep_itens.py baixar --anos 2009-2023
 *   python scripts/import-enem/inep_itens.py normalizar --anos 2009-2023
 *   npm run calibrar:analise
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { bandFixed, cutsByArea, matchQuestions, quantile, type AcervoQuestion, type Band, type InepItem, type MatchResult } from "@/modules/questions/inep-match";
import { meetsResolutionMinimum } from "@/modules/mastery/calc";
import { MIN_EVIDENCE, type Relevance } from "@/config/pedagogy";
import { LEGACY_PARAM_B_THRESHOLDS as PARAM_B_THRESHOLDS } from "@/modules/questions/rules";

const ROOT = process.cwd();
const STAGING = path.join(ROOT, "data/inep_staging");
const OUT = path.join(STAGING, "calibracao");
const AREAS = ["LC", "CH", "CN", "MT"] as const;
const pct = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(1)}%` : "—");
const f2 = (n: number) => (Number.isFinite(n) ? n.toFixed(2) : "—");

async function main() {
  const t0 = Date.now();
  /* 1. itens oficiais */
  const itemsByYear = new Map<number, InepItem[]>();
  for (let y = 2009; y <= 2023; y++) {
    const f = path.join(STAGING, "itens", `${y}.json`);
    if (!existsSync(f)) continue;
    itemsByYear.set(y, (JSON.parse(readFileSync(f, "utf-8")) as { itens: InepItem[] }).itens);
  }
  console.log(`→ microdados: ${itemsByYear.size} anos, ${[...itemsByYear.values()].reduce((s, l) => s + l.length, 0).toLocaleString("pt-BR")} linhas de itens`);

  /* 2. acervo (uma consulta) */
  const db = await getDb();
  const rows = await db
    .select({ id: schema.questions.id, year: schema.questions.year, position: schema.questions.coPosicao, language: schema.questions.language, answerKey: schema.questions.answerKey, areaCode: schema.questions.areaCode, status: schema.questions.status, difficulty: schema.questions.difficulty, difficultySource: schema.questions.difficultySource, annulled: schema.questions.annulled, edition: schema.questions.editionType })
    .from(schema.questions)
    .where(eq(schema.questions.isSyntheticSample, false));
  const byStatus = rows.reduce<Record<string, number>>((s, r) => ((s[r.status] = (s[r.status] ?? 0) + 1), s), {});
  const byDiff = rows.reduce<Record<string, number>>((s, r) => ((s[`${r.difficulty}/${r.difficultySource}`] = (s[`${r.difficulty}/${r.difficultySource}`] ?? 0) + 1), s), {});
  console.log(`→ acervo: ${rows.length.toLocaleString("pt-BR")} questões reais ${JSON.stringify(byStatus)} · dificuldade atual ${JSON.stringify(byDiff)}`);

  /* 3. classificação principal + relevância (uma consulta) */
  const cls = await db
    .select({ questionId: schema.questionClassifications.questionId, skillId: schema.questionClassifications.skillId, relevance: schema.subtopics.relevance, name: schema.subtopics.name })
    .from(schema.questionClassifications)
    .innerJoin(schema.skills, eq(schema.skills.id, schema.questionClassifications.skillId))
    .innerJoin(schema.subtopics, eq(schema.subtopics.id, schema.skills.subtopicId))
    .where(and(eq(schema.questionClassifications.role, "principal")));
  const skillOf = new Map(cls.map((c) => [c.questionId, c]));

  /* 4. cruzamento, ano a ano (progresso) */
  const acervo: AcervoQuestion[] = rows.map((r) => ({ id: r.id, year: r.year, position: r.position, language: r.language, answerKey: r.answerKey, areaCode: r.areaCode }));
  const results: MatchResult[] = [];
  const booklets = [];
  const years = [...new Set(acervo.map((q) => q.year))].sort();
  for (const [i, y] of years.entries()) {
    const m = matchQuestions(acervo.filter((q) => q.year === y), itemsByYear);
    results.push(...m.results);
    booklets.push(...m.booklets);
    const c = m.results.filter((r) => r.status === "confirmada").length;
    const a = m.results.filter((r) => r.status === "ambigua").length;
    const cad = m.booklets.map((b) => `${b.area}:${b.aceito ? b.melhores.map((x) => `${x.coProva}${x.cor ? `/${x.cor}` : ""}${x.areaInep !== b.area ? `[Inep ${x.areaInep}]` : ""}`).join("|") + ` ${(b.melhores[0].concordancia * 100).toFixed(0)}%` : "—"}`).join(" ");
    const dv = m.results.filter((r) => r.divergencias.length).length;
    console.log(`  [${i + 1}/${years.length}] ${y}: ${m.results.length} questões · confirmadas ${c} · ambíguas ${a} · não encontradas ${m.results.length - c - a}${dv ? ` · área divergente ${dv}` : ""} · cadernos ${cad}`);
  }
  const statusOf = new Map(rows.map((r) => [r.id, r]));
  const totals = { confirmada: 0, ambigua: 0, nao_encontrada: 0 } as Record<string, number>;
  for (const r of results) totals[r.status] += 1;
  const motivos = results.filter((r) => r.status !== "confirmada").flatMap((r) => r.motivos.map((m) => m.replace(/\(.*\)/, "(…)").replace(/: .*/, "")));
  const motivosCount = motivos.reduce<Record<string, number>>((s, m) => ((s[m] = (s[m] ?? 0) + 1), s), {});

  /* 5. parâmetros e propostas de faixas (apenas confirmadas com NU_PARAM_B) */
  // a escala de b é própria de cada área do Inep: usa a área oficial do item, não a cadastrada
  const withB = results.filter((r) => r.status === "confirmada" && r.paramB !== null).map((r) => ({ ...r, area: r.areaInep ?? statusOf.get(r.questionId)!.areaCode, b: r.paramB! }));
  const divergentes = results.filter((r) => r.divergencias.length);
  const stats = AREAS.map((area) => {
    const s = withB.filter((x) => x.area === area).map((x) => x.b).sort((a, b) => a - b);
    const as = withB.filter((x) => x.area === area && x.paramA !== null).map((x) => x.paramA!);
    return { area, n: s.length, min: s[0], p10: quantile(s, 0.1), p25: quantile(s, 0.25), p33: quantile(s, 1 / 3), mediana: quantile(s, 0.5), p67: quantile(s, 2 / 3), p75: quantile(s, 0.75), p90: quantile(s, 0.9), max: s[s.length - 1], aBaixo: as.filter((a) => a < 0.6).length };
  });
  const tercis = cutsByArea(withB, 1 / 3, 2 / 3);
  const q3070 = cutsByArea(withB, 0.3, 0.7);
  // D: b só é usado quando o item discrimina (a ≥ 0,6); abaixo disso a estimativa de b é instável
  const A_MIN = 0.6;
  const informativos = withB.filter((x) => x.paramA !== null && x.paramA >= A_MIN);
  const tercisInf = cutsByArea(informativos, 1 / 3, 2 / 3);
  const escala = (b: number) => Math.round(500 + 100 * b); // só para leitura interna dos cortes; nunca exibido ao estudante
  type Out = Band | "provisoria";
  const criteria: Array<{ id: string; nome: string; band: (x: { area: string; b: number; paramA: number | null }) => Out; cortes: string }> = [
    { id: "A", nome: "Cortes fixos atuais em b (1,0 / 2,0)", band: (x) => bandFixed(x.b, PARAM_B_THRESHOLDS), cortes: "todas as áreas: fácil < 1,0 ≤ média < 2,0 ≤ difícil (≈ 600 e 700 na escala do Inep)" },
    { id: "B", nome: "Tercis de b por área", band: (x) => bandFixed(x.b, tercis[x.area]), cortes: AREAS.map((a) => `${a}: ${f2(tercis[a]?.media)} / ${f2(tercis[a]?.dificil)}`).join(" · ") },
    { id: "C", nome: "Quantis 30/70 de b por área", band: (x) => bandFixed(x.b, q3070[x.area]), cortes: AREAS.map((a) => `${a}: ${f2(q3070[a]?.media)} / ${f2(q3070[a]?.dificil)}`).join(" · ") },
    { id: "D", nome: `Tercis de b por área entre itens com a ≥ ${A_MIN}; a < ${A_MIN} fica média provisória`, band: (x) => (x.paramA === null || x.paramA < A_MIN ? "provisoria" : bandFixed(x.b, tercisInf[x.area])), cortes: AREAS.map((a) => `${a}: ${f2(tercisInf[a]?.media)} / ${f2(tercisInf[a]?.dificil)} (≈ ${escala(tercisInf[a]?.media)} / ${escala(tercisInf[a]?.dificil)})`).join(" · ") },
  ];
  const evaluated = criteria.map((c) => {
    const dist = { facil: 0, media: 0, dificil: 0, provisoria: 0 } as Record<Out, number>;
    const byArea: Record<string, Record<Out, number>> = {};
    for (const x of withB) {
      const b = c.band(x);
      dist[b] += 1;
      (byArea[x.area] ??= { facil: 0, media: 0, dificil: 0, provisoria: 0 })[b] += 1;
    }
    // viabilidade por habilidade: o banco publicado permite cumprir os mínimos de resolução (8.2)?
    const perSkill = new Map<string, { relevance: Relevance; d: Record<Band, number> }>();
    for (const x of withB) {
      if (statusOf.get(x.questionId)!.status !== "publicado") continue;
      const sk = skillOf.get(x.questionId);
      if (!sk) continue;
      const e = perSkill.get(sk.skillId) ?? { relevance: (sk.relevance as Relevance) ?? "media", d: { facil: 0, media: 0, dificil: 0 } };
      const band = c.band(x);
      e.d[band === "provisoria" ? "media" : band] += 1; // provisória continua "média" no motor
      perSkill.set(sk.skillId, e);
    }
    const skills = [...perSkill.values()];
    return {
      ...c, band: undefined, dist, byArea,
      habilidadesComQuestoes: skills.length,
      viavelProvisorio: skills.filter((s) => meetsResolutionMinimum(s.d, s.relevance, 0.6)).length,
      viavelConsolidado: skills.filter((s) => meetsResolutionMinimum(s.d, s.relevance)).length,
      semDificil: skills.filter((s) => s.d.dificil === 0).length,
    };
  });
  const atual = { habilidades: new Set(rows.filter((r) => r.status === "publicado").map((r) => skillOf.get(r.id)?.skillId).filter(Boolean)).size };

  /* 6. relatório */
  mkdirSync(OUT, { recursive: true });
  const detalhe = results.map((r) => ({ ...r, ano: statusOf.get(r.questionId)!.year, posicao: statusOf.get(r.questionId)!.position, idioma: statusOf.get(r.questionId)!.language, area: statusOf.get(r.questionId)!.areaCode, status_publicacao: statusOf.get(r.questionId)!.status }));
  writeFileSync(path.join(OUT, "correspondencias.json"), JSON.stringify(detalhe, null, 1));
  writeFileSync(path.join(OUT, "cadernos.json"), JSON.stringify(booklets, null, 1));
  const L: string[] = [];
  L.push(`# Calibração de dificuldade — análise (sem alterações no banco)`, ``, `Gerado em ${new Date().toISOString()} · fonte: microdados ENEM ${Math.min(...itemsByYear.keys())}–${Math.max(...itemsByYear.keys())} (ITENS_PROVA, Inep).`, ``);
  L.push(`## Correspondências`, ``, `| Situação | Questões | % |`, `|---|---:|---:|`);
  for (const k of ["confirmada", "ambigua", "nao_encontrada"]) L.push(`| ${k} | ${totals[k]} | ${pct(totals[k], results.length)} |`);
  L.push(``, `Divergências de cadastro reveladas (identidade confirmada, cadastro a corrigir): ${divergentes.length}`, ...Object.entries(divergentes.reduce<Record<string, number>>((s, r) => { const k = `${statusOf.get(r.questionId)!.year} · ${r.divergencias.join("; ")}`; s[k] = (s[k] ?? 0) + 1; return s; }, {})).map(([k, n]) => `- ${k}: ${n}`));
  L.push(``, `Motivos (ambíguas e não encontradas):`, ``, ...Object.entries(motivosCount).sort((a, b) => b[1] - a[1]).map(([m, n]) => `- ${m}: ${n}`), ``);
  L.push(`### Por ano`, ``, `| Ano | Questões | Confirmadas | Ambíguas | Não encontradas | Cadernos de origem (concordância) |`, `|---|---:|---:|---:|---:|---|`);
  for (const y of years) {
    const rs = detalhe.filter((d) => d.ano === y);
    const cad = booklets.filter((b) => b.year === y).map((b) => `${b.area} ${b.aceito ? `${b.melhores.map((x) => x.coProva).join("/")} ${(b.melhores[0].concordancia * 100).toFixed(0)}%` : "—"}`).join("; ");
    L.push(`| ${y} | ${rs.length} | ${rs.filter((r) => r.status === "confirmada").length} | ${rs.filter((r) => r.status === "ambigua").length} | ${rs.filter((r) => r.status === "nao_encontrada").length} | ${cad} |`);
  }
  L.push(``, `## Parâmetros das confirmadas`, ``, `${withB.length} confirmadas com NU_PARAM_B · com habilidade oficial: ${results.filter((r) => r.status === "confirmada" && r.habilidadeOficial).length}.`, ``);
  L.push(`| Área | n | mín | p10 | p25 | p33 | mediana | p67 | p75 | p90 | máx | a < 0,6 |`, `|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|`);
  for (const s of stats) L.push(`| ${s.area} | ${s.n} | ${f2(s.min)} | ${f2(s.p10)} | ${f2(s.p25)} | ${f2(s.p33)} | ${f2(s.mediana)} | ${f2(s.p67)} | ${f2(s.p75)} | ${f2(s.p90)} | ${f2(s.max)} | ${s.aBaixo} |`);
  L.push(``, `## Propostas de faixas (distribuição resultante)`, ``);
  for (const c of evaluated) {
    L.push(`### ${c.id}. ${c.nome}`, ``, `Cortes (média / difícil): ${c.cortes}`, ``, `| | fácil | média | difícil | média provisória |`, `|---|---:|---:|---:|---:|`);
    L.push(`| Total | ${c.dist.facil} (${pct(c.dist.facil, withB.length)}) | ${c.dist.media} (${pct(c.dist.media, withB.length)}) | ${c.dist.dificil} (${pct(c.dist.dificil, withB.length)}) | ${c.dist.provisoria} |`);
    for (const a of AREAS) { const d = c.byArea[a]; if (d) { const n = d.facil + d.media + d.dificil + d.provisoria; L.push(`| ${a} | ${d.facil} (${pct(d.facil, n)}) | ${d.media} (${pct(d.media, n)}) | ${d.dificil} (${pct(d.dificil, n)}) | ${d.provisoria} |`); } }
    L.push(``, `Habilidades com questões publicadas confirmadas: ${c.habilidadesComQuestoes} · banco permite mínimo provisório: ${c.viavelProvisorio} · mínimo completo: ${c.viavelConsolidado} · sem nenhuma difícil: ${c.semDificil}.`, ``);
  }
  L.push(`Situação atual (todas "média"): nenhuma das ${atual.habilidades} habilidades com questões publicadas permite o mínimo provisório.`, ``);

  /* listas para curadoria (nada é corrigido automaticamente) */
  const row = (r: (typeof detalhe)[number]) => `| ${r.ano} | ${r.posicao} | ${r.idioma ?? "—"} | ${r.area} | ${r.status_publicacao} | ${r.motivos.join("; ")} |`;
  const hdr = [`| Ano | Posição | Idioma | Área | Situação no NEXO | Motivo |`, `|---|---:|---|---|---|---|`];
  const gab = detalhe.filter((r) => r.status === "ambigua" && !r.abandonado);
  const anul = detalhe.filter((r) => r.abandonado);
  const nf = detalhe.filter((r) => r.status === "nao_encontrada");
  L.push(`## Para curadoria`, ``, `### Gabarito divergente do oficial (${gab.length})`, ``, ...hdr, ...gab.map(row), ``);
  L.push(`### Itens descartados pelo Inep na TRI (${anul.length}) — sem parâmetros`, ``, ...Object.entries(anul.reduce<Record<string, number>>((s, r) => { const m = r.motivos[0]?.replace("item anulado pelo Inep: ", "") ?? "—"; s[m] = (s[m] ?? 0) + 1; return s; }, {})).map(([m, n]) => `- ${m}: ${n}`), ``, ...hdr, ...anul.map(row), ``);
  L.push(`### Não encontradas (${nf.length})`, ``, ...hdr, ...nf.map(row), ``);
  writeFileSync(path.join(OUT, "relatorio.md"), L.join("\n"));
  mkdirSync(path.join(ROOT, "docs/relatorios"), { recursive: true });
  writeFileSync(path.join(ROOT, "docs/relatorios/CALIBRACAO_DIFICULDADE_ANALISE.md"), L.join("\n"));

  console.log(`\n→ correspondências: ${JSON.stringify(totals)} · motivos ${JSON.stringify(motivosCount)}`);
  console.log(`→ parâmetros: ${withB.length} confirmadas com NU_PARAM_B`);
  for (const s of stats) console.log(`  ${s.area}: n=${s.n} b[min ${f2(s.min)} · p25 ${f2(s.p25)} · mediana ${f2(s.mediana)} · p75 ${f2(s.p75)} · máx ${f2(s.max)}] · a<0,6: ${s.aBaixo}`);
  for (const c of evaluated) console.log(`  ${c.id} ${c.nome}: ${JSON.stringify(c.dist)} · por área ${JSON.stringify(c.byArea)} · habilidades ${c.habilidadesComQuestoes} → provisório viável ${c.viavelProvisorio}, completo ${c.viavelConsolidado}, sem difícil ${c.semDificil}`);
  console.log(`✓ relatório em data/inep_staging/calibracao/relatorio.md (${((Date.now() - t0) / 1000).toFixed(1)} s) — nenhuma alteração no banco`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
