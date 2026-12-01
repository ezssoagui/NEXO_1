import { AppShell } from "@/components/layout/app-shell";
import { requirePageUser } from "@/modules/auth/guards";

export const dynamic = "force-dynamic";

/** Modo focado: sessões, provas e escrita sem gamificação, notificações ou ranking (7.7, 9.9, 10.5) */
export default async function FocusLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  return <AppShell user={user} focus>{children}</AppShell>;
}
