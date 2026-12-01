/**
 * Carrega o staging (data/inep_staging/<ano>.jsonl) no banco como RASCUNHO ou EM_VALIDACAO.
 * Idempotente por (co_item, co_prova). Nunca publica: publicação exige validação no painel (12.5).
 * Uso: npm run import:enem -- --ano 2023 [--fonte "Prova ENEM 2023 - Inep"]
 */
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";

type Row = { co_item: number; co_prova: number; co_posicao: number; year: number; area: string; answer_key: string | null; official_skill: string | null; param_a: number | null; param_b: number | null; param_c: number | null; annulled: boolean; language: string | null; booklet_color: string | null; application_day: number | null; edition_type: string; stem: string | null; alternatives: Array<{ letter: string; text: string }>; needs_visual_check: boolean; difficulty: string | null };

async function main() {
  const args = process.argv.slice(2);
  const year = Number(args[args.indexOf("--ano") + 1]);
  const sourceTitle = args.includes("--fonte") ? args[args.indexOf("--fonte") + 1] : `Provas e microdados ENEM ${year} (Inep)`;
  const file = path.join(process.cwd(), "data", "inep_staging", `${year}.jsonl`);
  if (!year || !existsSync(file)) throw new Error(`Staging não encontrado: ${file}`);
  const rows = readFileSync(file, "utf-8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row);
  const db = await getDb();
  const [src] = await db.select().from(schema.contentSources).where(eq(schema.contentSources.title, sourceTitle));
  const sourceId = src?.id ?? (await db.insert(schema.contentSources).values({ title: sourceTitle, kind: "inep_prova", rightsStatus: "pendente", url: "https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem/provas-e-gabaritos", notes: "Verificar condições de uso de textos e imagens de terceiros antes de publicar (13.9)." }).returning())[0].id;
  const [batch] = await db.insert(schema.importBatches).values({ kind: "enem_itens", source: file, status: "executando", checksum: createHash("sha256").update(readFileSync(file)).digest("hex") }).returning();
  const report = { inseridos: 0, atualizados: 0, ignorados_sem_texto: 0, conferencia_visual: 0 };
  for (const r of rows) {
    if (!r.stem || r.alternatives.length !== 5 || !r.answer_key) { report.ignorados_sem_texto++; continue; }
    const status = r.needs_visual_check ? "rascunho" : "em_validacao";
    if (r.needs_visual_check) report.conferencia_visual++;
    const values = {
      coItem: r.co_item, coProva: r.co_prova, coPosicao: r.co_posicao, year: r.year, editionType: r.edition_type, applicationDay: r.application_day, bookletColor: r.booklet_color,
      areaCode: r.area, language: r.language, stem: r.stem, alternatives: r.alternatives, answerKey: r.answer_key, paramA: r.param_a, paramB: r.param_b, paramC: r.param_c,
      difficulty: r.difficulty ?? "media", difficultySource: r.difficulty ? "oficial_param_b" : "pedagogica_provisoria", annulled: r.annulled, dedupeGroup: `co_item:${r.co_item}`,
      importBatchId: batch.id, checksum: createHash("sha256").update(JSON.stringify([r.stem, r.alternatives, r.answer_key])).digest("hex"), sourceId, rightsStatus: "pendente",
    };
    const [existing] = await db.select({ id: schema.questions.id, status: schema.questions.status, checksum: schema.questions.checksum, version: schema.questions.version }).from(schema.questions).where(and(eq(schema.questions.coItem, r.co_item), eq(schema.questions.coProva, r.co_prova)));
    if (!existing) {
      await db.insert(schema.questions).values({ ...values, status });
      report.inseridos++;
    } else if (existing.checksum !== values.checksum) {
      // item atualizado/anulado na fonte: nova versão volta à validação, histórico preservado
      await db.insert(schema.questionRevisions).values({ questionId: existing.id, version: existing.version, snapshot: { checksum: existing.checksum }, reason: "atualização da fonte oficial" });
      await db.update(schema.questions).set({ ...values, status: "em_validacao", version: existing.version + 1, updatedAt: new Date() }).where(eq(schema.questions.id, existing.id));
      report.atualizados++;
    }
  }
  await db.update(schema.importBatches).set({ status: "concluido", report }).where(eq(schema.importBatches.id, batch.id));
  console.log(JSON.stringify(report));
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
