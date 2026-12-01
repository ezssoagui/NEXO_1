import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { createDraft } from "@/modules/essays/service";

export const POST = api(async (req) => {
  const u = await requireApiUser();
  const p = await body(req, z.object({ themeId: z.uuid(), parentEssayId: z.uuid().optional(), kind: z.enum(["completa", "diagnostica"]).optional() }));
  const e = await createDraft(u.userId, p.themeId, { parentEssayId: p.parentEssayId, kind: p.kind });
  return { id: e.id };
});
