/** 13.4 — remover identificadores pessoais antes de qualquer envio ao fornecedor de IA. */
const PATTERNS: Array<[RegExp, string]> = [
  [/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]"],
  [/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[cpf]"],
  [/\(?\b\d{2}\)?\s?9?\d{4}-?\d{4}\b/g, "[telefone]"],
  [/\b\d{5}-?\d{3}\b/g, "[cep]"],
  [/https?:\/\/\S+/g, "[link]"],
];
export function redactPII(text: string, extraNames: string[] = []): string {
  let out = text;
  for (const [re, rep] of PATTERNS) out = out.replace(re, rep);
  for (const n of extraNames.filter((s) => s && s.length >= 3)) {
    out = out.replace(new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi"), "[nome]");
  }
  return out;
}
