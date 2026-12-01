/**
 * Importa questões do ENEM pela API pública enem.dev (transcrição comunitária, 2009–2023) como
 * rascunho/em validação. Uso: npm run import:enem-api -- --ano 2023   |   --todos
 * Nada é publicado: siga a curadoria em Admin → Conteúdos.
 */
import { importEnemDevYear } from "@/modules/questions/enem-import";
import { listEnemDevExams } from "@/integrations/enem-api/client";

async function main() {
  const args = process.argv.slice(2);
  const years = args.includes("--todos") ? (await listEnemDevExams()).map((e) => e.year).sort() : [Number(args[args.indexOf("--ano") + 1])];
  if (!years.length || years.some((y) => !Number.isInteger(y))) throw new Error("Use --ano <ano> ou --todos");
  for (const y of years) {
    const r = await importEnemDevYear(null, y);
    console.log(`ENEM ${y}: ${r.inseridas} novas, ${r.jaExistentes} existentes, ${r.conferenciaVisual} p/ conferência visual, ${r.semGabarito} sem gabarito, ${r.rotuloDivergente} rótulos corrigidos`);
  }
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
