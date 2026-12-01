import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { createOwnCard } from "@/modules/flashcards/service";

export const POST = api(async (req) => {
  const u = await requireApiUser();
  const p = await body(req, z.object({ front: z.string().trim().min(1).max(300), back: z.string().trim().min(1).max(600), skillId: z.uuid().nullable().optional() }));
  const card = await createOwnCard(u.userId, p);
  return { id: card.id };
});
