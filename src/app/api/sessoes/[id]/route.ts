import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { advanceSession, getSession, setSessionStatus } from "@/modules/adaptive-engine/service";
import { recordAttempts } from "@/modules/questions/service";
import { AppError } from "@/lib/errors";

/** registra resultado de atividade (sem alterar o plano) ou muda status (pausar/retomar/concluir) */
export const POST = api(async (req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  const p = await body(req, z.object({
    action: z.enum(["resultado", "pausar", "retomar", "concluir"]),
    index: z.number().int().min(0).optional(),
    outcome: z.record(z.string(), z.unknown()).optional(),
  }));
  if (p.action === "resultado") {
    if (p.index === undefined) throw new AppError("indice", "Índice obrigatório.");
    return advanceSession(u.userId, id, { index: p.index, outcome: p.outcome ?? {} });
  }
  if (p.action === "concluir") {
    // bateria de questões da sessão: correção ao final (2.4)
    const s = await getSession(u.userId, id);
    const plan = s.plan as { activities: Array<{ kind: string; itemKind?: string; itemId?: string }> };
    const results = (s.results as Array<{ index: number; selected?: string | null; eliminated?: string[]; timeMs?: number }>) ?? [];
    const items = plan.activities.map((a, i) => ({ a, r: results.find((x) => x.index === i) })).filter(({ a, r }) => a.kind === "questao" && r?.selected);
    await recordAttempts(u.userId, items.map(({ a, r }) => ({ questionId: a.itemKind === "oficial" ? a.itemId : undefined, twinId: a.itemKind === "gemea" ? a.itemId : undefined, selected: r!.selected ?? null, eliminated: r!.eliminated, timeMs: r!.timeMs })), "sessao", id);
    await setSessionStatus(u.userId, id, "concluida");
    return { ok: true };
  }
  await setSessionStatus(u.userId, id, p.action === "pausar" ? "pausada" : "em_andamento");
  return { ok: true };
});
