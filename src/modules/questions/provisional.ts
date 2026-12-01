import "server-only";
/**
 * ACERVO PROVISÓRIO — decisão dos sócios (2026-12-01) que excepciona temporariamente a regra de
 * publicação (12.5, A.3 regra 8) para disponibilizar as provas importadas da API enem.dev:
 * - publica itens com gabarito e texto íntegro (sem imagem quebrada nem indício de erro de transcrição);
 * - classificação automática determinística (origin=automatica, confidence=inferida);
 * - selo visível "transcrição não revisada" e resolução "em produção" para o estudante;
 * - reversível: retirarAcervoProvisorio() devolve tudo à validação.
 * A curadoria normal (editor de questão) promove o item a "revisada".
 */
import { and, eq, inArray, isNull, like, or } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getCurriculum, invalidateCurriculumCache } from "@/modules/curriculum/service";
import { buildClassifier } from "./auto-classify";
import { ENEMDEV_SOURCE } from "./enem-import";
import { audit } from "@/modules/admin/audit";
import { ENEM_FORMAT } from "@/config/pedagogy";
import type { Alternative } from "./rules";

const BLOCKING = ["quebrada", "sem enunciado", "alternativa vazia", "alternativas fora", "transcrição"];

export async function provisionalStatus() {
  const db = await getDb();
  const [cfg] = await db.select().from(schema.appConfig).where(eq(schema.appConfig.key, "acervo_provisorio"));
  const rows = await db.select({ status: schema.questions.status, level: schema.questions.curationLevel, isSynthetic: schema.questions.isSyntheticSample }).from(schema.questions);
  const real = rows.filter((r) => !r.isSynthetic);
  return {
    amostraSinteticaAtiva: rows.some((r) => r.isSynthetic && r.status === "publicado"),
    config: (cfg?.value as { enabled?: boolean; decidedBy?: string; at?: string }) ?? null,
    publicadasProvisorias: real.filter((r) => r.status === "publicado" && r.level === "provisoria").length,
    publicadasRevisadas: real.filter((r) => r.status === "publicado" && r.level === "revisada").length,
    pendentes: real.filter((r) => r.status !== "publicado").length,
  };
}

export async function publishProvisionalAcervo(adminId: string | null) {
  const db = await getDb();
  await db.insert(schema.appConfig).values({ key: "acervo_provisorio", value: { enabled: true, decidedBy: adminId, at: new Date().toISOString(), note: "Exceção temporária à regra de publicação, decidida pelos sócios." }, updatedBy: adminId })
    .onConflictDoUpdate({ target: schema.appConfig.key, set: { value: { enabled: true, decidedBy: adminId, at: new Date().toISOString(), note: "Exceção temporária à regra de publicação, decidida pelos sócios." }, updatedAt: new Date() } });
  const [src] = await db.select().from(schema.contentSources).where(eq(schema.contentSources.title, ENEMDEV_SOURCE.title));
  if (!src) return { publicadas: 0, classificadas: 0, bloqueadas: 0, porConfianca: {}, provas: 0 };
  const tree = await getCurriculum();
  const classify = buildClassifier([...tree.bySkill.values()].map((n) => ({ skillId: n.skillId, slug: n.slug, name: n.name, topicName: n.topicName, disciplineSlug: n.disciplineSlug, areaCode: n.areaCode, relevance: n.relevance })));
  const candidates = await db.select().from(schema.questions).where(and(eq(schema.questions.sourceId, src.id), inArray(schema.questions.status, ["rascunho", "em_validacao"])));
  const transversal = await db.select().from(schema.skillTransversal);
  const report = { publicadas: 0, classificadas: 0, bloqueadas: 0, porConfianca: {} as Record<string, number>, provas: 0 };
  for (const q of candidates) {
    const issues = ((q.importIssues as string[] | null) ?? []);
    if (q.annulled || !/^[A-E]$/.test(q.answerKey) || issues.some((i) => BLOCKING.some((b) => i.includes(b)))) {
      report.bloqueadas += 1;
      continue;
    }
    const existing = await db.select().from(schema.questionClassifications).where(and(eq(schema.questionClassifications.questionId, q.id), eq(schema.questionClassifications.role, "principal")));
    if (!existing.length) {
      const text = [q.stem, q.command ?? "", ...(q.alternatives as Alternative[]).map((a) => a.text)].join(" ");
      const r = classify({ areaCode: q.areaCode, language: q.language, text });
      if (!r) {
        report.bloqueadas += 1;
        continue;
      }
      await db.insert(schema.questionClassifications).values({ questionId: q.id, skillId: r.skillId, role: "principal", confidence: "inferida", origin: "automatica", curriculumVersionId: tree.versionId });
      for (const t of transversal.filter((x) => x.skillId === r.skillId)) {
        await db.insert(schema.questionClassifications).values({ questionId: q.id, skillId: t.transversalSkillId, role: "transversal", confidence: "inferida", origin: "automatica", curriculumVersionId: tree.versionId });
      }
      report.classificadas += 1;
      report.porConfianca[r.confidence] = (report.porConfianca[r.confidence] ?? 0) + 1;
    }
    await db.update(schema.questions).set({ status: "publicado", curationLevel: "provisoria", updatedAt: new Date() }).where(eq(schema.questions.id, q.id));
    await db.insert(schema.contentReviews).values({ contentKind: "questao", contentId: q.id, action: "publicar_provisorio", checks: { acervoProvisorio: true }, notes: "Publicação provisória sem revisão humana (decisão dos sócios).", reviewerId: adminId ?? "00000000-0000-0000-0000-000000000000" });
    report.publicadas += 1;
  }
  report.provas = await buildOfficialExams();
  if (report.publicadas > 0) await setSyntheticSample(adminId, false); // banco passa a mostrar só ENEM real
  invalidateCurriculumCache();
  await audit(adminId, "acervo_provisorio_publicado", "questoes", src.id, report);
  return report;
}

/** devolve à validação tudo o que ainda é provisório (itens revisados permanecem publicados) */
export async function withdrawProvisionalAcervo(adminId: string | null) {
  const db = await getDb();
  const upd = await db.update(schema.questions).set({ status: "em_validacao", updatedAt: new Date() }).where(and(eq(schema.questions.status, "publicado"), eq(schema.questions.curationLevel, "provisoria"))).returning({ id: schema.questions.id });
  const exams = await db.select().from(schema.exams).where(eq(schema.exams.kind, "oficial"));
  let removed = 0;
  for (const e of exams) {
    if (!(e.config as { provisorio?: boolean }).provisorio) continue;
    const attempts = await db.select({ id: schema.examAttempts.id }).from(schema.examAttempts).where(eq(schema.examAttempts.examId, e.id)).limit(1);
    if (attempts.length) continue;
    await db.delete(schema.exams).where(eq(schema.exams.id, e.id));
    removed += 1;
  }
  await db.update(schema.appConfig).set({ value: { enabled: false, withdrawnBy: adminId, at: new Date().toISOString() }, updatedAt: new Date() }).where(eq(schema.appConfig.key, "acervo_provisorio"));
  await audit(adminId, "acervo_provisorio_retirado", "questoes", "-", { questoes: upd.length, provas: removed });
  return { questoes: upd.length, provasRemovidas: removed };
}

const LANG_LABEL: Record<string, string> = { ingles: "Inglês", espanhol: "Espanhol" };

/** provas oficiais anteriores na composição original (4.11, 5.9), uma por dia e idioma de LEM */
export async function buildOfficialExams(): Promise<number> {
  const db = await getDb();
  const qs = await db
    .select({ id: schema.questions.id, year: schema.questions.year, pos: schema.questions.coPosicao, day: schema.questions.applicationDay, area: schema.questions.areaCode, lang: schema.questions.language, level: schema.questions.curationLevel })
    .from(schema.questions)
    .where(and(eq(schema.questions.status, "publicado"), eq(schema.questions.isSyntheticSample, false), or(like(schema.questions.dedupeGroup, "enem:%"), isNull(schema.questions.dedupeGroup))));
  const existing = new Set((await db.select({ t: schema.exams.title }).from(schema.exams).where(eq(schema.exams.kind, "oficial"))).map((e) => e.t));
  let created = 0;
  const years = [...new Set(qs.map((q) => q.year))].sort();
  for (const year of years) {
    for (const day of [1, 2] as const) {
      const dayQs = qs.filter((q) => q.year === year && q.day === day && q.pos !== null);
      if (!dayQs.length) continue;
      const hasLC = dayQs.some((q) => q.area === "LC");
      const langs = [...new Set(dayQs.map((q) => q.lang).filter(Boolean))] as string[];
      const variants: Array<string | null> = hasLC && langs.length ? langs : [null];
      for (const lang of variants) {
        const title = `ENEM ${year} — ${day}º dia${lang ? ` (${LANG_LABEL[lang] ?? lang})` : ""}`;
        if (existing.has(title)) continue;
        const items = dayQs.filter((q) => !q.lang || q.lang === lang).sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0));
        if (items.length < 20) continue;
        const [exam] = await db.insert(schema.exams).values({
          kind: "oficial", title, year, editionType: "regular", day,
          durationMinutes: hasLC ? ENEM_FORMAT.day1.minutes : ENEM_FORMAT.day2.minutes,
          includesEssay: hasLC,
          config: { language: lang, provisorio: items.some((i) => i.level === "provisoria"), fonte: "enem.dev", itens: items.length, faltantes: Math.max(0, 90 - items.length), nota: "Composição a partir das questões publicadas; itens com imagem quebrada, anulados ou em revisão ficam fora." },
        }).returning();
        await db.insert(schema.examItems).values(items.map((it, i) => ({ examId: exam.id, position: i + 1, questionId: it.id, areaCode: it.area })));
        created += 1;
      }
    }
  }
  return created;
}

/** amostra sintética de desenvolvimento: desativada quando há acervo real (pode ser reativada) */
export async function setSyntheticSample(adminId: string | null, active: boolean) {
  const db = await getDb();
  const rows = await db.update(schema.questions).set({ status: active ? "publicado" : "desativado", updatedAt: new Date() }).where(eq(schema.questions.isSyntheticSample, true)).returning({ id: schema.questions.id });
  await audit(adminId, active ? "amostra_sintetica_ativada" : "amostra_sintetica_desativada", "questoes", "-", { total: rows.length });
  return { total: rows.length, status: active ? "publicado" : "desativado" };
}
