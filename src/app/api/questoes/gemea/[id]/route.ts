import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { recordAttempts } from "@/modules/questions/service";
import { twinsByIds } from "@/modules/questions/twins";
import { AppError } from "@/lib/errors";

/** resposta a gêmea validada: mesma evidência de uma questão (transferência quando inédita) */
export const POST = api(async (req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  const p = await body(req, z.object({ selected: z.enum(["A", "B", "C", "D", "E"]).nullable(), eliminated: z.array(z.string()).max(5).optional(), timeMs: z.number().int().min(0).optional() }));
  if (!p.selected) throw new AppError("resposta", "Selecione uma alternativa.");
  const [r] = await recordAttempts(u.userId, [{ twinId: id, selected: p.selected, eliminated: p.eliminated, timeMs: p.timeMs }], "avulsa", null);
  const [t] = await twinsByIds([id]);
  return { isCorrect: r?.isCorrect ?? p.selected === t.answerKey, answerKey: t.answerKey, solution: t.solution };
});
