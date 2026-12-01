import { api } from "@/lib/api";
import { getSession } from "@/modules/auth/session";
import { unauthorized } from "@/lib/errors";
import { startMfaSetup } from "@/modules/auth/service";

export const POST = api(async () => {
  const s = await getSession();
  if (!s) throw unauthorized();
  return startMfaSetup(s);
});
