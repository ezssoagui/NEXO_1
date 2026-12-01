import { api } from "@/lib/api";
import { endSession } from "@/modules/auth/session";

export const POST = api(async () => {
  await endSession();
  return { ok: true };
});
