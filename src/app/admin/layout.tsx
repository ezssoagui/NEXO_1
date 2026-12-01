import Link from "next/link";
import { Activity, BarChart3, Bot, FileCheck2, History, LayoutDashboard, MessageSquare, Settings2, Users, Wallet } from "lucide-react";
import { requirePageAdmin } from "@/modules/auth/guards";
import { mfaDisabled } from "@/lib/env";
import { Logo } from "@/components/layout/sidebar";
import { ThemeToggle } from "@/components/layout/topbar-client";

export const dynamic = "force-dynamic";

const NAV = [
  { href: "/admin", label: "Visão geral", icon: LayoutDashboard },
  { href: "/admin/usuarios", label: "Usuários e assinaturas", icon: Users },
  { href: "/admin/conteudo", label: "Conteúdos", icon: FileCheck2 },
  { href: "/admin/ia", label: "Inteligência artificial", icon: Bot },
  { href: "/admin/financeiro", label: "Financeiro e comercial", icon: Wallet },
  { href: "/admin/monitoramento", label: "Monitoramento", icon: Activity },
  { href: "/admin/feedback", label: "Feedback", icon: MessageSquare },
  { href: "/admin/configuracoes", label: "Configurações", icon: Settings2 },
  { href: "/admin/auditoria", label: "Auditoria", icon: History },
];

/** Painel administrativo central (12.3). Sem gestão escolar no MVP (12.1). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requirePageAdmin();
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-sidebar p-5 text-white lg:flex">
        <Link href="/admin" className="mb-2"><Logo className="text-white" /></Link>
        <p className="mb-6 text-[11px] font-semibold uppercase tracking-wider text-sidebar-text">Administração</p>
        <nav className="space-y-1">
          {NAV.map((n) => <Link key={n.href} href={n.href} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-sidebar-text hover:bg-white/10 hover:text-white"><n.icon className="h-4 w-4" /> {n.label}</Link>)}
        </nav>
        <Link href="/inicio" className="mt-auto flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-sidebar-text hover:bg-white/10"><BarChart3 className="h-4 w-4" /> Voltar à plataforma</Link>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex h-16 items-center justify-between border-b border-line bg-bg/90 px-6 backdrop-blur">
          <span className="text-sm text-muted">Admin: <strong className="text-ink">{u.profile.name}</strong> · {mfaDisabled() ? "MFA desativado neste ambiente" : "MFA verificado"}</span>
          <ThemeToggle persist={false} />
        </header>
        <nav className="flex gap-2 overflow-x-auto border-b border-line px-4 py-2 lg:hidden">{NAV.map((n) => <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-lg px-3 py-1.5 text-xs text-muted hover:bg-surface-2">{n.label}</Link>)}</nav>
        <main className="mx-auto max-w-[1280px] p-6 md:p-8">{children}</main>
      </div>
    </div>
  );
}
