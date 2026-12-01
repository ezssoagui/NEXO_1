import { api } from "@/lib/api";
import { requireApiUser } from "@/modules/auth/guards";
import { globalSearch } from "@/modules/search/service";

export const GET = api(async (req) => {
  const u = await requireApiUser();
  const q = new URL(req.url).searchParams.get("q") ?? "";
  return { hits: await globalSearch(u.userId, q.slice(0, 80)) };
});
