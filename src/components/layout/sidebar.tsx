"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, ChartColumn, ChevronLeft, ChevronRight, ClipboardCheck, FileText, GraduationCap, House, PenLine, Settings, Shield, User } from "lucide-react";
import { cn } from "@/lib/utils";

/** Seis seções principais (10.1); perfil/configurações separados */
export const NAV = [
  { href: "/inicio", label: "Início", icon: House },
  { href: "/estudar", label: "Estudar", icon: BookOpen },
  { href: "/questoes", label: "Questões", icon: ClipboardCheck },
  { href: "/simulados", label: "Simulados", icon: FileText },
  { href: "/redacao", label: "Redação", icon: PenLine },
  { href: "/desempenho", label: "Desempenho", icon: ChartColumn },
] as const;

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <span className={cn("flex items-center gap-1 font-display font-extrabold tracking-tight", className)}>
      <span className={compact ? "text-2xl" : "text-[28px]"}>{compact ? "n" : "nexo"}</span>
      <span className="mt-2 h-2.5 w-2.5 rounded-full bg-accent" aria-hidden />
    </span>
  );
}

export function Sidebar({ isAdmin, examLabel, daysLeft }: { isAdmin: boolean; examLabel: string; daysLeft: number | null }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("nexo-sidebar") === "1");
    } catch {}
  }, []);
  const toggle = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem("nexo-sidebar", c ? "0" : "1");
      } catch {}
      return !c;
    });
  };
  const item = (href: string, label: string, Icon: React.ComponentType<{ className?: string }>, small = false) => {
    const active = pathname === href || pathname.startsWith(`${href}/`);
    return (
      <Link
        key={href}
        href={href}
        title={collapsed ? label : undefined}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-center gap-3.5 rounded-xl transition",
          small ? "px-3 py-2 text-sm" : "px-4 py-2.5 text-sm",
          collapsed && "justify-center px-0",
          active ? "bg-sidebar-active font-semibold text-white shadow-sm" : "text-sidebar-text hover:bg-white/10 hover:text-white",
        )}
      >
        <Icon className={cn("h-5 w-5 shrink-0", active && "text-accent")} />
        {!collapsed && <span>{label}</span>}
      </Link>
    );
  };
  return (
    <aside className={cn("sticky top-0 z-30 hidden h-screen shrink-0 flex-col justify-between border-r border-black/10 bg-sidebar text-white transition-[width] duration-200 lg:flex", collapsed ? "w-[76px]" : "w-64")} aria-label="Navegação principal">
      <div className="p-5">
        <div className={cn("mb-8 flex items-center", collapsed ? "justify-center" : "justify-between px-1")}>
          <Link href="/inicio" aria-label="NEXO — Início"><Logo compact={collapsed} className="text-white" /></Link>
          {!collapsed && (
            <button type="button" onClick={toggle} aria-label="Recolher menu lateral" className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white">
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>
        {collapsed && (
          <button type="button" onClick={toggle} aria-label="Expandir menu lateral" className="mx-auto mb-4 flex rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white">
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
        <nav className="space-y-1.5">{NAV.map((n) => item(n.href, n.label, n.icon))}</nav>
      </div>
      <div className="space-y-3 p-5">
        {!collapsed && daysLeft !== null && (
          <div className="rounded-2xl border border-white/10 bg-black/15 px-4 py-3">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 font-semibold"><GraduationCap className="h-4 w-4" /> {examLabel}</span>
              <span className="font-bold text-accent">Faltam {daysLeft}d</span>
            </div>
          </div>
        )}
        <div className="space-y-1 border-t border-white/10 pt-3">
          {isAdmin && item("/admin", "Administração", Shield, true)}
          {item("/perfil", "Perfil", User, true)}
          {item("/configuracoes", "Configurações", Settings, true)}
        </div>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line bg-surface/95 backdrop-blur lg:hidden" aria-label="Navegação principal">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium", active ? "text-primary dark:text-link" : "text-muted")}>
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
