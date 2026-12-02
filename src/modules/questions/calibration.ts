/**
 * Plano de calibração D′ e correções cadastrais (regras-v1.1.0) — puro e determinístico, sem banco.
 * Recebe o estado atual das questões e o cruzamento com os microdados (inep-match) e devolve,
 * por questão, apenas os campos que MUDAM. Reexecutar sobre o estado já aplicado gera plano vazio.
 *
 * Decisões aprovadas pelos sócios (2026-12-02):
 * - confirmadas: A/B/C, CO_ITEM, CO_PROVA e dificuldade pelo critério D′;
 * - área cadastrada divergente do Inep (2009): corrige a área (reclassificação feita pelo chamador);
 * - anuladas pelo Inep: annulled = true e despublicadas (desativado);
 * - gabarito divergente e bisserial negativa: retiradas da prática para curadoria (em_validacao);
 * - descartadas da TRI e íntegras: seguem publicadas como média provisória "sem parâmetro";
 * - não encontradas: nenhuma alteração (investigação à parte).
 */
import type { Difficulty, DifficultySource } from "@/config/pedagogy";
import type { MatchResult } from "./inep-match";
import { difficultyFromParams } from "./rules";

export type CalibrationQuestion = {
  id: string;
  areaCode: string;
  status: string;
  annulled: boolean;
  answerKey: string;
  difficulty: string;
  difficultySource: string;
  paramA: number | null;
  paramB: number | null;
  paramC: number | null;
  coItem: number | null;
  coProva: number | null;
  importIssues: string[] | null;
};

export type QuestionPatch = Partial<{
  areaCode: string;
  status: string;
  annulled: boolean;
  difficulty: Difficulty;
  difficultySource: DifficultySource;
  paramA: number | null;
  paramB: number | null;
  paramC: number | null;
  coItem: number | null;
  coProva: number | null;
  importIssues: string[];
}>;

export type Category = "calibrada" | "baixa_discriminacao" | "descartada_tri_mantida" | "descartada_tri_nao_integra" | "anulada_despublicada" | "curadoria_gabarito" | "curadoria_bisserial" | "area_corrigida" | "nao_encontrada" | "ambigua_sem_acao";

export type PlannedChange = { questionId: string; categories: Category[]; patch: QuestionPatch; officialSkill: string | null; areaFrom?: string; reason?: string };

export type CalibrationPlan = { changes: PlannedChange[]; byCategory: Record<string, number>; untouched: number; difficulty: Record<string, number> };

/** mesmos bloqueios da publicação do acervo provisório (provisional.ts) */
const BLOCKING = ["quebrada", "sem enunciado", "alternativa vazia", "alternativas fora", "transcrição"];
export const CURATION_PREFIX = "curadoria:";

export function isAnnulmentReason(m: string | null) {
  return Boolean(m && /anulad/i.test(m));
}
export function isNegativeBiserialReason(m: string | null) {
  return Boolean(m && /bis(blg|serial)/i.test(m));
}

function addIssue(current: string[] | null, issue: string): string[] | undefined {
  const list = current ?? [];
  return list.includes(issue) ? undefined : [...list, issue];
}

/** campos de `want` que diferem do estado atual */
function diff(q: CalibrationQuestion, want: QuestionPatch): QuestionPatch {
  const out: QuestionPatch = {};
  for (const [k, v] of Object.entries(want) as Array<[keyof QuestionPatch, unknown]>) {
    if (v === undefined) continue;
    const cur = (q as unknown as Record<string, unknown>)[k];
    if (JSON.stringify(cur ?? null) !== JSON.stringify(v ?? null)) (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

/**
 * @param currentOfficial habilidade oficial já registrada na classificação principal (por questão),
 *        para que a habilidade só entre no plano quando mudar (idempotência).
 * @param knownOfficial códigos existentes em official_skills (matriz Inep); código desconhecido não é gravado.
 */
export function planCalibration(questions: CalibrationQuestion[], matches: MatchResult[], currentOfficial: Map<string, string | null> = new Map(), knownOfficial?: Set<string>): CalibrationPlan {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const changes: PlannedChange[] = [];
  const byCategory: Record<string, number> = {};
  const difficulty: Record<string, number> = {};
  let untouched = 0;
  for (const m of matches) {
    const q = byId.get(m.questionId);
    if (!q) continue;
    const categories: Category[] = [];
    const want: QuestionPatch = {};
    let reason: string | undefined;
    const identified = m.coItem !== null; // item oficial identificado de forma única
    if (identified) {
      want.coItem = m.coItem;
      want.coProva = m.cadernos[0] ?? null;
      if (m.areaInep && m.areaInep !== q.areaCode) {
        want.areaCode = m.areaInep;
        categories.push("area_corrigida");
      }
    }
    const area = want.areaCode ?? q.areaCode;

    if (m.status === "confirmada") {
      const d = difficultyFromParams({ areaCode: area, a: m.paramA, b: m.paramB });
      Object.assign(want, { paramA: m.paramA, paramB: m.paramB, paramC: m.paramC, difficulty: d.difficulty, difficultySource: d.source });
      categories.push(d.source === "oficial_param_b" ? "calibrada" : "baixa_discriminacao");
    } else if (m.status === "ambigua" && m.abandonado && isAnnulmentReason(m.motivoAbandono)) {
      Object.assign(want, { annulled: true, status: "desativado" });
      reason = `Anulado pelo Inep (${m.motivoAbandono})`;
      categories.push("anulada_despublicada");
    } else if (m.status === "ambigua" && m.abandonado && isNegativeBiserialReason(m.motivoAbandono)) {
      reason = `bisserial negativa no Inep (${m.motivoAbandono})`;
      Object.assign(want, { status: "em_validacao", importIssues: addIssue(q.importIssues, `${CURATION_PREFIX} ${reason}`) });
      categories.push("curadoria_bisserial");
    } else if (m.status === "ambigua" && m.abandonado) {
      const issues = q.importIssues ?? [];
      const integra = /^[A-E]$/.test(q.answerKey) && !q.annulled && !issues.some((i) => BLOCKING.some((b) => i.includes(b)));
      Object.assign(want, { difficulty: "media", difficultySource: "provisoria_sem_parametro" });
      categories.push(integra ? "descartada_tri_mantida" : "descartada_tri_nao_integra");
      reason = `Fora do cálculo da TRI pelo Inep (${m.motivoAbandono ?? "sem motivo informado"})`;
    } else if (m.status === "ambigua" && m.motivos.some((x) => x.startsWith("gabarito divergente"))) {
      reason = m.motivos.find((x) => x.startsWith("gabarito divergente"))!;
      Object.assign(want, { status: "em_validacao", importIssues: addIssue(q.importIssues, `${CURATION_PREFIX} ${reason} — conferir com o gabarito oficial`) });
      categories.push("curadoria_gabarito");
    } else if (m.status === "ambigua") {
      categories.push("ambigua_sem_acao");
    } else {
      categories.push("nao_encontrada");
    }

    for (const c of categories) byCategory[c] = (byCategory[c] ?? 0) + 1;
    const patch = diff(q, want);
    const finalDifficulty = patch.difficulty ?? q.difficulty;
    const finalSource = patch.difficultySource ?? q.difficultySource;
    difficulty[`${finalDifficulty}/${finalSource}`] = (difficulty[`${finalDifficulty}/${finalSource}`] ?? 0) + 1;
    const official = m.status === "confirmada" && m.habilidadeOficial && (!knownOfficial || knownOfficial.has(m.habilidadeOficial)) ? m.habilidadeOficial : null;
    // só grava a habilidade oficial onde já existe classificação principal (rascunhos sem classificação ficam para a curadoria)
    const officialChanged = official !== null && currentOfficial.has(q.id) && (currentOfficial.get(q.id) ?? null) !== official;
    if (Object.keys(patch).length || officialChanged) {
      changes.push({ questionId: q.id, categories, patch, officialSkill: officialChanged ? official : null, areaFrom: patch.areaCode ? q.areaCode : undefined, reason });
    } else untouched += 1;
  }
  return { changes, byCategory, untouched, difficulty };
}
