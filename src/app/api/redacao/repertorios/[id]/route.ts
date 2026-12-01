import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { toggleRepertoire } from "@/modules/essays/service";

export const POST = api(async (req, ctx) => {
  const u = await requireApiUser();
  const { id } = await ctx.params;
  const { selected } = await body(req, z.object({ selected: z.boolean() }));
  await toggleRepertoire(u.userId, id, selected);
  return { ok: true };
});
