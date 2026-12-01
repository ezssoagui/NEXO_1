import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { reviewFlashcard } from "@/modules/flashcards/service";

export const POST = api(async (req) => {
  const u = await requireApiUser();
  const p = await body(req, z.object({ cardId: z.uuid(), rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]), requestId: z.string().min(8).max(80) }));
  return reviewFlashcard(u.userId, p);
});
