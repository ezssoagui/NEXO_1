import { api } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { finishList } from "@/modules/questions/service";

export const POST = api(async (_req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  await finishList(u.userId, id);
  return { ok: true };
});
