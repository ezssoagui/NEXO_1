/**
 * Benchmark do corretor de redação (6.3, 7.5, 15.12): compara a nota estimada pela IA com notas humanas
 * conhecidas usando o critério de discrepância do Inep (>100 no total ou >80 numa competência).
 * Conjunto de avaliação SEPARADO dos exemplos de RAG. Dados privados ficam em data/private/ (fora do Git)
 * e só podem ser enviados ao fornecedor de IA com autorização específica (síntese FONTES_PRIVADAS).
 *
 * Formato (JSONL): {"id":"ufes-01","theme":"...","text":"...","human":[180,200,180,180,200],"source":"...","authorized_for_api":true}
 * Uso: npm run benchmark:redacao -- data/private/essay-benchmark/ufes2026.jsonl
 */
import { readFileSync } from "node:fs";
import { callStructured } from "@/integrations/openai/client";
import { activePrompt } from "@/integrations/openai/prompts";
import { COMPETENCIES } from "@/modules/essays/rubric";
import { checkEvaluation, discrepancy, essayEvaluationSchema } from "@/modules/essays/validation";
import { redactPII } from "@/integrations/openai/privacy";

type Sample = { id: string; theme: string; text: string; human: number[]; authorized_for_api?: boolean };

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("Informe o arquivo JSONL do conjunto de avaliação.");
  const samples = readFileSync(file, "utf-8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Sample);
  const prompt = activePrompt("redacao");
  const rubric = COMPETENCIES.map((c) => `C${c.n} — ${c.title}\n${Object.entries(c.levels).map(([s, d]) => `  ${s}: ${d}`).join("\n")}`).join("\n\n");
  const results: Array<{ id: string; ai: number[]; human: number[]; discrepant: boolean; totalDiff: number; maxCompDiff: number }> = [];
  for (const s of samples) {
    if (!s.authorized_for_api) {
      console.log(`- ${s.id}: ignorada (sem autorização para envio à API)`);
      continue;
    }
    const text = redactPII(s.text);
    const out = await callStructured({ feature: "benchmark_redacao", role: "redacao", system: prompt.system, user: `CRITÉRIOS OFICIAIS:\n${rubric}\n\nTEMA: ${s.theme}\n\nTEXTO:\n"""\n${text}\n"""`, schema: essayEvaluationSchema, maxOutputTokens: 4000, semanticCheck: (ev) => checkEvaluation(ev, text).errors });
    if (out.status !== "ok") {
      console.log(`- ${s.id}: ${out.status}`);
      continue;
    }
    const ai = [...out.data.competencies].sort((a, b) => a.n - b.n).map((c) => c.score);
    const d = discrepancy(ai, s.human);
    results.push({ id: s.id, ai, human: s.human, ...d });
    console.log(`- ${s.id}: IA ${ai.join("/")} (${ai.reduce((a, b) => a + b, 0)}) × humano ${s.human.join("/")} (${s.human.reduce((a, b) => a + b, 0)}) ${d.discrepant ? "DISCREPANTE" : "ok"}`);
  }
  if (!results.length) return console.log("Nenhuma amostra avaliada.");
  const mae = (i: number) => results.reduce((s, r) => s + Math.abs(r.ai[i] - r.human[i]), 0) / results.length;
  console.log("\nResumo");
  console.log(`amostras: ${results.length} · concordância (sem discrepância Inep): ${((results.filter((r) => !r.discrepant).length / results.length) * 100).toFixed(1)}%`);
  console.log(`erro absoluto médio por competência: ${[0, 1, 2, 3, 4].map((i) => `C${i + 1}=${mae(i).toFixed(1)}`).join(" ")}`);
  console.log(`erro absoluto médio do total: ${(results.reduce((s, r) => s + r.totalDiff, 0) / results.length).toFixed(1)}`);
  console.log("Atenção: um conjunto restrito a uma faixa de notas não representa o desempenho geral (síntese FONTES_PRIVADAS).");
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
