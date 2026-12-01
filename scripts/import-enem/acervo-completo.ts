/**
 * Monta o acervo completo do ENEM 2009–2023 de uma vez (decisão dos sócios — acervo provisório):
 * importa da API enem.dev, classifica automaticamente, publica com selo "transcrição não revisada",
 * monta as provas oficiais e desativa a amostra sintética.
 * Uso (com o servidor de desenvolvimento PARADO, pois o banco local é de um processo só):
 *   npm run acervo:completo
 */
import { importEnemDevYear } from "@/modules/questions/enem-import";
import { listEnemDevExams } from "@/integrations/enem-api/client";
import { publishProvisionalAcervo } from "@/modules/questions/provisional";

async function main() {
  const years = (await listEnemDevExams()).map((e) => e.year).sort();
  for (const y of years) {
    const r = await importEnemDevYear(null, y);
    console.log(`ENEM ${y}: ${r.inseridas} novas, ${r.jaExistentes} existentes`);
  }
  const p = await publishProvisionalAcervo(null);
  console.log(`Publicadas: ${p.publicadas} · classificadas: ${p.classificadas} ${JSON.stringify(p.porConfianca)} · retidas: ${p.bloqueadas} · provas oficiais: ${p.provas}`);
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
