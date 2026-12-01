import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { pauseExam } from "@/modules/simulations/service";

export const POST = api(async (req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  const { pause } = await body(req, z.object({ pause: z.boolean() }));
  const a = await pauseExam(u.userId, id, pause);
  return { status: a.status, elapsedMs: a.elapsedMs };
});
