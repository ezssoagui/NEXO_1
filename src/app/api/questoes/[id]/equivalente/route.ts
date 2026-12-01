import { api } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { findEquivalent } from "@/modules/questions/twins";

/** confirmar transferência: oficial equivalente → gêmea validada → geração validada (2.12) */
export const POST = api(async (_req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  return findEquivalent(u.userId, id);
});
