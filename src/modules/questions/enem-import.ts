import "server-only";
/**
 * Importação via API enem.dev → banco do NEXO como RASCUNHO/EM VALIDAÇÃO (nunca publicado direto).
 * Idempotente pela chave enemdev:<ano>:<posição>:<idioma>. Publicação exige, no painel:
 * conferência com a prova oficial, classificação principal, resolução própria e direitos verificados (12.5).
 */
import { createHash } from "node:crypto";
import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { fetchEnemDevYear } from "@/integrations/enem-api/client";
import { mapEnemDevQuestion } from "./enem-dev";
import { audit } from "@/modules/admin/audit";

export const ENEMDEV_SOURCE = {
  title: "API enem.dev — transcrição comunitária das provas do ENEM (Inep)",
  url: "https://enem.dev",
  notes: "Fonte não oficial. Conferir cada item com a prova e o gabarito oficiais do Inep; textos e imagens de terceiros exigem verificação de direitos antes de publicar (13.9).",
};

export type ImportReport = { year: number; recebidas: number; inseridas: number; jaExistentes: number; conferenciaVisual: number; semGabarito: number; rotuloDivergente: number; porArea: Record<string, number> };

export async function importEnemDevYear(actorId: string | null, year: number): Promise<ImportReport> {
  const db = await getDb();
  const raw = await fetchEnemDevYear(year);
  const [src] = await db.select().from(schema.contentSources).where(eq(schema.contentSources.title, ENEMDEV_SOURCE.title));
  const sourceId = src?.id ?? (await db.insert(schema.contentSources).values({ title: ENEMDEV_SOURCE.title, kind: "api_comunitaria", url: ENEMDEV_SOURCE.url, rightsStatus: "pendente", notes: ENEMDEV_SOURCE.notes }).returning())[0].id;
  const payloadHash = createHash("sha256").update(JSON.stringify(raw)).digest("hex");
  const [batch] = await db.insert(schema.importBatches).values({ kind: "enem_api", source: `enem.dev/${year}`, status: "executando", checksum: payloadHash }).returning();
  const mapped = raw.map(mapEnemDevQuestion);
  const keys = mapped.map((m) => m.checksumKey);
  const existing = keys.length ? new Set((await db.select({ c: schema.questions.checksum }).from(schema.questions).where(inArray(schema.questions.checksum, keys))).map((r) => r.c)) : new Set<string>();
  const report: ImportReport = { year, recebidas: mapped.length, inseridas: 0, jaExistentes: 0, conferenciaVisual: 0, semGabarito: 0, rotuloDivergente: 0, porArea: {} };
  for (const m of mapped) {
    if (existing.has(m.checksumKey)) {
      report.jaExistentes += 1;
      // completa o registro de problemas de importações anteriores (usado pelo acervo provisório)
      await db.update(schema.questions).set({ importIssues: m.issues }).where(and(eq(schema.questions.checksum, m.checksumKey), isNull(schema.questions.importIssues)));
      // corrige área/dia de itens ainda não revisados se a regra de ordenação mudou
      await db.update(schema.questions).set({ areaCode: m.areaCode, applicationDay: m.applicationDay }).where(and(eq(schema.questions.checksum, m.checksumKey), ne(schema.questions.areaCode, m.areaCode), ne(schema.questions.curationLevel, "revisada")));
      continue;
    }
    if (m.needsVisualCheck) report.conferenciaVisual += 1;
    if (m.annulled) report.semGabarito += 1;
    if (m.labelDisagreement) report.rotuloDivergente += 1;
    report.porArea[m.areaCode] = (report.porArea[m.areaCode] ?? 0) + 1;
    await db.insert(schema.questions).values({
      year: m.year, editionType: "regular", applicationDay: m.applicationDay, coPosicao: m.position, areaCode: m.areaCode, language: m.language,
      stem: m.stem, command: m.command, alternatives: m.alternatives, images: m.images, answerKey: m.answerKey ?? "X", annulled: m.annulled,
      difficulty: "media", difficultySource: "pedagogica_provisoria", solution: null,
      dedupeGroup: `enem:${m.year}:${m.position}:${m.language ?? "-"}`, importBatchId: batch.id, checksum: m.checksumKey,
      status: m.needsVisualCheck || m.annulled ? "rascunho" : "em_validacao", rightsStatus: "pendente", sourceId, importIssues: m.issues,
    });
    report.inseridas += 1;
  }
  await db.update(schema.importBatches).set({ status: "concluido", report }).where(eq(schema.importBatches.id, batch.id));
  await audit(actorId, "importacao_enem_api", "ano", String(year), report);
  return report;
}
