import { api } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { finishExam } from "@/modules/simulations/service";

export const POST = api(async (_req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  await finishExam(u.userId, id);
  return { ok: true };
});
