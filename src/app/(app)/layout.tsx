import { AppShell } from "@/components/layout/app-shell";
import { requirePageUser } from "@/modules/auth/guards";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  return <AppShell user={user}>{children}</AppShell>;
}
