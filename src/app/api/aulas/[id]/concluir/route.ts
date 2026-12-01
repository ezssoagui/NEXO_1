import { api } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { completeLesson } from "@/modules/lessons/service";

export const POST = api(async (_req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  return completeLesson(u.userId, id);
});
