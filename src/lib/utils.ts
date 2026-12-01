export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
export function pct(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return `${n.toFixed(digits).replace(".", ",")}%`;
}
export function ratio(num: number, den: number): number | null {
  return den > 0 ? (num / den) * 100 : null;
}
export function formatBRL(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "a definir";
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}
export function formatDateTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
}
export function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}
export function slugify(s: string): string {
  return s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
