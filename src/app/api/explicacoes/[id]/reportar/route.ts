import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { reportEvaluation } from "@/modules/explanations/service";

export const POST = api(async (req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  const { message } = await body(req, z.object({ message: z.string().min(5).max(1000) }));
  await reportEvaluation(u.userId, id, message);
  return { ok: true };
});
