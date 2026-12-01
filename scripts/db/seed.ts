/**
 * Seed idempotente: currículo v1, matriz Inep, acervo de desenvolvimento e usuários locais.
 * Uso: npm run db:seed   (executa com a condição "react-server" para módulos server-only)
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { hashPassword } from "@/modules/auth/password";
import { COMPETENCIES, RUBRIC_SOURCE } from "@/modules/essays/rubric";
import { SEED_QUESTIONS } from "../../data/seed/questions";
import { SEED_LESSONS, SEED_ACTIVITIES, SEED_CARDS, OFFICIAL_THEMES, UNPUBLISHED_THEMES, SEED_EXERCISES, SEED_REPERTOIRES, LEGAL_DRAFTS } from "../../data/seed/content";

type Curriculum = {
  version: string;
  transversal_skills: Array<{ slug: string; name: string; description: string }>;
  connections: Array<{ from: string; to: string; kind: string }>;
  areas: Array<{ code: string; slug: string; name: string; disciplines: Array<{ slug: string; name: string; topics: Array<{ slug: string; name: string; incidence_ref?: object; official_skills?: Array<{ code: string; confidence: string; origin: string }>; subtopics: Array<{ slug: string; name: string; relevance: string; relevance_status: string; relevance_source: object; relevance_note?: string; transversal: string[] }> }> }> }>;
};
type Matrix = { version: string; areas: Array<{ code: string; competencies: Array<{ code: string; description: string; skills: Array<{ code: string; description: string }> }> }> };

const root = process.cwd();
const curriculum = JSON.parse(readFileSync(path.join(root, "data/curriculum/curriculo_v1.json"), "utf-8")) as Curriculum;
const matrix = JSON.parse(readFileSync(path.join(root, "data/matriz/matriz_inep.json"), "utf-8")) as Matrix;

async function main() {
  const db = await getDb();
  console.log("→ banco conectado e migrado");

  /* fontes */
  const sourceIds: Record<string, string> = {};
  for (const s of [
    { key: "proprio", title: "Acervo próprio NEXO", kind: "proprio", rightsStatus: "proprio" },
    { key: "sintetico", title: "Amostra sintética de desenvolvimento (não oficial)", kind: "sintetico_dev", rightsStatus: "proprio" },
    { key: "matriz", title: "Matriz de Referência ENEM (Inep)", kind: "inep_matriz", rightsStatus: "publico_oficial", url: "https://download.inep.gov.br/download/enem/matriz_referencia.pdf" },
    { key: "cartilha", title: RUBRIC_SOURCE.title, kind: "inep_cartilha", rightsStatus: "publico_oficial" },
    { key: "temas", title: "Temas oficiais de redação do ENEM (títulos)", kind: "inep_prova", rightsStatus: "publico_oficial" },
  ]) {
    const [existing] = await db.select().from(schema.contentSources).where(eq(schema.contentSources.title, s.title));
    sourceIds[s.key] = existing?.id ?? (await db.insert(schema.contentSources).values({ title: s.title, kind: s.kind, rightsStatus: s.rightsStatus, url: s.url }).returning())[0].id;
  }

  /* matriz oficial */
  for (const a of matrix.areas) for (const c of a.competencies) for (const h of c.skills) {
    await db.insert(schema.officialSkills).values({ code: h.code, areaCode: a.code, competencyCode: c.code, competencyDescription: c.description, description: h.description, matrixVersion: matrix.version }).onConflictDoNothing();
  }
  console.log("→ matriz Inep: habilidades oficiais carregadas");

  /* currículo */
  let [version] = await db.select().from(schema.curriculumVersions).where(eq(schema.curriculumVersions.version, curriculum.version));
  const subSkill = new Map<string, string>(); // "disc::nome" e slug -> skillId
  const subId = new Map<string, string>();
  if (!version) {
    [version] = await db.insert(schema.curriculumVersions).values({ version: curriculum.version, status: "publicado", publishedAt: new Date(), notes: "Currículo v1: Checklist 160+, Matriz Inep e dossiê 2025. Pendente de validação dos sócios." }).returning();
    const transversalIds = new Map<string, string>();
    for (const t of curriculum.transversal_skills) {
      const [sk] = await db.insert(schema.skills).values({ slug: `transversal--${t.slug}`, name: t.name, kind: "transversal", curriculumVersionId: version.id, eligibleForMastery: false }).returning();
      transversalIds.set(t.slug, sk.id);
    }
    let ap = 0;
    for (const a of curriculum.areas) {
      const [area] = await db.insert(schema.areas).values({ code: a.code, slug: a.slug, name: a.name, position: ap++, curriculumVersionId: version.id }).returning();
      let dp = 0;
      for (const d of a.disciplines) {
        const [disc] = await db.insert(schema.disciplines).values({ areaId: area.id, slug: d.slug, name: d.name, position: dp++ }).returning();
        let tp = 0;
        for (const t of d.topics) {
          const [topic] = await db.insert(schema.topics).values({ disciplineId: disc.id, slug: t.slug, name: t.name, position: tp++, incidenceRef: t.incidence_ref ?? null }).returning();
          for (const o of t.official_skills ?? []) await db.insert(schema.topicOfficialSkills).values({ topicId: topic.id, officialCode: o.code, confidence: o.confidence, origin: o.origin }).onConflictDoNothing();
          let sp = 0;
          for (const s of t.subtopics) {
            const [sub] = await db.insert(schema.subtopics).values({ topicId: topic.id, slug: s.slug, name: s.name, position: sp++, relevance: s.relevance, relevanceStatus: s.relevance_status, relevanceSource: s.relevance_source, relevanceNote: s.relevance_note ?? null }).returning();
            const [sk] = await db.insert(schema.skills).values({ subtopicId: sub.id, slug: s.slug, name: s.name, kind: "subtopico", curriculumVersionId: version.id }).returning();
            for (const tr of s.transversal) if (transversalIds.has(tr)) await db.insert(schema.skillTransversal).values({ skillId: sk.id, transversalSkillId: transversalIds.get(tr)! }).onConflictDoNothing();
          }
        }
      }
    }
    const allSkills = await db.select().from(schema.skills).where(eq(schema.skills.curriculumVersionId, version.id));
    const bySlug = new Map(allSkills.map((s) => [s.slug, s.id]));
    for (const c of curriculum.connections) {
      const f = bySlug.get(c.from), t = bySlug.get(c.to);
      if (f && t) await db.insert(schema.skillConnections).values({ fromSkillId: f, toSkillId: t, kind: c.kind }).onConflictDoNothing();
    }
    console.log(`→ currículo ${curriculum.version} criado (${allSkills.filter((s) => s.kind === "subtopico").length} subtópicos)`);
  } else console.log("→ currículo já existente");

  const rows = await db
    .select({ skillId: schema.skills.id, subId: schema.subtopics.id, name: schema.subtopics.name, slug: schema.subtopics.slug, disc: schema.disciplines.slug })
    .from(schema.skills)
    .innerJoin(schema.subtopics, eq(schema.subtopics.id, schema.skills.subtopicId))
    .innerJoin(schema.topics, eq(schema.topics.id, schema.subtopics.topicId))
    .innerJoin(schema.disciplines, eq(schema.disciplines.id, schema.topics.disciplineId))
    .where(eq(schema.skills.curriculumVersionId, version.id));
  for (const r of rows) {
    subSkill.set(`${r.disc}::${r.name}`, r.skillId);
    subId.set(`${r.disc}::${r.name}`, r.subId);
  }
  const resolve = (key: string, map: Map<string, string>) => {
    if (map.has(key)) return map.get(key)!;
    const hit = [...map.keys()].find((k) => k.startsWith(key));
    if (!hit) throw new Error(`Subtópico não encontrado no currículo: ${key}`);
    return map.get(hit)!;
  };
  const transversal = await db.select().from(schema.skillTransversal);

  /* questões sintéticas */
  for (const q of SEED_QUESTIONS) {
    const checksum = `seed:${q.ref}`;
    const [exists] = await db.select({ id: schema.questions.id }).from(schema.questions).where(eq(schema.questions.checksum, checksum));
    if (exists) continue;
    const letters = ["A", "B", "C", "D", "E"];
    const [row] = await db.insert(schema.questions).values({
      year: 2026, editionType: "amostra_sintetica", areaCode: q.area, language: q.language ?? null, stem: q.stem, supportText: q.support ?? null, supportSource: q.supportSource ?? null,
      alternatives: q.alternatives.map((t, i) => ({ letter: letters[i], text: t })), answerKey: q.key, difficulty: q.difficulty, difficultySource: "pedagogica_provisoria",
      solution: q.solution, cpeKey: q.cpe ?? null, checksum, status: "publicado", rightsStatus: "proprio", isSyntheticSample: true, sourceId: sourceIds.sintetico, validatedAt: new Date(),
    }).returning();
    const skillId = resolve(q.subtopic, subSkill);
    await db.insert(schema.questionClassifications).values({ questionId: row.id, skillId, role: "principal", officialSkillCode: q.official ?? null, confidence: "validada", origin: "humana", curriculumVersionId: version.id, validatedAt: new Date() });
    for (const t of transversal.filter((x) => x.skillId === skillId)) {
      await db.insert(schema.questionClassifications).values({ questionId: row.id, skillId: t.transversalSkillId, role: "transversal", confidence: "inferida", origin: "humana", curriculumVersionId: version.id });
    }
  }
  console.log(`→ ${SEED_QUESTIONS.length} questões de amostra sintética`);

  /* aulas */
  for (const [i, l] of SEED_LESSONS.entries()) {
    const sid = resolve(l.subtopic, subId);
    const [exists] = await db.select({ id: schema.lessons.id }).from(schema.lessons).where(and(eq(schema.lessons.subtopicId, sid), eq(schema.lessons.title, l.title)));
    if (exists) continue;
    await db.insert(schema.lessons).values({ subtopicId: sid, kind: l.kind, title: l.title, bodyMd: l.body, minutes: l.minutes, tier: l.tier, position: i, status: "publicado", rightsStatus: "proprio", sourceId: sourceIds.proprio, validatedAt: new Date() });
  }
  for (const a of SEED_ACTIVITIES) {
    const skillId = resolve(a.subtopic, subSkill);
    const [exists] = await db.select({ id: schema.conceptualActivities.id }).from(schema.conceptualActivities).where(eq(schema.conceptualActivities.prompt, a.prompt));
    if (!exists) await db.insert(schema.conceptualActivities).values({ skillId, kind: a.kind, prompt: a.prompt, expectedPoints: a.expected, status: "publicado", rightsStatus: "proprio", sourceId: sourceIds.proprio, validatedAt: new Date() });
  }
  console.log("→ aulas e atividades conceituais");

  /* flashcards */
  const deckIds = new Map<string, string>();
  for (const c of SEED_CARDS) {
    if (!deckIds.has(c.deck)) {
      const [d] = await db.select().from(schema.decks).where(eq(schema.decks.title, c.deck));
      deckIds.set(c.deck, d?.id ?? (await db.insert(schema.decks).values({ title: c.deck, kind: "curricular", disciplineSlug: c.discipline, status: "publicado", rightsStatus: "proprio", sourceId: sourceIds.proprio }).returning())[0].id);
    }
    const deckId = deckIds.get(c.deck)!;
    const [exists] = await db.select({ id: schema.flashcards.id }).from(schema.flashcards).where(and(eq(schema.flashcards.deckId, deckId), eq(schema.flashcards.front, c.front)));
    if (!exists) await db.insert(schema.flashcards).values({ deckId, front: c.front, back: c.back, skillId: c.subtopic ? resolve(c.subtopic, subSkill) : null });
  }
  console.log("→ baralhos de flashcards");

  /* redação */
  for (const t of OFFICIAL_THEMES) {
    const [exists] = await db.select({ id: schema.essayThemes.id }).from(schema.essayThemes).where(eq(schema.essayThemes.title, t.title));
    if (!exists) await db.insert(schema.essayThemes).values({ title: t.title, kind: "oficial", year: t.year, editionType: t.edition ?? "regular", criteria: "Critérios oficiais da Cartilha do Participante. Textos motivadores oficiais disponíveis na prova original (Inep).", status: "publicado", rightsStatus: "publico_oficial", sourceId: sourceIds.temas });
  }
  for (const t of UNPUBLISHED_THEMES) {
    const [exists] = await db.select({ id: schema.essayThemes.id }).from(schema.essayThemes).where(eq(schema.essayThemes.title, t.title));
    if (!exists) await db.insert(schema.essayThemes).values({ title: t.title, kind: "inedito", axis: t.axis, motivatingTexts: t.texts.map((x) => ({ ...x, source: "Texto elaborado pela equipe NEXO" })), criteria: "Critérios oficiais da Cartilha do Participante.", status: "publicado", rightsStatus: "proprio", sourceId: sourceIds.proprio });
  }
  for (const e of SEED_EXERCISES) {
    const [exists] = await db.select({ id: schema.essayExercises.id }).from(schema.essayExercises).where(eq(schema.essayExercises.title, e.title));
    if (!exists) await db.insert(schema.essayExercises).values({ ...e, status: "publicado", rightsStatus: "proprio", sourceId: sourceIds.proprio });
  }
  for (const r of SEED_REPERTOIRES) {
    const [exists] = await db.select({ id: schema.repertoires.id }).from(schema.repertoires).where(eq(schema.repertoires.title, r.title));
    if (!exists) await db.insert(schema.repertoires).values({ title: r.title, concept: r.concept, sourceRef: r.source, context: r.context, applications: r.applications, axes: r.axes, status: "publicado", rightsStatus: "proprio", sourceId: sourceIds.proprio });
  }
  // RAG: critérios oficiais por competência (documento público); exemplos só com autorização (6.3)
  for (const c of COMPETENCIES) {
    const content = `C${c.n} — ${c.title}. Foco: ${c.focus.join("; ")}. Níveis: ${Object.entries(c.levels).map(([s, d]) => `${s}: ${d}`).join(" | ")}`;
    const [exists] = await db.select({ id: schema.ragDocuments.id }).from(schema.ragDocuments).where(and(eq(schema.ragDocuments.kind, "rubrica"), eq(schema.ragDocuments.competency, c.n)));
    if (!exists) await db.insert(schema.ragDocuments).values({ kind: "rubrica", competency: c.n, content, metadata: { source: RUBRIC_SOURCE }, rightsStatus: "publico_oficial", allowedForRag: true });
  }
  console.log("→ temas, exercícios, repertórios e rubrica para RAG");

  for (const d of LEGAL_DRAFTS) {
    await db.insert(schema.legalDocuments).values({ kind: d.kind, version: "0.1-rascunho", contentMd: `# ${d.title}\n\n${d.body}`, publishedAt: new Date() }).onConflictDoNothing();
  }
  for (const [key, value] of Object.entries({ twin_generation_enabled: { enabled: false, note: "Gêmeas só sob demanda e com orçamento administrativo (5.5)" }, fx_brl_per_usd: { value: 6, note: "Premissa histórica (11.6); não é cotação" }, last_backup: { at: null, ok: null, note: "Atualizado pela rotina externa de backup (13.5)" } })) {
    await db.insert(schema.appConfig).values({ key, value }).onConflictDoNothing();
  }

  /* usuários locais (somente desenvolvimento) */
  if ((process.env.AUTH_PROVIDER ?? "local") === "local") {
    const users = [
      { email: process.env.NEXO_ADMIN_EMAIL ?? "admin@nexo.local", name: "Administração NEXO", password: "Nexo@admin2026", admin: true },
      { email: "estudante@nexo.local", name: "Estudante Demonstração", password: "Nexo@estudo2026", admin: false },
    ];
    for (const u of users) {
      const [exists] = await db.select().from(schema.localCredentials).where(eq(schema.localCredentials.email, u.email));
      if (exists) continue;
      const id = randomUUID();
      await db.insert(schema.profiles).values({ id, name: u.name, displayName: u.admin ? "Admin" : "Estudante Demo", email: u.email, birthDate: "2007-03-15", enemTargetYear: 2027, foreignLanguage: "ingles" });
      await db.insert(schema.preferences).values({ userId: id, rankingOptIn: !u.admin });
      await db.insert(schema.roles).values({ userId: id, role: "estudante" });
      if (u.admin) await db.insert(schema.roles).values({ userId: id, role: "admin" });
      await db.insert(schema.localCredentials).values({ userId: id, email: u.email, passwordHash: await hashPassword(u.password), emailVerifiedAt: new Date() });
      await db.insert(schema.legalAcceptances).values([{ userId: id, documentKind: "termos", version: "0.1-rascunho" }, { userId: id, documentKind: "privacidade", version: "0.1-rascunho" }]);
      console.log(`→ usuário local: ${u.email} / ${u.password}${u.admin ? " (admin — MFA obrigatório no primeiro acesso)" : ""}`);
    }
  }
  console.log("✓ seed concluído");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
