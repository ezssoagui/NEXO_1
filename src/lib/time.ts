/** Viradas de dia/mês no fuso de referência (15.7, 15.9). Puro: testável sem servidor. */
export const DEFAULT_TZ = "America/Sao_Paulo";

function parts(date: Date, tz: string) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
  const [y, m, d] = f.format(date).split("-");
  return { y, m, d };
}
/** chave do dia local, ex.: 2026-11-30 */
export function dayKey(date: Date, tz = DEFAULT_TZ): string {
  const { y, m, d } = parts(date, tz);
  return `${y}-${m}-${d}`;
}
/** chave do mês local, ex.: 2026-11 */
export function monthKey(date: Date, tz = DEFAULT_TZ): string {
  const { y, m } = parts(date, tz);
  return `${y}-${m}`;
}
export function daysBetween(a: Date, b: Date): number {
  return Math.floor(Math.abs(b.getTime() - a.getTime()) / 86_400_000);
}
export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}
/** diferença em dias entre duas chaves de dia (YYYY-MM-DD) */
export function dayKeyDiff(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}
