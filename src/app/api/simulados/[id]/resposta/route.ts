import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { saveExamAnswer } from "@/modules/simulations/service";

export const POST = api(async (req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  const p = await body(req, z.object({ questionId: z.uuid(), selected: z.enum(["A", "B", "C", "D", "E"]).nullable().optional(), marked: z.boolean().optional(), eliminated: z.array(z.string()).max(5).optional(), confidence: z.number().int().min(1).max(3).nullable().optional() }));
  await saveExamAnswer(u.userId, id, p);
  return { ok: true };
});
