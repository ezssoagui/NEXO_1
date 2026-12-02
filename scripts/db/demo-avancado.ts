/**
 * Perfil de DEMONSTRAÇÃO com domínio alto (somente desenvolvimento local).
 * Simula ~8 semanas de estudo passando pelo pipeline real: tentativas → evidências → domínio,
 * revisões, XP, streak e caderno de erros. Nada de percentual é gravado à mão.
 *
 * Ajuste de demonstração: o acervo provisório importado tem toda dificuldade "media"
 * (pedagógica provisória), o que impede os mínimos por faixa (8.2). Só para ESTE usuário, as
 * evidências R recebem uma distribuição de faixas (facil/media/dificil) antes do recálculo.
 *
 * Além disso, grava evidências marcadas como sourceKind "demonstracao" no restante do currículo
 * (ver abaixo), para o painel exibir um estudante avançado; elas também passam por computeMastery.
 *
 * Uso (com o servidor de desenvolvimento PARADO): npm run demo:avancado [-- --recriar]
 */
import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { hashPassword } from "@/modules/auth/password";
import { recordAttempts } from "@/modules/questions/service";
import { recordEvidence, recomputeSkills } from "@/modules/mastery/service";
import { deriveFromExplanation } from "@/modules/mastery/evidence";
import { getCurriculum } from "@/modules/curriculum/service";
import { refreshRecommendations } from "@/modules/adaptive-engine/service";
import { awardXp, checkAchievements } from "@/modules/gamification/service";
import { MIN_EVIDENCE, type Difficulty } from "@/config/pedagogy";
import type { Alternative } from "@/modules/questions/rules";

const EMAIL = "avancado@nexo.local";
const PASSWORD = "Nexo@avancado2026";
const DAY = 86_400_000;

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(2027);
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
const shuffle = <T,>(xs: T[]) => xs.map((x) => [rand(), x] as const).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
const at = (daysAgo: number, hour: number) => {
  const d = new Date(Date.now() - daysAgo * DAY);
  d.setHours(hour, Math.floor(rand() * 60), 0, 0);
  return d;
};

async function main() {
  if (env.NEXO_ENV === "producao" || (process.env.AUTH_PROVIDER ?? "local") !== "local") throw new Error("Perfil de demonstração só existe no ambiente local.");
  const db = await getDb();
  const [exists] = await db.select().from(schema.localCredentials).where(eq(schema.localCredentials.email, EMAIL));
  if (exists && !process.argv.includes("--recriar")) {
    console.log(`Perfil já existe: ${EMAIL} / ${PASSWORD} (use -- --recriar para gerar de novo)`);
    process.exit(0);
  }
  if (exists) {
    await db.delete(schema.profiles).where(eq(schema.profiles.id, exists.userId)); // cascata nos dados do usuário
    console.log("→ perfil anterior removido");
  }

  /* usuário */
  const userId = randomUUID();
  await db.insert(schema.profiles).values({ id: userId, name: "Estudante Avançado (demonstração)", displayName: "Avançado Demo", email: EMAIL, birthDate: "2007-08-20", enemTargetYear: 2027, foreignLanguage: "ingles" });
  await db.insert(schema.preferences).values({ userId, rankingOptIn: true });
  await db.insert(schema.roles).values({ userId, role: "estudante" });
  await db.insert(schema.localCredentials).values({ userId, email: EMAIL, passwordHash: await hashPassword(PASSWORD), emailVerifiedAt: new Date() });
  await db.insert(schema.legalAcceptances).values([{ userId, documentKind: "termos", version: "0.1-rascunho" }, { userId, documentKind: "privacidade", version: "0.1-rascunho" }]);

  /* questões publicadas por habilidade principal */
  const tree = await getCurriculum();
  const rows = await db
    .select({ qid: schema.questions.id, skillId: schema.questionClassifications.skillId, key: schema.questions.answerKey, alts: schema.questions.alternatives, lang: schema.questions.language })
    .from(schema.questions)
    .innerJoin(schema.questionClassifications, and(eq(schema.questionClassifications.questionId, schema.questions.id), eq(schema.questionClassifications.role, "principal")))
    .where(and(eq(schema.questions.status, "publicado"), eq(schema.questions.annulled, false)));
  const bySkill = new Map<string, typeof rows>();
  for (const r of rows) {
    if (r.lang && r.lang !== "ingles") continue;
    if (!tree.bySkill.has(r.skillId)) continue;
    bySkill.set(r.skillId, [...(bySkill.get(r.skillId) ?? []), r]);
  }
  const need = (skillId: string) => MIN_EVIDENCE[tree.bySkill.get(skillId)!.relevance].total + 2;
  const eligible = shuffle([...bySkill.keys()].filter((s) => bySkill.get(s)!.length >= need(s)));
  const chosen = eligible.slice(0, 80);

  /* plano de estudo: 3 blocos por habilidade (aprendizagem, prática, retenção ≥7 dias depois) */
  type Ev = { when: Date; qid: string; selected: string; timeMs: number };
  const events: Ev[] = [];
  const accuracy = new Map<string, number>();
  for (const [i, skillId] of chosen.entries()) {
    const acc = i < chosen.length * 0.55 ? 0.93 : i < chosen.length * 0.85 ? 0.8 : 0.55;
    accuracy.set(skillId, acc);
    const qs = shuffle(bySkill.get(skillId)!).slice(0, need(skillId));
    const start = 20 + Math.floor(rand() * 36); // começou entre 20 e 55 dias atrás
    const blocks = [start, start - 2 - Math.floor(rand() * 3), Math.max(1, start - 9 - Math.floor(rand() * 6))];
    const cut = [Math.ceil(qs.length * 0.45), Math.ceil(qs.length * 0.8), qs.length];
    let k = 0;
    for (const [b, daysAgo] of blocks.entries()) {
      const hour = 9 + Math.floor(rand() * 12);
      for (; k < cut[b]; k++) {
        const q = qs[k];
        const correct = rand() < acc;
        const wrong = (q.alts as Alternative[]).map((a) => a.letter).filter((l) => l !== q.key);
        events.push({ when: new Date(at(daysAgo, hour).getTime() + k * 150_000), qid: q.qid, selected: correct ? q.key : pick(wrong), timeMs: 60_000 + Math.floor(rand() * 180_000) });
      }
    }
  }
  events.sort((a, b) => a.when.getTime() - b.when.getTime());
  console.log(`→ ${chosen.length} habilidades, ${events.length} respostas simuladas em ~8 semanas`);

  let done = 0;
  for (const e of events) {
    await recordAttempts(userId, [{ questionId: e.qid, selected: e.selected, timeMs: e.timeMs }], "avulsa", null, e.when);
    if (++done % 200 === 0) console.log(`  ${done}/${events.length}`);
  }

  /* explicações ativas (compreensão) nas habilidades com atividade conceitual publicada */
  const acts = await db.select().from(schema.conceptualActivities).where(eq(schema.conceptualActivities.status, "publicado"));
  const expSkills = new Set<string>();
  for (const a of acts) {
    const when = at(3 + Math.floor(rand() * 20), 19);
    const score = (rand() < 0.75 ? 3 : 2) as 2 | 3;
    const [attempt] = await db.insert(schema.explanationAttempts).values({
      userId, activityId: a.id, status: "avaliada", score, requestId: `demo:${a.id}`, createdAt: when,
      answer: "Explicação registrada pelo perfil de demonstração (dados simulados para visualização).",
      feedback: { score, demonstracao: true, summary: "Avaliação simulada do perfil de demonstração.", strengths: [], gaps: [] },
    }).returning();
    await recordEvidence(userId, [deriveFromExplanation({ attemptId: attempt.id, skillId: a.skillId, score, occurredAt: when })]);
    await awardXp(userId, "explicacao_ativa", `exp:${attempt.id}`, when);
    expSkills.add(a.skillId);
  }
  // as habilidades das atividades também recebem prática, para poderem consolidar
  for (const skillId of expSkills) {
    if (chosen.includes(skillId)) continue;
    const qs = shuffle(bySkill.get(skillId) ?? []).slice(0, need(skillId));
    for (const [k, q] of qs.entries()) {
      const daysAgo = k < qs.length * 0.6 ? 30 : 12;
      const wrong = (q.alts as Alternative[]).map((x) => x.letter).filter((l) => l !== q.key);
      await recordAttempts(userId, [{ questionId: q.qid, selected: rand() < 0.9 ? q.key : pick(wrong), timeMs: 90_000 }], "avulsa", null, new Date(at(daysAgo, 15).getTime() + k * 120_000));
    }
  }

  /* ajuste de demonstração: faixas de dificuldade nas evidências R deste usuário (ver cabeçalho) */
  const PATTERN: Difficulty[] = ["facil", "facil", "media", "dificil", "facil", "media", "facil", "dificil", "media", "facil"];
  const evs = await db.select().from(schema.learningEvidence).where(and(eq(schema.learningEvidence.userId, userId), eq(schema.learningEvidence.dimension, "R")));
  const touched = [...new Set(evs.map((e) => e.skillId))];
  for (const skillId of touched) {
    const list = evs.filter((e) => e.skillId === skillId).sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
    for (const [i, e] of list.entries()) {
      await db.update(schema.learningEvidence).set({ difficulty: PATTERN[i % PATTERN.length] }).where(eq(schema.learningEvidence.id, e.id));
    }
  }
  await recomputeSkills(userId, touched);

  /* sequência de estudo: algumas questões por dia nas últimas 2 semanas, incluindo hoje */
  const answered = new Set(events.map((e) => e.qid));
  const pool = shuffle(rows.filter((r) => !answered.has(r.qid) && (!r.lang || r.lang === "ingles")));
  let p = 0;
  for (let daysAgo = 13; daysAgo >= 0; daysAgo--) {
    for (let k = 0; k < 5 && p < pool.length; k++, p++) {
      const q = pool[p];
      const wrong = (q.alts as Alternative[]).map((x) => x.letter).filter((l) => l !== q.key);
      const when = daysAgo === 0 ? new Date(Date.now() - (5 - k) * 600_000) : new Date(at(daysAgo, 18).getTime() + k * 180_000);
      await recordAttempts(userId, [{ questionId: q.qid, selected: rand() < 0.85 ? q.key : pick(wrong), timeMs: 100_000 }], "avulsa", null, when);
    }
  }

  /*
   * Evidências de DEMONSTRAÇÃO (sourceKind "demonstracao") no restante do currículo, para o painel
   * mostrar um estudante avançado. O acervo atual só sustenta ~60 habilidades com prática real e
   * compreensão só vem das 14 atividades conceituais. Passam pelo mesmo cálculo de domínio.
   */
  const practiced = new Set(touched);
  const targets = shuffle(tree.eligibleSkillIds);
  const tiers: Array<{ name: string; share: number; acc: number; c: number[]; t: number; m: number }> = [
    { name: "consolidar", share: 0.5, acc: 0.95, c: [100, 75], t: 3, m: 2 },
    { name: "provisorio", share: 0.2, acc: 0.86, c: [], t: 3, m: 0 },
    { name: "aprendendo", share: 0.12, acc: 0.5, c: [40], t: 0, m: 0 },
  ];
  let cursor = 0;
  const demoCount: Record<string, number> = {};
  for (const tier of tiers) {
    const n = Math.round(targets.length * tier.share);
    for (const skillId of targets.slice(cursor, cursor + n)) {
      const node = tree.bySkill.get(skillId)!;
      const items: Parameters<typeof recordEvidence>[1] = [];
      const base = 10 + Math.floor(rand() * 40);
      const add = (dimension: "R" | "C" | "T" | "M", value: number, daysAgo: number, i: number, difficulty: Difficulty | null) =>
        items.push({ skillId, dimension, value, difficulty, strength: 1, independent: true, sourceKind: "demonstracao", sourceId: randomUUID(), dedupeKey: `demo:${skillId}:${dimension}:${i}`, occurredAt: at(daysAgo, 16) });
      const rCount = practiced.has(skillId) && tier.name !== "consolidar" ? 0 : MIN_EVIDENCE[node.relevance].total + 1;
      for (let i = 0; i < rCount; i++) add("R", rand() < tier.acc ? 1 : 0, base - Math.floor(i / 6), i, PATTERN[i % PATTERN.length]);
      for (let i = 0; i < tier.t; i++) add("T", rand() < tier.acc ? 1 : 0, base - 3, i, null);
      tier.c.forEach((v, i) => add("C", v, base - 4, i, null));
      for (let i = 0; i < tier.m; i++) add("M", 1, Math.max(0, base - 10 - i), i, null);
      if (items.length) await recordEvidence(userId, items);
      demoCount[tier.name] = (demoCount[tier.name] ?? 0) + 1;
    }
    cursor += n;
  }
  console.log(`→ evidências de demonstração: ${JSON.stringify(demoCount)}`);
  touched.push(...targets.slice(0, cursor).filter((s) => !practiced.has(s)));

  await checkAchievements(userId);
  await refreshRecommendations(userId);

  const m = await db.select().from(schema.skillMastery).where(and(eq(schema.skillMastery.userId, userId), inArray(schema.skillMastery.skillId, touched)));
  const states = m.reduce<Record<string, number>>((s, r) => ((s[r.state] = (s[r.state] ?? 0) + 1), s), {});
  const ds = m.map((r) => r.d).filter((d): d is number => d !== null);
  console.log(`→ habilidades avaliadas: ${m.length} · estados ${JSON.stringify(states)} · domínio médio ${(ds.reduce((a, b) => a + b, 0) / Math.max(1, ds.length)).toFixed(1)}%`);
  console.log(`✓ perfil pronto: ${EMAIL} / ${PASSWORD}`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
