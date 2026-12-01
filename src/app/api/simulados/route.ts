import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { createPersonalizedExam, startExam } from "@/modules/simulations/service";

export const POST = api(async (req) => {
  const u = await requireApiUser();
  const p = await body(req, z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("personalizado"), format: z.enum(["dia1", "dia2", "area"]), area: z.enum(["LC", "MT", "CN", "CH"]).optional(), perArea: z.number().int().min(5).max(45).optional(), timed: z.boolean() }),
    z.object({ kind: z.literal("oficial"), examId: z.uuid() }),
  ]));
  const attempt = p.kind === "personalizado" ? await createPersonalizedExam(u.userId, p) : await startExam(u.userId, p.examId);
  return { attemptId: attempt.id };
});
