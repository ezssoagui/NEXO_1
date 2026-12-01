import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { saveListAnswer } from "@/modules/questions/service";

export const POST = api(async (req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  const p = await body(req, z.object({ questionId: z.uuid(), selected: z.enum(["A", "B", "C", "D", "E"]).nullable(), eliminated: z.array(z.string()).max(5).optional(), timeMs: z.number().int().min(0).optional() }));
  await saveListAnswer(u.userId, id, p.questionId, p);
  return { ok: true };
});
