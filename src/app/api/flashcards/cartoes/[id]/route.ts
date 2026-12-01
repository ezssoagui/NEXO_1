import { api } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { deleteOwnCard } from "@/modules/flashcards/service";

/** somente cartões próprios podem ser removidos */
export const DELETE = api(async (_req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  await deleteOwnCard(u.userId, id);
  return { ok: true };
});
