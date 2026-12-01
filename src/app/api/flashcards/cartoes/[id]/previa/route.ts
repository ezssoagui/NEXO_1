import { api } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { cardPreview } from "@/modules/flashcards/service";

export const GET = api(async (_req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  return cardPreview(u.userId, id);
});
