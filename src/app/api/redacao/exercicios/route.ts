import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { submitExercise } from "@/modules/essays/service";

export const POST = api(async (req) => {
  const u = await requireApiUser();
  const p = await body(req, z.object({ exerciseId: z.uuid(), answer: z.string().min(1).max(3000), requestId: z.string().min(8).max(80) }));
  return submitExercise(u.userId, p);
});
