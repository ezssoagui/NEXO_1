import Link from "next/link";
import { Flame, Sparkles } from "lucide-react";
import { MobileNav, Sidebar, Logo } from "./sidebar";
import { FeedbackButton, SearchButton, ThemeToggle, UserMenu } from "./topbar-client";
import type { CurrentUser } from "@/modules/auth/guards";
import { gamificationSummary } from "@/modules/gamification/service";
import { examDateFor } from "@/modules/adaptive-engine/service";

/**
 * Shell principal: sidebar petróleo (desktop), topo com busca, tema e indicadores discretos
 * de sequência/XP (9.9), navegação inferior no celular (10.8). `focus` remove distrações
 * (sem gamificação/notificações) em sessões, provas e escrita (7.7, 9.9, 10.5).
 */
export async function AppShell({ user, children, focus = false }: { user: CurrentUser; children: React.ReactNode; focus?: boolean }) {
  const g = focus ? null : await gamificationSummary(user.userId);
  const exam = await examDateFor(user.profile.enemTargetYear);
  const daysLeft = exam ? Math.max(0, Math.ceil((exam.getTime() - Date.now()) / 86_400_000)) : null;
  return (
    <div className="flex min-h-screen">
      <Sidebar isAdmin={user.isAdmin} examLabel={`ENEM ${user.profile.enemTargetYear}`} daysLeft={daysLeft} />
      <div className="flex min-w-0 flex-1 flex-col bg-curves">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line/80 bg-bg/90 px-4 backdrop-blur md:h-20 md:px-8">
          <Link href="/inicio" className="text-primary lg:hidden dark:text-white" aria-label="NEXO"><Logo compact /></Link>
          <div className="flex flex-1 items-center justify-end gap-2 md:gap-3">
            <SearchButton />
            {g && (
              <>
                <Link href="/perfil" className="hidden items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-bold text-on-accent sm:flex" title="Sequência de estudo">
                  <Flame className="h-3.5 w-3.5" /> {g.streak} {g.streak === 1 ? "dia" : "dias"}
                </Link>
                <Link href="/perfil" className="hidden items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-xs font-semibold text-ink sm:flex" title="Experiência e nível">
                  <Sparkles className="h-3.5 w-3.5 text-primary-2" /> {g.xp.toLocaleString("pt-BR")} XP · Nível {g.level}
                </Link>
              </>
            )}
            {!focus && <FeedbackButton compact label="Enviar feedback" />}
            <ThemeToggle />
            <UserMenu name={user.profile.name} isAdmin={user.isAdmin} />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 pb-24 pt-6 md:px-8 md:pt-8 lg:pb-12">{children}</main>
        <footer className="hidden border-t border-line px-8 py-4 text-[11px] text-muted lg:flex lg:gap-4">
          <Link href="/legal/termos" className="hover:text-ink">Termos</Link>
          <Link href="/legal/privacidade" className="hover:text-ink">Privacidade</Link>
          <Link href="/legal/assinaturas" className="hover:text-ink">Assinaturas e reembolso</Link>
          <Link href="/legal/cookies" className="hover:text-ink">Cookies</Link>
          <Link href="/legal/responsaveis" className="hover:text-ink">Responsáveis</Link>
          <span className="ml-auto">Notas de redação são estimativas; o NEXO não promete aprovação ou nota.</span>
        </footer>
      </div>
      <MobileNav />
    </div>
  );
}
