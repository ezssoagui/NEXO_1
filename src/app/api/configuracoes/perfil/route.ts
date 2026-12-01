import { z } from "zod";
import { api, body } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { updateProfile } from "@/modules/privacy/service";

export const POST = api(async (req) => {
  const u = await requireApiUser();
  const p = await body(req, z.object({
    name: z.string().trim().min(2).max(120).optional(),
    displayName: z.string().trim().min(2).max(40).optional(),
    enemTargetYear: z.number().int().min(2025).max(2035).optional(),
    foreignLanguage: z.enum(["ingles", "espanhol"]).nullable().optional(),
    courseGoal: z.string().max(120).nullable().optional(),
    universityGoal: z.string().max(120).nullable().optional(),
    institution: z.string().max(160).nullable().optional(),
  }));
  await updateProfile(u.userId, p);
  return { ok: true };
});
