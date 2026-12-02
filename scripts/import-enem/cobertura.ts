/**
 * Cobertura curricular do acervo após a calibração D′ (somente leitura).
 * Para cada habilidade elegível do currículo: questões publicadas por faixa, viabilidade dos estados
 * de domínio pelas regras vigentes (8.2, sem alterá-las), déficit mínimo de questões, relevância e
 * incidência oficial (CO_HABILIDADE dos microdados), e oferta de itens oficiais ainda fora do acervo.
 *
 * Uso: npm run cobertura   → docs/relatorios/COBERTURA_CURRICULAR.md + data/inep_staging/calibracao/cobertura.json
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { and, eq, isNotNull } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getCurriculum } from "@/modules/curriculum/service";
import { meetsResolutionMinimum } from "@/modules/mastery/calc";
import { ELIGIBILITY, type Difficulty } from "@/config/pedagogy";
import { resolutionDeficit as deficit } from "@/modules/questions/coverage";
import { difficultyFromParams } from "@/modules/questions/rules";
import type { InepItem } from "@/modules/questions/inep-match";

type Bands = Record<Difficulty, number>;
const ROOT = process.cwd();
const z = (): Bands => ({ facil: 0, media: 0, dificil: 0 });

async function main() {
  const db = await getDb();
  const tree = await getCurriculum();
  const eligible = tree.eligibleSkillIds.map((id) => tree.bySkill.get(id)!).filter(Boolean);

  /* acervo publicado por habilidade principal e faixa */
  const pub = await db
    .select({ skillId: schema.questionClassifications.skillId, difficulty: schema.questions.difficulty, source: schema.questions.difficultySource })
    .from(schema.questionClassifications)
    .innerJoin(schema.questions, eq(schema.questions.id, schema.questionClassifications.questionId))
    .where(and(eq(schema.questionClassifications.role, "principal"), eq(schema.questions.status, "publicado"), eq(schema.questions.annulled, false), eq(schema.questions.isSyntheticSample, false)));
  const bySkill = new Map<string, Bands>();
  for (const r of pub) { const b = bySkill.get(r.skillId) ?? z(); b[r.difficulty as Difficulty] += 1; bySkill.set(r.skillId, b); }
  const acts = await db.select({ skillId: schema.conceptualActivities.skillId }).from(schema.conceptualActivities).where(eq(schema.conceptualActivities.status, "publicado"));
  const actBy = new Map<string, number>();
  for (const a of acts) actBy.set(a.skillId, (actBy.get(a.skillId) ?? 0) + 1);

  /* incidência oficial: CO_HABILIDADE nos itens das provas REGULARES (cadernos de origem do acervo) e oferta fora do acervo */
  const inAcervo = new Set((await db.select({ c: schema.questions.coItem }).from(schema.questions).where(isNotNull(schema.questions.coItem))).map((r) => r.c));
  const regularProvas = new Set((await db.select({ p: schema.questions.coProva }).from(schema.questions).where(isNotNull(schema.questions.coProva))).map((r) => r.p));
  const incidence = new Map<string, number>(); // código H → itens regulares distintos
  const supply = new Map<string, Bands>(); // código H → itens oficiais fora do acervo, com parâmetros, por faixa
  for (let y = 2009; y <= 2023; y++) {
    const f = path.join(ROOT, "data/inep_staging/itens", `${y}.json`);
    if (!existsSync(f)) continue;
    const items = (JSON.parse(readFileSync(f, "utf-8")) as { itens: InepItem[] }).itens;
    const seenReg = new Set<number>();
    const seenExtra = new Set<number>();
    for (const it of items) {
      if (!it.habilidade) continue;
      const code = `${it.area}-H${it.habilidade}`;
      if (regularProvas.has(it.co_prova) && !seenReg.has(it.co_item)) { seenReg.add(it.co_item); incidence.set(code, (incidence.get(code) ?? 0) + 1); }
      if (!inAcervo.has(it.co_item) && !seenExtra.has(it.co_item) && !it.abandonado && it.param_b !== null) {
        seenExtra.add(it.co_item);
        const d = difficultyFromParams({ areaCode: it.area, a: it.param_a, b: it.param_b });
        const s = supply.get(code) ?? z();
        s[d.difficulty] += 1;
        supply.set(code, s);
      }
    }
  }
  const topicCodes = new Map<string, string[]>();
  for (const r of await db.select().from(schema.topicOfficialSkills)) topicCodes.set(r.topicId, [...(topicCodes.get(r.topicId) ?? []), r.officialCode]);

  /* análise por habilidade */
  const rows = eligible.map((n) => {
    const have = bySkill.get(n.skillId) ?? z();
    const total = have.facil + have.media + have.dificil;
    const atividades = actBy.get(n.skillId) ?? 0;
    // T exige ≥ minTransferForT acertos inéditos depois de 3 evidências R de outros itens → itens distintos ≥ 3 + minTransferForT
    const itensParaT = 3 + ELIGIBILITY.minTransferForT;
    const rProv = meetsResolutionMinimum(have, n.relevance, ELIGIBILITY.provisorioResolutionShare);
    const rCons = meetsResolutionMinimum(have, n.relevance);
    const podeT = total >= itensParaT;
    const podeC = atividades >= ELIGIBILITY.minConceptualForC;
    const codes = topicCodes.get(n.topicId) ?? [];
    const inc = codes.reduce((s, c) => s + (incidence.get(c) ?? 0), 0);
    const oferta = codes.reduce((s, c) => { const x = supply.get(c); if (x) { s.facil += x.facil; s.media += x.media; s.dificil += x.dificil; } return s; }, z());
    return {
      skillId: n.skillId, area: n.areaCode, disciplina: n.disciplineName, topico: n.topicName, habilidade: n.name, relevancia: n.relevance,
      faixas: have, total, atividades, codigosOficiais: codes, incidenciaOficialTopico: inc,
      provisorioPossivel: rProv && (podeC || podeT), consolidadoPossivel: rCons && podeC && podeT,
      faltaProvisorio: deficit(have, n.relevance, ELIGIBILITY.provisorioResolutionShare), faltaConsolidado: deficit(have, n.relevance),
      semAtividadeConceitual: !podeC, ofertaInepTopico: oferta,
    };
  });

  /* agregados */
  const by = <T,>(f: (r: (typeof rows)[number]) => T) => rows.reduce<Record<string, number>>((s, r) => { const k = String(f(r)); s[k] = (s[k] ?? 0) + 1; return s; }, {});
  const comQuestoes = rows.filter((r) => r.total > 0);
  const sum = (xs: typeof rows, k: "faltaProvisorio" | "faltaConsolidado") => xs.reduce((s, r) => ({ total: s.total + r[k].total, dificil: s.dificil + r[k].dificil, media: s.media + r[k].media, facil: s.facil + r[k].facil }), { total: 0, dificil: 0, media: 0, facil: 0 });
  const alta = rows.filter((r) => r.relevancia === "alta");
  const altaCom = alta.filter((r) => r.total > 0);
  const priorizadas = alta.filter((r) => !r.provisorioPossivel).sort((a, b) => b.incidenciaOficialTopico - a.incidenciaOficialTopico || a.faltaProvisorio.total - b.faltaProvisorio.total);
  const L: string[] = [];
  const pct = (n: number, d: number) => `${((100 * n) / Math.max(1, d)).toFixed(1)}%`;
  L.push(`# Cobertura curricular do acervo — após a calibração D′`, ``, `Gerado em ${new Date().toISOString()} (somente leitura). Regras vigentes: ${"regras-v1.1.0"}; mínimos de evidência inalterados.`, ``);
  L.push(`## Panorama`, ``);
  L.push(`- Habilidades elegíveis do currículo: **${rows.length}** · com ao menos uma questão publicada: **${comQuestoes.length}** (${pct(comQuestoes.length, rows.length)}) · sem nenhuma: **${rows.length - comQuestoes.length}**.`);
  L.push(`- Por relevância (todas): ${JSON.stringify(by((r) => r.relevancia))} · com questões: ${JSON.stringify(comQuestoes.reduce<Record<string, number>>((s, r) => ((s[r.relevancia] = (s[r.relevancia] ?? 0) + 1), s), {}))}.`);
  L.push(`- Entre as ${comQuestoes.length} com questões: sem fácil ${comQuestoes.filter((r) => !r.faixas.facil).length} · sem média ${comQuestoes.filter((r) => !r.faixas.media).length} · sem difícil ${comQuestoes.filter((r) => !r.faixas.dificil).length} · com uma única questão ${comQuestoes.filter((r) => r.total === 1).length}.`);
  L.push(`- Estado provisório alcançável com o acervo atual: **${rows.filter((r) => r.provisorioPossivel).length}** habilidades · consolidado alcançável: **${rows.filter((r) => r.consolidadoPossivel).length}**.`);
  L.push(`- Consolidação exige compreensão (C): só **${rows.filter((r) => !r.semAtividadeConceitual).length}** habilidades têm atividade conceitual publicada; nas demais o consolidado é inalcançável qualquer que seja o número de questões.`, ``);
  L.push(`## Déficit mínimo de questões (com substituição ascendente: difícil vale por média/fácil)`, ``);
  L.push(`| Recorte | Habilidades | Para o mínimo provisório (60% da resolução) | Para o mínimo completo |`, `|---|---:|---|---|`);
  for (const [label, xs] of [["Todas as elegíveis", rows], ["Com questões", comQuestoes], ["Relevância alta", alta], ["Relevância alta com questões", altaCom]] as const) {
    const p = sum(xs, "faltaProvisorio"); const c = sum(xs, "faltaConsolidado");
    L.push(`| ${label} | ${xs.length} | ${p.total} (${p.dificil} difíceis, ${p.media} médias, ${p.facil} fáceis) | ${c.total} (${c.dificil} D, ${c.media} M, ${c.facil} F) |`);
  }
  L.push(``, `## Por área`, ``, `| Área | Elegíveis | Com questões | Provisório alcançável | Alta relevância sem provisório | Déficit p/ provisório (alta) |`, `|---|---:|---:|---:|---:|---:|`);
  for (const a of ["LC", "CH", "CN", "MT"]) {
    const xs = rows.filter((r) => r.area === a);
    const ap = xs.filter((r) => r.relevancia === "alta" && !r.provisorioPossivel);
    L.push(`| ${a} | ${xs.length} | ${xs.filter((r) => r.total > 0).length} | ${xs.filter((r) => r.provisorioPossivel).length} | ${ap.length} | ${sum(ap, "faltaProvisorio").total} |`);
  }
  L.push(``, `## Prioridade para expansão seletiva (relevância alta, sem provisório alcançável)`, ``, `Ordem: incidência oficial do tópico (itens regulares 2010–2023 com as habilidades da matriz ligadas ao tópico) e menor déficit. "Oferta Inep" = itens oficiais com parâmetros, fora do acervo, nas mesmas habilidades da matriz (aproximação por tópico; exige texto do PDF e curadoria).`, ``);
  L.push(`| # | Área | Disciplina › Tópico › Habilidade | Questões (F/M/D) | Falta p/ provisório | Incidência oficial | Oferta Inep (F/M/D) |`, `|---:|---|---|---|---|---:|---|`);
  priorizadas.slice(0, 40).forEach((r, i) => L.push(`| ${i + 1} | ${r.area} | ${r.disciplina} › ${r.topico} › ${r.habilidade} | ${r.faixas.facil}/${r.faixas.media}/${r.faixas.dificil} | ${r.faltaProvisorio.total} (${r.faltaProvisorio.dificil}D ${r.faltaProvisorio.media}M ${r.faltaProvisorio.facil}F) | ${r.incidenciaOficialTopico} | ${r.ofertaInepTopico.facil}/${r.ofertaInepTopico.media}/${r.ofertaInepTopico.dificil} |`));
  L.push(``, `Total de habilidades de relevância alta sem provisório alcançável: ${priorizadas.length} (lista completa em data/inep_staging/calibracao/cobertura.json).`);
  writeFileSync(path.join(ROOT, "docs/relatorios/COBERTURA_CURRICULAR.md"), L.join("\n"));
  writeFileSync(path.join(ROOT, "data/inep_staging/calibracao/cobertura.json"), JSON.stringify(rows, null, 1));
  console.log(L.slice(0, 30).join("\n"));
  process.exit(0);
}

if (process.argv[1]?.includes("cobertura")) main().catch((e) => { console.error(e); process.exit(1); });
