import { api } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { cancelSubscription } from "@/modules/subscriptions/service";

export const POST = api(async () => {
  const u = await requireApiUser();
  return cancelSubscription(u.userId);
});
