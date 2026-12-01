import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { actOnRecommendation } from "@/modules/adaptive-engine/service";

export const POST = api(async (req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  const { action } = await body(req, z.object({ action: z.enum(["adiar", "dispensar"]) }));
  await actOnRecommendation(u.userId, id, action);
  return { ok: true };
});
