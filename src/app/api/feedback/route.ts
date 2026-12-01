import { api, body } from "@/lib/api";
import { currentUser } from "@/modules/auth/guards";
import { feedbackSchema, sendFeedback } from "@/modules/feedback/service";

export const POST = api(async (req) => {
  const u = await currentUser();
  const p = await body(req, feedbackSchema);
  await sendFeedback(u?.userId ?? null, p);
  return { ok: true };
});
