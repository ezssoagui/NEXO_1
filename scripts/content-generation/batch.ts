/**
 * Produção administrativa em lote (14.2): lista lacunas de acervo por subtópico e, com IA configurada,
 * cria RASCUNHOS de microaulas/atividades conceituais que seguem para validação humana (12.5).
 */
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { getCurriculum } from "@/modules/curriculum/service";
import { aiConfigured, callStructured } from "@/integrations/openai/client";
import { logAiUsage } from "@/modules/admin/ai";

const draftLesson = z.object({ title: z.string().min(10), bodyMd: z.string().min(400), minutes: z.number().int().min(3).max(30) });
const draftActivity = z.object({ kind: z.enum(["definicao", "comparacao", "causa_consequencia", "justificativa", "aplicacao"]), prompt: z.string().min(30), expectedPoints: z.array(z.string()).min(3).max(6) });

function arg(name: string, def?: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : def;
}

async function main() {
  const tipo = arg("tipo", "microaula") as "microaula" | "atividade";
  const relevancia = arg("relevancia");
  const disciplina = arg("disciplina");
  const limite = Number(arg("limite", "10"));
  const db = await getDb();
  const tree = await getCurriculum();
  const candidates = [...tree.bySkill.values()].filter((n) => (!relevancia || n.relevance === relevancia) && (!disciplina || n.disciplineSlug === disciplina));
  const gaps = [];
  for (const n of candidates) {
    const has = tipo === "microaula"
      ? (await db.select({ id: schema.lessons.id }).from(schema.lessons).where(and(eq(schema.lessons.subtopicId, n.id), eq(schema.lessons.kind, "microaula")))).length
      : (await db.select({ id: schema.conceptualActivities.id }).from(schema.conceptualActivities).where(eq(schema.conceptualActivities.skillId, n.skillId))).length;
    if (!has) gaps.push(n);
  }
  console.log(`Lacunas de ${tipo}: ${gaps.length} de ${candidates.length} subtópicos.`);
  if (!aiConfigured()) {
    gaps.slice(0, 50).forEach((g) => console.log(`- [${g.relevance}] ${g.disciplineName} › ${g.topicName} › ${g.name}`));
    console.log("OPENAI_API_KEY ausente: apenas listagem. Produza o acervo manualmente ou configure a IA.");
    process.exit(0);
  }
  const system = "Você produz material didático ORIGINAL para o ENEM em português do Brasil, preciso e no nível do exame. Não copie textos de terceiros. O material será revisado por humanos antes de publicar. Responda somente no JSON pedido.";
  for (const g of gaps.slice(0, limite)) {
    const depth = g.relevance === "alta" ? "com aprofundamento, exemplos e variações" : g.relevance === "media" ? "completo" : "essencial";
    if (tipo === "microaula") {
      const out = await callStructured({ feature: "geracao_admin", role: "mini", system, user: `Microaula (${depth}) em Markdown sobre: ${g.disciplineName} › ${g.topicName} › ${g.name}. Inclua um exemplo resolvido e como o ENEM costuma cobrar.`, schema: draftLesson, maxOutputTokens: 2500 });
      await logAiUsage({ userId: null, feature: "geracao_admin", outcome: out, promptVersion: "geracao-microaula-v1" });
      if (out.status === "ok") await db.insert(schema.lessons).values({ subtopicId: g.id, kind: "microaula", title: out.data.title, bodyMd: out.data.bodyMd, minutes: out.data.minutes, tier: "completo", status: "rascunho", rightsStatus: "proprio" });
    } else {
      const out = await callStructured({ feature: "geracao_admin", role: "mini", system, user: `Atividade de explicação ativa sobre ${g.name} (${g.disciplineName}). A pergunta não pode conter pistas da resposta.`, schema: draftActivity, maxOutputTokens: 800 });
      await logAiUsage({ userId: null, feature: "geracao_admin", outcome: out, promptVersion: "geracao-atividade-v1" });
      if (out.status === "ok") await db.insert(schema.conceptualActivities).values({ skillId: g.skillId, kind: out.data.kind, prompt: out.data.prompt, expectedPoints: out.data.expectedPoints, status: "rascunho", rightsStatus: "proprio" });
    }
    console.log(`✓ rascunho: ${g.name}`);
  }
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
