/**
 * Gamificação individual (etapa 9). XP por atividade concluída, sem bônus de desempenho.
 * Não perde nível por inatividade; streak reinicia sem perda de XP/domínio.
 */
import { CLASSES, XP_PER_LEVEL, XP_VALUES, type XpActivity } from "@/config/pedagogy";
import { dayKeyDiff } from "@/lib/time";

export function xpFor(activity: XpActivity): number {
  return XP_VALUES[activity];
}

/** Convenção de fronteira (9.3): nível 1 = [0, 500); nível n começa em (n−1)·500 XP. */
export function levelFromXp(xp: number) {
  const safe = Math.max(0, Math.floor(xp));
  const level = Math.floor(safe / XP_PER_LEVEL) + 1;
  const cls = [...CLASSES].reverse().find((c) => level >= c.fromLevel) ?? CLASSES[0];
  const levelStart = (level - 1) * XP_PER_LEVEL;
  return { level, className: cls.name, xpIntoLevel: safe - levelStart, xpForNext: XP_PER_LEVEL, progress: (safe - levelStart) / XP_PER_LEVEL };
}

/** dias consecutivos com estudo válido até hoje (ou até ontem, se hoje ainda não houve estudo) */
export function computeStreak(activeDays: string[], today: string): number {
  const set = new Set(activeDays);
  let cursor = set.has(today) ? today : shift(today, -1);
  if (!set.has(cursor)) return 0;
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = shift(cursor, -1);
  }
  return streak;
}

function shift(day: string, delta: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function longestStreak(activeDays: string[]): number {
  const sorted = [...new Set(activeDays)].sort();
  let best = 0;
  let run = 0;
  for (let i = 0; i < sorted.length; i++) {
    run = i > 0 && dayKeyDiff(sorted[i - 1], sorted[i]) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

/** chave de deduplicação: um evento de origem gera XP uma única vez (9.7) */
export function xpDedupeKey(activity: XpActivity, sourceId: string): string {
  return `${activity}:${sourceId}`;
}
