import Link from "next/link";
import { Logo } from "@/components/layout/sidebar";
import { ThemeToggle } from "@/components/layout/topbar-client";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="hero-petroleo relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex">
        <Link href="/" aria-label="NEXO"><Logo className="text-white" /></Link>
        <div className="relative z-10 max-w-md">
          <h2 className="font-display text-4xl font-extrabold leading-tight">O NEXO aprende com você para descobrir o que realmente precisa estudar.</h2>
          <p className="mt-4 text-sm text-white/80">Preparação adaptativa exclusivamente para o ENEM: mesmo currículo para todos, rota individual de aprendizagem.</p>
        </div>
        <div className="absolute -right-16 top-1/3 h-72 w-72 rounded-full bg-accent/20 blur-3xl" aria-hidden />
        <p className="relative z-10 text-xs text-white/60">Sem promessas de aprovação: resultados medidos por evidências de aprendizagem.</p>
      </aside>
      <main className="flex flex-col bg-bg">
        <div className="flex items-center justify-between p-5 lg:justify-end">
          <Link href="/" className="text-primary lg:hidden dark:text-white" aria-label="NEXO"><Logo /></Link>
          <ThemeToggle persist={false} />
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-12">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </main>
    </div>
  );
}
