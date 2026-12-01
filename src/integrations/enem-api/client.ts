import "server-only";
/**
 * Cliente da API pública enem.dev (https://enem.dev/docs) — transcrição comunitária das provas do Inep.
 * Paginação de até 50 itens; requisições espaçadas e com nova tentativa limitada, sem dados pessoais.
 */
import type { EnemDevQuestion } from "@/modules/questions/enem-dev";

const BASE = "https://api.enem.dev/v1";
const PAGE = 50;

async function get<T>(path: string, attempt = 1): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { headers: { accept: "application/json", "user-agent": "nexo-importador" }, cache: "no-store" });
  if (res.status === 429 || res.status >= 500) {
    if (attempt >= 3) throw new Error(`enem.dev ${res.status} em ${path}`);
    await new Promise((r) => setTimeout(r, 1500 * attempt));
    return get<T>(path, attempt + 1);
  }
  if (!res.ok) throw new Error(`enem.dev ${res.status} em ${path}`);
  return (await res.json()) as T;
}

export type EnemDevExam = { title: string; year: number; disciplines: Array<{ label: string; value: string }>; languages: Array<{ label: string; value: string }> };

export async function listEnemDevExams(): Promise<EnemDevExam[]> {
  return get<EnemDevExam[]>("/exams");
}

/** todas as questões de um ano, nos dois idiomas de LEM, sem duplicatas (a API sobrepõe páginas) */
export async function fetchEnemDevYear(year: number): Promise<EnemDevQuestion[]> {
  const byKey = new Map<string, EnemDevQuestion>();
  // anos sem LEM (ex.: 2009) ou sem idiomas cadastrados na fonte não aceitam o parâmetro de idioma
  const exam = (await listEnemDevExams()).find((e) => e.year === year);
  const languages: Array<string | null> = exam?.languages?.length ? exam.languages.map((l) => l.value) : [null];
  for (const language of languages) {
    let offset = 0;
    for (let guard = 0; guard < 10; guard++) {
      const page = await get<{ metadata: { hasMore: boolean; total: number }; questions: EnemDevQuestion[] }>(`/exams/${year}/questions?limit=${PAGE}&offset=${offset}${language ? `&language=${language}` : ""}`);
      for (const q of page.questions) {
        const key = `${q.index}:${q.language ?? "-"}`;
        if (!byKey.has(key)) byKey.set(key, q);
      }
      if (!page.metadata.hasMore || !page.questions.length) break;
      offset += PAGE;
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  return [...byKey.values()].sort((a, b) => a.index - b.index || String(a.language).localeCompare(String(b.language)));
}
