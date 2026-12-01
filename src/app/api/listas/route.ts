import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { createAdaptiveList, createManualList } from "@/modules/questions/service";

const filters = z.object({
  area: z.string().optional(), discipline: z.string().optional(), topic: z.string().optional(), subtopics: z.array(z.string()).max(30).optional(),
  yearFrom: z.number().int().optional(), yearTo: z.number().int().optional(), edition: z.string().optional(),
  difficulty: z.enum(["facil", "media", "dificil"]).optional(), myStatus: z.enum(["nao_respondidas", "erradas", "acertadas"]).optional(), q: z.string().max(100).optional(),
});

export const POST = api(async (req) => {
  const u = await requireApiUser();
  const p = await body(req, z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("adaptativa"), skillIds: z.array(z.uuid()).max(10).optional() }),
    z.object({ mode: z.literal("manual"), filters, size: z.number().int().min(1).max(45) }),
  ]));
  const list = p.mode === "adaptativa" ? await createAdaptiveList(u.userId, { skillIds: p.skillIds }) : await createManualList(u.userId, p.filters, p.size);
  return { id: list.id };
});
