import "server-only";
/**
 * Aplicação e reversão do plano de calibração D′ (regras-v1.1.0) em lote, numa única transação.
 * - Operações em lote (UPDATE … FROM VALUES em blocos), nunca uma chamada por questão.
 * - Idempotente: só toca linhas cujo valor final difere do atual.
 * - IDs preservados: questões, classificações principais, itens de simulado e evidências são
 *   ATUALIZADOS no lugar; só as classificações transversais automáticas das questões reclassificadas
 *   são substituídas (ficam no backup para reversão).
 * - Auditoria: audit_logs (resumo), content_reviews (cada mudança de situação ou área) e app_config.
 */
import { sql, type SQL } from "drizzle-orm";
import { getDb, schema, type Tx } from "@/lib/db";
import { RULES_VERSION, DIFFICULTY_CALIBRATION } from "@/config/pedagogy";
import type { CalibrationPlan, PlannedChange } from "./calibration";

const ZERO = "00000000-0000-0000-0000-000000000000";
const CHUNK = 300;
type Col = { name: string; cast: string };

/** linhas de um RETURNING em qualquer driver (postgres.js devolve array; PGlite, { rows }) */
function rowsOf<T>(r: unknown): T[] {
  if (Array.isArray(r)) return r as T[];
  return ((r as { rows?: T[] })?.rows ?? []) as T[];
}

function param(v: unknown, cast: string): SQL {
  if (v === null || v === undefined) return sql`NULL::${sql.raw(cast)}`;
  if (cast === "jsonb") return sql`${JSON.stringify(v)}::jsonb`;
  if (v instanceof Date) return sql`${v.toISOString()}::${sql.raw(cast)}`;
  return sql`${v}::${sql.raw(cast)}`;
}

/** UPDATE em lote: SET col = v.col para cada linha de `rows`, casando por `key` */
export async function batchUpdate(tx: Tx, table: string, key: Col, cols: Col[], rows: Array<Record<string, unknown>>, extraSet = "") {
  let n = 0;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const all = [key, ...cols];
    const values = sql.join(chunk.map((r) => sql`(${sql.join(all.map((c) => param(r[c.name], c.cast)), sql`, `)})`), sql`, `);
    const set = sql.join(cols.map((c) => sql`${sql.raw(c.name)} = v.${sql.raw(c.name)}`), sql`, `);
    await tx.execute(sql`UPDATE ${sql.raw(table)} AS t SET ${set}${sql.raw(extraSet)} FROM (VALUES ${values}) AS v(${sql.raw(all.map((c) => c.name).join(", "))}) WHERE t.${sql.raw(key.name)} = v.${sql.raw(key.name)}`);
    n += chunk.length;
  }
  return n;
}

const Q_COLS: Col[] = [
  { name: "area_code", cast: "text" }, { name: "status", cast: "text" }, { name: "annulled", cast: "boolean" },
  { name: "difficulty", cast: "text" }, { name: "difficulty_source", cast: "text" },
  { name: "param_a", cast: "double precision" }, { name: "param_b", cast: "double precision" }, { name: "param_c", cast: "double precision" },
  { name: "co_item", cast: "integer" }, { name: "co_prova", cast: "integer" }, { name: "import_issues", cast: "jsonb" },
];
const Q_FIELD: Record<string, string> = { area_code: "areaCode", status: "status", annulled: "annulled", difficulty: "difficulty", difficulty_source: "difficultySource", param_a: "paramA", param_b: "paramB", param_c: "paramC", co_item: "coItem", co_prova: "coProva", import_issues: "importIssues" };

export type Reclassification = { skillId: string; transversal: string[]; curriculumVersionId: string; oldSkillId?: string | null; oldTransversal?: string[] };

export type ApplyResult = {
  questoes: number; itensSimulado: number; classificacoesPrincipais: number; transversaisSubstituidas: number; habilidadesOficiais: number;
  evidenciasReprocessadas: number; evidenciasInvalidadas: number; evidenciasReatribuidas: number; revisoes: number; afetados: Array<{ userId: string; skillId: string }>;
};

/**
 * @param current estado atual (linhas completas) das questões do plano, para montar a linha final
 * @param reclass nova classificação das questões com área corrigida (só substitui classificação automática)
 */
export async function applyCalibration(plan: CalibrationPlan, current: Map<string, Record<string, unknown>>, reclass: Map<string, Reclassification>, opts: { actorId: string | null; backupRef: string }): Promise<ApplyResult> {
  const db = await getDb();
  const changes = plan.changes;
  // proteção do índice único (co_item, co_prova): pares repetidos no plano abortam antes de escrever
  const pairs = new Map<string, string>();
  for (const c of changes) {
    const row = current.get(c.questionId)!;
    const item = c.patch.coItem ?? (row.coItem as number | null);
    const prova = c.patch.coProva ?? (row.coProva as number | null);
    if (item === null || item === undefined || prova === null || prova === undefined) continue;
    const k = `${item}:${prova}`;
    if (pairs.has(k) && pairs.get(k) !== c.questionId) throw new Error(`CO_ITEM/CO_PROVA repetido no plano: ${k}`);
    pairs.set(k, c.questionId);
  }

  return db.transaction(async (tx) => {
    const res: ApplyResult = { questoes: 0, itensSimulado: 0, classificacoesPrincipais: 0, transversaisSubstituidas: 0, habilidadesOficiais: 0, evidenciasReprocessadas: 0, evidenciasInvalidadas: 0, evidenciasReatribuidas: 0, revisoes: 0, afetados: [] };
    /* 1. questões (linha final = atual + patch) */
    const qRows = changes.filter((c) => Object.keys(c.patch).length).map((c) => {
      const row = { ...current.get(c.questionId)!, ...c.patch } as Record<string, unknown>;
      return Object.fromEntries([["id", c.questionId], ...Q_COLS.map((col) => [col.name, row[Q_FIELD[col.name]] ?? null])]);
    });
    res.questoes = await batchUpdate(tx, "questions", { name: "id", cast: "uuid" }, Q_COLS, qRows, ", updated_at = now()");

    /* 2. área nos itens de simulado das questões com área corrigida */
    const areaFix = changes.filter((c) => c.patch.areaCode).map((c) => ({ question_id: c.questionId, area_code: c.patch.areaCode }));
    if (areaFix.length) {
      const r = await tx.execute(sql`UPDATE exam_items AS t SET area_code = v.area_code FROM (VALUES ${sql.join(areaFix.map((a) => sql`(${a.question_id}::uuid, ${a.area_code}::text)`), sql`, `)}) AS v(question_id, area_code) WHERE t.question_id = v.question_id AND t.area_code <> v.area_code RETURNING t.exam_id`);
      res.itensSimulado = rowsOf(r).length;
    }

    /* 3. reclassificação (apenas classificação automática) */
    const rc = [...reclass.entries()];
    if (rc.length) {
      const principals = rc.map(([qid, r]) => ({ question_id: qid, skill_id: r.skillId }));
      await tx.execute(sql`UPDATE question_classifications AS t SET skill_id = v.skill_id FROM (VALUES ${sql.join(principals.map((p) => sql`(${p.question_id}::uuid, ${p.skill_id}::uuid)`), sql`, `)}) AS v(question_id, skill_id) WHERE t.question_id = v.question_id AND t.role = 'principal' AND t.origin = 'automatica' AND t.skill_id <> v.skill_id`);
      res.classificacoesPrincipais = principals.length;
      const ids = rc.map(([qid]) => qid);
      const del = await tx.execute(sql`DELETE FROM question_classifications WHERE role = 'transversal' AND origin = 'automatica' AND question_id IN (${sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `)}) RETURNING id`);
      res.transversaisSubstituidas = rowsOf(del).length;
      const tv = rc.flatMap(([qid, r]) => r.transversal.map((t) => ({ questionId: qid, skillId: t, role: "transversal", confidence: "inferida", origin: "automatica", curriculumVersionId: r.curriculumVersionId })));
      for (let i = 0; i < tv.length; i += CHUNK) await tx.insert(schema.questionClassifications).values(tv.slice(i, i + CHUNK));
    }

    /* 4. habilidade oficial do Inep na classificação principal */
    const off = changes.filter((c) => c.officialSkill).map((c) => ({ question_id: c.questionId, official_skill_code: c.officialSkill }));
    if (off.length) {
      for (let i = 0; i < off.length; i += CHUNK) {
        const chunk = off.slice(i, i + CHUNK);
        await tx.execute(sql`UPDATE question_classifications AS t SET official_skill_code = v.code FROM (VALUES ${sql.join(chunk.map((o) => sql`(${o.question_id}::uuid, ${o.official_skill_code}::text)`), sql`, `)}) AS v(question_id, code) WHERE t.question_id = v.question_id AND t.role = 'principal' AND t.official_skill_code IS DISTINCT FROM v.code`);
      }
      res.habilidadesOficiais = off.length;
    }

    /* 5. reprocessamento das evidências (Manual Pedagógico: nova versão → reprocessar a partir de learning_evidence) */
    const touched = changes.map((c) => c.questionId);
    if (touched.length) {
      const inList = sql.join(touched.map((i) => sql`${i}::uuid`), sql`, `);
      const upd = rowsOf<{ user_id: string; skill_id: string }>(await tx.execute(sql`
        UPDATE learning_evidence AS le SET difficulty = q.difficulty, rules_version = ${RULES_VERSION}
        FROM question_attempts qa JOIN questions q ON q.id = qa.question_id
        WHERE le.source_kind = 'questao' AND le.source_id = qa.id AND q.id IN (${inList}) AND le.difficulty IS DISTINCT FROM q.difficulty
        RETURNING le.user_id, le.skill_id`));
      res.evidenciasReprocessadas = upd.length;
      // evidências de itens anulados pelo Inep deixam de contar (soft, reversível pelo backup)
      const annulled = changes.filter((c) => c.categories.includes("anulada_despublicada")).map((c) => c.questionId);
      let inv: Array<{ user_id: string; skill_id: string }> = [];
      if (annulled.length) {
        inv = rowsOf<{ user_id: string; skill_id: string }>(await tx.execute(sql`
          UPDATE learning_evidence AS le SET invalidated_at = now()
          FROM question_attempts qa
          WHERE le.source_kind = 'questao' AND le.source_id = qa.id AND qa.question_id IN (${sql.join(annulled.map((i) => sql`${i}::uuid`), sql`, `)}) AND le.invalidated_at IS NULL
          RETURNING le.user_id, le.skill_id`));
      }
      // questões com área corrigida: evidência principal passa para a habilidade correta (mesma linha);
      // evidências das transversais antigas deixam de valer (soft). Ambas recalculadas abaixo.
      const moves = rc.filter(([, r]) => r.oldSkillId && r.oldSkillId !== r.skillId);
      let moved: Array<{ user_id: string; skill_id: string; old_skill: string }> = [];
      if (moves.length) {
        moved = rowsOf(await tx.execute(sql`
          UPDATE learning_evidence AS le SET skill_id = v.new_skill, dedupe_key = replace(le.dedupe_key, v.old_skill::text, v.new_skill::text), rules_version = ${RULES_VERSION}
          FROM question_attempts qa, (VALUES ${sql.join(moves.map(([qid, r]) => sql`(${qid}::uuid, ${r.oldSkillId}::uuid, ${r.skillId}::uuid)`), sql`, `)}) AS v(qid, old_skill, new_skill)
          WHERE le.source_kind = 'questao' AND le.source_id = qa.id AND qa.question_id = v.qid AND le.skill_id = v.old_skill
            AND NOT EXISTS (SELECT 1 FROM learning_evidence x WHERE x.user_id = le.user_id AND x.dedupe_key = replace(le.dedupe_key, v.old_skill::text, v.new_skill::text))
          RETURNING le.user_id, le.skill_id, v.old_skill`));
      }
      res.evidenciasReatribuidas = moved.length;
      const oldTv = rc.flatMap(([qid, r]) => (r.oldTransversal ?? []).map((t) => ({ qid, t })));
      if (oldTv.length) {
        const tvInv = rowsOf<{ user_id: string; skill_id: string }>(await tx.execute(sql`
          UPDATE learning_evidence AS le SET invalidated_at = now()
          FROM question_attempts qa, (VALUES ${sql.join(oldTv.map((o) => sql`(${o.qid}::uuid, ${o.t}::uuid)`), sql`, `)}) AS v(qid, skill)
          WHERE le.source_kind = 'questao' AND le.source_id = qa.id AND qa.question_id = v.qid AND le.skill_id = v.skill AND le.invalidated_at IS NULL
          RETURNING le.user_id, le.skill_id`));
        inv = [...inv, ...tvInv];
      }
      res.evidenciasInvalidadas = inv.length;
      const seen = new Set<string>();
      for (const r of [...upd, ...inv, ...moved, ...moved.map((m) => ({ user_id: m.user_id, skill_id: m.old_skill }))]) {
        const k = `${r.user_id}:${r.skill_id}`;
        if (!seen.has(k)) { seen.add(k); res.afetados.push({ userId: r.user_id, skillId: r.skill_id }); }
      }
    }

    /* 6. trilha de auditoria */
    const reviewable = changes.filter((c) => c.categories.some((x) => ["anulada_despublicada", "curadoria_gabarito", "curadoria_bisserial", "area_corrigida"].includes(x)));
    const reviews = reviewable.map((c) => ({
      contentKind: "questao", contentId: c.questionId,
      action: c.categories.includes("anulada_despublicada") ? "despublicar_anulada_inep" : c.categories.some((x) => x.startsWith("curadoria")) ? "retirar_para_curadoria" : "corrigir_area",
      checks: { calibracao: DIFFICULTY_CALIBRATION.version, rulesVersion: RULES_VERSION, categorias: c.categories, areaDe: c.areaFrom ?? null, areaPara: c.patch.areaCode ?? null },
      notes: c.reason ?? (c.patch.areaCode ? `Área corrigida de ${c.areaFrom} para ${c.patch.areaCode} pelo cruzamento com os microdados do Inep.` : null),
      reviewerId: opts.actorId ?? ZERO,
    }));
    for (let i = 0; i < reviews.length; i += CHUNK) await tx.insert(schema.contentReviews).values(reviews.slice(i, i + CHUNK));
    res.revisoes = reviews.length;
    const value = { rulesVersion: RULES_VERSION, calibration: DIFFICULTY_CALIBRATION.version, appliedAt: new Date().toISOString(), backup: opts.backupRef, byCategory: plan.byCategory, result: { ...res, afetados: res.afetados.length } };
    await tx.insert(schema.appConfig).values({ key: "calibracao_dificuldade", value, updatedBy: opts.actorId }).onConflictDoUpdate({ target: schema.appConfig.key, set: { value, updatedAt: new Date() } });
    await tx.insert(schema.auditLogs).values({ actorId: opts.actorId, action: "calibracao_dificuldade_aplicada", targetKind: "questoes", targetId: DIFFICULTY_CALIBRATION.version, details: value });
    return res;
  });
}

/** Reversão a partir do backup: restaura colunas das questões, classificações, itens de simulado e evidências */
export async function revertCalibration(backup: {
  questions: Array<Record<string, unknown>>; classifications: Array<Record<string, unknown>>; examItems: Array<Record<string, unknown>>; evidence: Array<Record<string, unknown>>;
}, questionIds: string[], opts: { actorId: string | null; backupRef: string }) {
  const db = await getDb();
  const ids = new Set(questionIds);
  return db.transaction(async (tx) => {
    // habilidades em que as evidências estão AGORA (podem ter sido reatribuídas): também recalculadas
    const evIds = backup.evidence.map((e) => e.id as string);
    const nowAt: Array<{ user_id: string; skill_id: string }> = [];
    for (let i = 0; i < evIds.length; i += CHUNK) nowAt.push(...rowsOf<{ user_id: string; skill_id: string }>(await tx.execute(sql`SELECT user_id, skill_id FROM learning_evidence WHERE id IN (${sql.join(evIds.slice(i, i + CHUNK).map((x) => sql`${x}::uuid`), sql`, `)})`)));
    const qRows = backup.questions.filter((q) => ids.has(q.id as string)).map((q) => Object.fromEntries([["id", q.id], ...Q_COLS.map((c) => [c.name, q[Q_FIELD[c.name]] ?? null])]));
    const questoes = await batchUpdate(tx, "questions", { name: "id", cast: "uuid" }, Q_COLS, qRows, ", updated_at = now()");
    // classificações das questões do plano: volta exatamente ao backup (mesmos IDs)
    const list = [...ids];
    for (let i = 0; i < list.length; i += CHUNK) await tx.execute(sql`DELETE FROM question_classifications WHERE question_id IN (${sql.join(list.slice(i, i + CHUNK).map((x) => sql`${x}::uuid`), sql`, `)})`);
    const cls = backup.classifications.filter((c) => ids.has(c.questionId as string)).map((c) => ({ ...c, validatedAt: c.validatedAt ? new Date(c.validatedAt as string) : null, createdAt: c.createdAt ? new Date(c.createdAt as string) : undefined })) as Array<typeof schema.questionClassifications.$inferInsert>;
    for (let i = 0; i < cls.length; i += CHUNK) await tx.insert(schema.questionClassifications).values(cls.slice(i, i + CHUNK));
    // exam_items não tem id próprio (PK exam_id+position): restaura a área por questão
    const byQ = new Map(backup.examItems.filter((e) => ids.has(e.questionId as string)).map((e) => [e.questionId as string, e.areaCode]));
    const items = [...byQ.entries()].map(([question_id, area_code]) => ({ question_id, area_code }));
    await batchUpdate(tx, "exam_items", { name: "question_id", cast: "uuid" }, [{ name: "area_code", cast: "text" }], items);
    const ev = backup.evidence.map((e) => ({ id: e.id, skill_id: e.skillId, dedupe_key: e.dedupeKey, difficulty: e.difficulty, rules_version: e.rulesVersion, invalidated_at: e.invalidatedAt }));
    await batchUpdate(tx, "learning_evidence", { name: "id", cast: "uuid" }, [{ name: "skill_id", cast: "uuid" }, { name: "dedupe_key", cast: "text" }, { name: "difficulty", cast: "text" }, { name: "rules_version", cast: "text" }, { name: "invalidated_at", cast: "timestamptz" }], ev);
    const value = { revertedAt: new Date().toISOString(), backup: opts.backupRef, questoes };
    await tx.insert(schema.appConfig).values({ key: "calibracao_dificuldade", value, updatedBy: opts.actorId }).onConflictDoUpdate({ target: schema.appConfig.key, set: { value, updatedAt: new Date() } });
    await tx.insert(schema.auditLogs).values({ actorId: opts.actorId, action: "calibracao_dificuldade_revertida", targetKind: "questoes", targetId: DIFFICULTY_CALIBRATION.version, details: value });
    return { questoes, classificacoes: cls.length, itensSimulado: items.length, evidencias: ev.length, users: [...new Set([...backup.evidence.map((e) => `${e.userId}:${e.skillId}`), ...nowAt.map((r) => `${r.user_id}:${r.skill_id}`)])].map((k) => ({ userId: k.split(":")[0], skillId: k.split(":")[1] })) };
  });
}

export type { PlannedChange };
