/**
 * Calibração D′ (regras-v1.1.0) e correções cadastrais aprovadas em 2026-12-02.
 *
 *   npm run calibrar:aplicar                      → SIMULAÇÃO (padrão): nada é gravado
 *   npm run calibrar:aplicar -- --aplicar         → backup verificável + aplicação em lote + verificação
 *   npm run calibrar:aplicar -- --verificar       → confere o banco contra o plano (plano vazio = aplicado)
 *   npm run calibrar:aplicar -- --reverter <dir>  → restaura a partir do backup
 *
 * Requer data/inep_staging/itens/<ano>.json (npm run calibrar:itens). Backups em data/backups/ (fora do Git:
 * contêm dados de estudantes).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { matchQuestions, type InepItem, type MatchResult } from "@/modules/questions/inep-match";
import { planCalibration, type CalibrationPlan, type CalibrationQuestion } from "@/modules/questions/calibration";
import { applyCalibration, revertCalibration, type Reclassification } from "@/modules/questions/calibration-apply";
import { buildClassifier } from "@/modules/questions/auto-classify";
import { getCurriculum, invalidateCurriculumCache } from "@/modules/curriculum/service";
import { recomputeSkills } from "@/modules/mastery/service";
import type { Alternative } from "@/modules/questions/rules";

const ROOT = process.cwd();
const STAGING = path.join(ROOT, "data/inep_staging");
const OUTDIR = path.join(STAGING, "calibracao");
const args = process.argv.slice(2);
const MODE = args.includes("--aplicar") ? "aplicar" : args.includes("--reverter") ? "reverter" : args.includes("--verificar") ? "verificar" : "simular";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const log = (s = "") => console.log(s);

async function loadState() {
  const db = await getDb();
  const itemsByYear = new Map<number, InepItem[]>();
  for (let y = 2009; y <= 2023; y++) {
    const f = path.join(STAGING, "itens", `${y}.json`);
    if (existsSync(f)) itemsByYear.set(y, (JSON.parse(readFileSync(f, "utf-8")) as { itens: InepItem[] }).itens);
  }
  if (!itemsByYear.size) throw new Error("Microdados ausentes: rode npm run calibrar:itens");
  const rows = await db.select().from(schema.questions).where(eq(schema.questions.isSyntheticSample, false));
  const principal = await db.select().from(schema.questionClassifications).where(eq(schema.questionClassifications.role, "principal"));
  const knownOfficial = new Set((await db.select({ code: schema.officialSkills.code }).from(schema.officialSkills)).map((o) => o.code));
  const { results } = matchQuestions(rows.map((r) => ({ id: r.id, year: r.year, position: r.coPosicao, language: r.language, answerKey: r.answerKey, areaCode: r.areaCode })), itemsByYear);
  const cq: CalibrationQuestion[] = rows.map((r) => ({ id: r.id, areaCode: r.areaCode, status: r.status, annulled: r.annulled, answerKey: r.answerKey, difficulty: r.difficulty, difficultySource: r.difficultySource, paramA: r.paramA, paramB: r.paramB, paramC: r.paramC, coItem: r.coItem, coProva: r.coProva, importIssues: (r.importIssues as string[] | null) ?? null }));
  const plan = planCalibration(cq, results, new Map(principal.map((p) => [p.questionId, p.officialSkillCode])), knownOfficial);
  return { db, itemsByYear, rows, principal, results, plan };
}

/** nova classificação automática para as questões com área corrigida (mesma regra do acervo provisório) */
async function buildReclass(plan: CalibrationPlan, rows: Array<typeof schema.questions.$inferSelect>, principal: Array<typeof schema.questionClassifications.$inferSelect>) {
  const db = await getDb();
  invalidateCurriculumCache();
  const tree = await getCurriculum();
  const classify = buildClassifier([...tree.bySkill.values()].map((n) => ({ skillId: n.skillId, slug: n.slug, name: n.name, topicName: n.topicName, disciplineSlug: n.disciplineSlug, areaCode: n.areaCode, relevance: n.relevance })));
  const transversal = await db.select().from(schema.skillTransversal);
  const areaIds = plan.changes.filter((x) => x.patch.areaCode).map((x) => x.questionId);
  const oldTv = areaIds.length ? await db.select().from(schema.questionClassifications).where(and(inArray(schema.questionClassifications.questionId, areaIds), eq(schema.questionClassifications.role, "transversal"), eq(schema.questionClassifications.origin, "automatica"))) : [];
  const byId = new Map(rows.map((r) => [r.id, r]));
  const pByQ = new Map(principal.map((p) => [p.questionId, p]));
  const reclass = new Map<string, Reclassification>();
  const skipped: Array<{ id: string; motivo: string }> = [];
  const samples: string[] = [];
  for (const c of plan.changes.filter((x) => x.patch.areaCode)) {
    const q = byId.get(c.questionId)!;
    const cur = pByQ.get(q.id);
    if (cur && cur.origin !== "automatica") { skipped.push({ id: q.id, motivo: `classificação ${cur.origin} preservada` }); continue; }
    const text = [q.stem, q.command ?? "", ...(q.alternatives as Alternative[]).map((a) => a.text)].join(" ");
    const r = classify({ areaCode: c.patch.areaCode!, language: q.language, text });
    if (!r) { skipped.push({ id: q.id, motivo: "classificador sem resultado na nova área" }); continue; }
    reclass.set(q.id, { skillId: r.skillId, transversal: transversal.filter((t) => t.skillId === r.skillId).map((t) => t.transversalSkillId), curriculumVersionId: tree.versionId, oldSkillId: cur?.skillId ?? null, oldTransversal: oldTv.filter((t) => t.questionId === q.id).map((t) => t.skillId) });
    if (samples.length < 6) samples.push(`  ${q.year} pos ${q.coPosicao}: ${cur ? tree.bySkill.get(cur.skillId)?.name ?? "?" : "—"} (${c.areaFrom}) → ${tree.bySkill.get(r.skillId)?.name} (${c.patch.areaCode}) [${r.confidence}]`);
  }
  return { reclass, skipped, samples };
}

function printPlan(plan: CalibrationPlan, rows: Array<typeof schema.questions.$inferSelect>) {
  log(`→ plano: ${plan.changes.length} questões com alteração · ${plan.untouched} sem alteração`);
  log(`  por categoria: ${JSON.stringify(plan.byCategory)}`);
  const fields: Record<string, number> = {};
  for (const c of plan.changes) for (const k of Object.keys(c.patch)) fields[k] = (fields[k] ?? 0) + 1;
  log(`  campos alterados: ${JSON.stringify(fields)} · habilidade oficial: ${plan.changes.filter((c) => c.officialSkill).length}`);
  // distribuição final (publicadas após o plano)
  const finalStatus = new Map(rows.map((r) => [r.id, r.status]));
  const finalDiff = new Map(rows.map((r) => [r.id, `${r.difficulty}/${r.difficultySource}`]));
  const finalArea = new Map(rows.map((r) => [r.id, r.areaCode]));
  for (const c of plan.changes) {
    if (c.patch.status) finalStatus.set(c.questionId, c.patch.status);
    if (c.patch.difficulty || c.patch.difficultySource) {
      const [d, s] = finalDiff.get(c.questionId)!.split("/");
      finalDiff.set(c.questionId, `${c.patch.difficulty ?? d}/${c.patch.difficultySource ?? s}`);
    }
    if (c.patch.areaCode) finalArea.set(c.questionId, c.patch.areaCode);
  }
  const dist: Record<string, Record<string, number>> = {};
  for (const r of rows) {
    if (finalStatus.get(r.id) !== "publicado") continue;
    const a = finalArea.get(r.id)!;
    const d = finalDiff.get(r.id)!;
    (dist[a] ??= {})[d] = (dist[a][d] ?? 0) + 1;
    (dist.TOTAL ??= {})[d] = (dist.TOTAL[d] ?? 0) + 1;
  }
  log(`  distribuição final das PUBLICADAS:`);
  for (const [a, d] of Object.entries(dist)) log(`    ${a}: ${JSON.stringify(d)}`);
  return dist;
}

async function impact(plan: CalibrationPlan) {
  const db = await getDb();
  const ids = plan.changes.map((c) => c.questionId);
  const [{ users }] = await db.select({ users: count() }).from(schema.profiles);
  const attempts = ids.length ? (await db.select({ n: count() }).from(schema.questionAttempts).where(inArray(schema.questionAttempts.questionId, ids)))[0].n : 0;
  const withdrawn = plan.changes.filter((c) => c.patch.status && c.patch.status !== "publicado").map((c) => c.questionId);
  const examItems = withdrawn.length ? (await db.select({ n: count() }).from(schema.examItems).where(inArray(schema.examItems.questionId, withdrawn)))[0].n : 0;
  const areaIds = plan.changes.filter((c) => c.patch.areaCode).map((c) => c.questionId);
  const areaAttempts = areaIds.length ? (await db.select({ n: count() }).from(schema.questionAttempts).where(inArray(schema.questionAttempts.questionId, areaIds)))[0].n : 0;
  log(`→ impacto: ${users} perfis · ${attempts} tentativas em questões do plano · ${areaAttempts} em questões com área corrigida · ${examItems} itens de simulado com questão retirada (vínculo preservado, fora da correção)`);
  return { users, attempts, areaAttempts, examItems };
}

/** 9 questões sem idioma: investigação (nenhuma alteração) */
async function investigateNoLanguage(rows: Array<typeof schema.questions.$inferSelect>, results: MatchResult[], itemsByYear: Map<number, InepItem[]>) {
  const nf = results.filter((r) => r.status === "nao_encontrada");
  const EN = /\b(the|and|of|is|are|to|in|that|with|for|this|it)\b/gi;
  const ES = /\b(el|la|los|las|de|que|y|en|es|por|con|una|del|se)\b/gi;
  const out: string[] = [];
  for (const r of nf) {
    const q = rows.find((x) => x.id === r.questionId)!;
    const text = `${q.supportText ?? ""} ${q.stem}`;
    const en = (text.match(EN) ?? []).length;
    const es = (text.match(ES) ?? []).length;
    const guess = en > es * 1.5 ? "ingles" : es > en * 1.5 ? "espanhol" : "indefinido";
    const slot = ((q.coPosicao! - 1) % 45) + 1;
    const items = (itemsByYear.get(q.year) ?? []).filter((i) => i.area === "LC" && i.lingua);
    const gabs: Record<string, Set<string>> = {};
    for (const i of items) {
      const langItems = items.filter((x) => x.co_prova === i.co_prova && x.lingua === i.lingua).sort((a, b) => a.co_posicao - b.co_posicao);
      if (langItems[slot - 1]?.co_item === i.co_item && i.gabarito) (gabs[i.lingua!] ??= new Set()).add(i.gabarito);
    }
    const twin = rows.filter((x) => x.year === q.year && x.coPosicao === q.coPosicao && x.id !== q.id).map((x) => x.language ?? "sem idioma");
    const gabTxt = Object.entries(gabs).map(([l, s]) => `${l}: ${[...s].join("/")}`).join(" · ");
    const consistent = guess !== "indefinido" && gabs[guess]?.has(q.answerKey);
    out.push(`  ${q.year} pos ${q.coPosicao} [${q.status}] gabarito ${q.answerKey} · texto parece ${guess} (en ${en} × es ${es}) · Inep ${gabTxt || "—"} · outras versões no banco: ${twin.join(", ") || "nenhuma"} → ${consistent ? `provável ${guess} (texto e gabarito coerentes)` : "inconclusivo"}`);
  }
  log(`→ investigação das ${nf.length} questões sem idioma (nada alterado):`);
  out.forEach((l) => log(l));
  return out;
}

async function backupTables(dir: string) {
  const db = await getDb();
  mkdirSync(dir, { recursive: true });
  const tables = {
    questions: schema.questions, question_classifications: schema.questionClassifications, exam_items: schema.examItems,
    learning_evidence: schema.learningEvidence, skill_mastery: schema.skillMastery, app_config: schema.appConfig,
  } as const;
  const manifest: Record<string, { linhas: number; sha256: string }> = {};
  for (const [name, table] of Object.entries(tables)) {
    const data = await db.select().from(table);
    const body = JSON.stringify(data);
    writeFileSync(path.join(dir, `${name}.json`), body);
    manifest[name] = { linhas: data.length, sha256: sha(body) };
    log(`  backup ${name}: ${data.length} linhas`);
  }
  writeFileSync(path.join(dir, "manifesto.json"), JSON.stringify({ criadoEm: new Date().toISOString(), tabelas: manifest }, null, 2));
  // verificação: relê do disco, confere hash e contagem com o banco
  for (const [name, table] of Object.entries(tables)) {
    const body = readFileSync(path.join(dir, `${name}.json`), "utf-8");
    const [{ n }] = await db.select({ n: count() }).from(table);
    if (sha(body) !== manifest[name].sha256 || JSON.parse(body).length !== Number(n)) throw new Error(`Backup inválido em ${name}`);
  }
  log(`  ✓ backup verificado (hash e contagem iguais ao banco): ${dir}`);
  return manifest;
}

async function recompute(afetados: Array<{ userId: string; skillId: string }>) {
  const byUser = new Map<string, string[]>();
  for (const a of afetados) byUser.set(a.userId, [...(byUser.get(a.userId) ?? []), a.skillId]);
  let i = 0;
  for (const [u, skills] of byUser) {
    await recomputeSkills(u, [...new Set(skills)]);
    if (++i % 10 === 0) log(`  domínio recalculado: ${i}/${byUser.size} usuários`);
  }
  return byUser.size;
}

async function main() {
  log(`=== Calibração D′ — modo ${MODE.toUpperCase()} ===`);
  if (MODE === "reverter") {
    const dir = args[args.indexOf("--reverter") + 1];
    if (!dir || !existsSync(path.join(dir, "plano.json"))) throw new Error("Informe o diretório do backup (com plano.json)");
    const read = (n: string) => JSON.parse(readFileSync(path.join(dir, `${n}.json`), "utf-8")) as Array<Record<string, unknown>>;
    const plan = JSON.parse(readFileSync(path.join(dir, "plano.json"), "utf-8")) as CalibrationPlan;
    const ids = plan.changes.map((c) => c.questionId);
    const evidenceIds = new Set((JSON.parse(readFileSync(path.join(dir, "evidencias_afetadas.json"), "utf-8")) as string[]));
    const r = await revertCalibration({ questions: read("questions"), classifications: read("question_classifications"), examItems: read("exam_items"), evidence: read("learning_evidence").filter((e) => evidenceIds.has(e.id as string)) }, ids, { actorId: null, backupRef: dir });
    log(`→ revertido: ${JSON.stringify({ ...r, users: r.users.length })}`);
    log(`  domínio recalculado para ${await recompute(r.users)} usuários`);
    process.exit(0);
  }

  const t0 = Date.now();
  const { itemsByYear, rows, principal, results, plan } = await loadState();
  const dist = printPlan(plan, rows);
  if (MODE === "verificar") {
    const pend = plan.changes.length;
    log(pend === 0 ? "✓ banco consistente com o plano (nada pendente)" : `✗ ${pend} questões ainda divergem do plano`);
    process.exit(pend === 0 ? 0 : 1);
  }
  const { reclass, skipped, samples } = await buildReclass(plan, rows, principal);
  log(`→ reclassificação (área corrigida): ${reclass.size} questões · preservadas/sem resultado: ${skipped.length}`);
  samples.forEach((s) => log(s));
  if (skipped.length) log(`  ${JSON.stringify(skipped.slice(0, 5))}`);
  const imp = await impact(plan);
  const nl = await investigateNoLanguage(rows, results, itemsByYear);
  mkdirSync(OUTDIR, { recursive: true });
  writeFileSync(path.join(OUTDIR, "plano.json"), JSON.stringify(plan, null, 1));
  writeFileSync(path.join(OUTDIR, "plano-resumo.json"), JSON.stringify({ byCategory: plan.byCategory, distribuicaoPublicadas: dist, impacto: imp, reclassificadas: reclass.size, preservadas: skipped, semIdioma: nl }, null, 2));

  if (MODE === "simular") {
    log(`✓ simulação concluída em ${((Date.now() - t0) / 1000).toFixed(1)} s — NADA foi gravado. Plano em data/inep_staging/calibracao/plano.json`);
    process.exit(0);
  }

  /* --aplicar */
  const db = await getDb();
  const dir = path.join(ROOT, "data/backups", `calibracao-${new Date().toISOString().replace(/[:.]/g, "-")}`);
  log(`→ backup antes de alterar:`);
  await backupTables(dir);
  writeFileSync(path.join(dir, "plano.json"), JSON.stringify(plan));
  const ids = plan.changes.map((c) => c.questionId);
  const affectedEvidence = ids.length ? await db.execute(sql`SELECT le.id FROM learning_evidence le JOIN question_attempts qa ON qa.id = le.source_id WHERE le.source_kind = 'questao' AND qa.question_id IN (${sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `)})`) : [];
  const evIds = (Array.isArray(affectedEvidence) ? affectedEvidence : (affectedEvidence as { rows: Array<{ id: string }> }).rows).map((r: { id: string }) => r.id);
  writeFileSync(path.join(dir, "evidencias_afetadas.json"), JSON.stringify(evIds));
  const current = new Map(rows.map((r) => [r.id, r as unknown as Record<string, unknown>]));
  log(`→ aplicando em lote (transação única)…`);
  const res = await applyCalibration(plan, current, reclass, { actorId: null, backupRef: path.relative(ROOT, dir) });
  log(`  ${JSON.stringify({ ...res, afetados: res.afetados.length })}`);
  log(`→ recalculando domínio dos usuários afetados…`);
  log(`  ${await recompute(res.afetados)} usuários recalculados`);
  invalidateCurriculumCache();

  /* verificação direta no banco */
  const after = await loadState();
  const [{ pub }] = await db.select({ pub: count() }).from(schema.questions).where(and(eq(schema.questions.status, "publicado"), eq(schema.questions.isSyntheticSample, false)));
  const bySource = await db.select({ d: schema.questions.difficulty, s: schema.questions.difficultySource, n: count() }).from(schema.questions).where(and(eq(schema.questions.status, "publicado"), eq(schema.questions.isSyntheticSample, false))).groupBy(schema.questions.difficulty, schema.questions.difficultySource);
  const [{ ann }] = await db.select({ ann: count() }).from(schema.questions).where(eq(schema.questions.annulled, true));
  const [{ cur }] = await db.select({ cur: count() }).from(schema.questions).where(and(eq(schema.questions.status, "em_validacao"), sql`${schema.questions.importIssues}::text LIKE '%curadoria:%'`));
  log(`→ verificação no banco: plano residual ${after.plan.changes.length} (esperado 0) · publicadas ${pub} · anuladas ${ann} · em curadoria ${cur}`);
  log(`  publicadas por dificuldade/origem: ${JSON.stringify(bySource.map((b) => `${b.d}/${b.s}=${b.n}`))}`);
  log(`✓ concluído em ${((Date.now() - t0) / 1000).toFixed(1)} s · backup: ${path.relative(ROOT, dir)} · reverter: npm run calibrar:aplicar -- --reverter "${path.relative(ROOT, dir)}"`);
  process.exit(after.plan.changes.length === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.stack : e);
  process.exit(1);
});
