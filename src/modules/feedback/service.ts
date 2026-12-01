import "server-only";
/** Feedback discreto e opcional (14.7): erro de questão, correção inadequada, erro técnico, sugestão. */
import { z } from "zod";
import { getDb, schema } from "@/lib/db";

export const feedbackSchema = z.object({
  kind: z.enum(["erro_questao", "correcao_inadequada", "erro_tecnico", "sugestao"]),
  targetKind: z.string().max(40).optional(),
  targetId: z.string().max(80).optional(),
  message: z.string().trim().min(5).max(2000),
});

export async function sendFeedback(userId: string | null, p: z.infer<typeof feedbackSchema>) {
  const db = await getDb();
  const [row] = await db.insert(schema.feedback).values({ userId, ...p }).returning({ id: schema.feedback.id });
  return row;
}
