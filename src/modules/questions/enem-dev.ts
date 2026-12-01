/**
 * Mapeamento puro das questões da API pública enem.dev (transcrição comunitária das provas do Inep)
 * para o modelo do NEXO (3.8, 13.9, 15.4). Não é fonte oficial: tudo entra como rascunho/em validação,
 * com direitos pendentes, e só é publicado após conferência, classificação e resolução própria.
 *
 * Observações verificadas na API (2026-12-01):
 * - o rótulo "discipline" tem erros; a área é derivada da posição e da ordem oficial do caderno;
 * - paginação limitada a 50 e com sobreposição de 1 item entre páginas;
 * - questões de LEM (1–5 ou 91–95) vêm em consultas separadas por idioma;
 * - imagens aparecem como markdown no texto, em "files" e em alternativas; algumas estão quebradas.
 */
export type EnemDevQuestion = {
  title?: string;
  index: number;
  discipline?: string | null;
  language?: string | null;
  year: number;
  context?: string | null;
  files?: string[] | null;
  correctAlternative?: string | null;
  alternativesIntroduction?: string | null;
  alternatives: Array<{ letter: string; text: string | null; file: string | null; isCorrect?: boolean }>;
};

export type MappedQuestion = {
  checksumKey: string;
  year: number;
  position: number;
  areaCode: "LC" | "CH" | "CN" | "MT";
  applicationDay: 1 | 2;
  language: "ingles" | "espanhol" | null;
  stem: string;
  command: string | null;
  alternatives: Array<{ letter: string; text: string; imageUrl: string | null }>;
  images: Array<{ key: string; alt: string }>;
  answerKey: string | null;
  annulled: boolean;
  needsVisualCheck: boolean;
  issues: string[];
  labelDisagreement: boolean;
};

const DISCIPLINE_AREA: Record<string, MappedQuestion["areaCode"]> = { linguagens: "LC", "ciencias-humanas": "CH", "ciencias-natureza": "CN", matematica: "MT" };

/** ordem do caderno: 2009 CN, CH, LC, MT; 2010–2016 CH, CN, LC, MT; desde 2017 LC, CH, CN, MT (verificado na fonte) */
export function areaFromPosition(year: number, position: number): { areaCode: MappedQuestion["areaCode"]; day: 1 | 2 } {
  const block = Math.min(3, Math.max(0, Math.floor((position - 1) / 45)));
  const order: Array<MappedQuestion["areaCode"]> = year === 2009 ? ["CN", "CH", "LC", "MT"] : year <= 2016 ? ["CH", "CN", "LC", "MT"] : ["LC", "CH", "CN", "MT"];
  return { areaCode: order[block], day: block < 2 ? 1 : 2 };
}

const IMG_MD = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
const BROKEN = /broken-image/i;

/** separa imagens markdown do texto (o texto vira Markdown seguro sem imagens embutidas) */
export function extractImages(text: string | null | undefined): { text: string; images: Array<{ key: string; alt: string }>; broken: number } {
  if (!text) return { text: "", images: [], broken: 0 };
  const images: Array<{ key: string; alt: string }> = [];
  let broken = 0;
  const cleaned = text.replace(IMG_MD, (_m, alt: string, url: string) => {
    if (BROKEN.test(url)) broken += 1;
    else images.push({ key: url, alt: alt?.trim() || "Imagem da questão" });
    return "";
  });
  return { text: cleaned.replace(/\n{3,}/g, "\n\n").trim(), images, broken };
}

export function mapEnemDevQuestion(q: EnemDevQuestion): MappedQuestion {
  const issues: string[] = [];
  const { areaCode, day } = areaFromPosition(q.year, q.index);
  const labelArea = q.discipline ? DISCIPLINE_AREA[q.discipline] : undefined;
  const labelDisagreement = Boolean(labelArea && labelArea !== areaCode);
  if (labelDisagreement) issues.push(`rótulo da fonte (${q.discipline}) diverge da posição; usada a área ${areaCode}`);

  const ctx = extractImages(q.context);
  const intro = extractImages(q.alternativesIntroduction);
  const images = [...ctx.images, ...intro.images];
  for (const f of q.files ?? []) if (!BROKEN.test(f) && !images.some((i) => i.key === f)) images.push({ key: f, alt: "Imagem da questão" });
  const broken = ctx.broken + intro.broken + (q.files ?? []).filter((f) => BROKEN.test(f)).length;
  if (broken) issues.push(`${broken} imagem(ns) quebrada(s) na fonte`);

  const hasContext = ctx.text.length > 0;
  const stem = hasContext ? ctx.text : intro.text;
  const command = hasContext ? intro.text || null : null;
  if (!stem && !images.length) issues.push("sem enunciado");

  const alternatives = q.alternatives
    .slice()
    .sort((a, b) => a.letter.localeCompare(b.letter))
    .map((a) => {
      const img = a.file && !BROKEN.test(a.file) ? a.file : null;
      if (a.file && !img) issues.push(`imagem quebrada na alternativa ${a.letter}`);
      return { letter: a.letter.toUpperCase(), text: (a.text ?? "").trim(), imageUrl: img };
    });
  if (alternatives.length !== 5 || alternatives.map((a) => a.letter).join("") !== "ABCDE") issues.push("alternativas fora do padrão A–E");
  if (alternatives.some((a) => !a.text && !a.imageUrl)) issues.push("alternativa vazia");

  const key = (q.correctAlternative ?? "").toUpperCase();
  const answerKey = ["A", "B", "C", "D", "E"].includes(key) ? key : null;
  const annulled = !answerKey;
  if (annulled) issues.push("sem gabarito (possível item anulado)");

  // texto com sinais típicos de OCR/transcrição ruim ou dependência de figura
  const suspicious = /[ТЕХОАВС]{2,}/.test(stem) || /�/.test(stem);
  if (suspicious) issues.push("possível erro de transcrição (caracteres não latinos)");
  const needsVisualCheck = broken > 0 || images.length > 0 || alternatives.some((a) => a.imageUrl) || suspicious || issues.some((i) => i.startsWith("alternativa") || i === "sem enunciado");

  const language = q.language === "ingles" || q.language === "espanhol" ? q.language : null;
  return {
    checksumKey: `enemdev:${q.year}:${q.index}:${language ?? "-"}`,
    year: q.year, position: q.index, areaCode, applicationDay: day, language,
    stem: stem || "(enunciado em imagem)", command, alternatives, images, answerKey, annulled, needsVisualCheck, issues, labelDisagreement,
  };
}
