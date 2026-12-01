import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen, ChartColumn, ClipboardCheck, PenLine, RotateCcw, Sparkles } from "lucide-react";
import { currentUser } from "@/modules/auth/guards";
import { Logo } from "@/components/layout/sidebar";
import { ThemeToggle } from "@/components/layout/topbar-client";
import { LinkButton } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (await currentUser()) redirect("/inicio");
  const features = [
    { icon: Sparkles, title: "Rota adaptativa individual", text: "Mesmo currículo para todos; ordem, intensidade e combinação de atividades variam conforme suas evidências." },
    { icon: ClipboardCheck, title: "Questões oficiais do ENEM", text: "Banco construído a partir de provas e microdados do Inep, com resolução comentada própria." },
    { icon: BookOpen, title: "Explicações ativas", text: "Explique com suas palavras e receba avaliação da compreensão — sem pistas durante a resposta." },
    { icon: RotateCcw, title: "Revisões que se adaptam", text: "Flashcards com FSRS e revisões curriculares integradas, sem cronograma obrigatório." },
    { icon: PenLine, title: "Redação por competência", text: "Correção estimada nas cinco competências, citando trechos do seu texto, com reescritas direcionadas." },
    { icon: ChartColumn, title: "Mapa de domínio", text: "Acertos, cobertura e domínio separados — você vê o que está consolidado de verdade." },
  ];
  return (
    <div className="min-h-screen bg-curves">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Logo className="text-primary dark:text-white" />
        <div className="flex items-center gap-2">
          <ThemeToggle persist={false} />
          <LinkButton href="/entrar" variant="ghost">Entrar</LinkButton>
          <LinkButton href="/cadastro">Criar conta grátis</LinkButton>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 pb-20">
        <section className="hero-petroleo relative mt-6 overflow-hidden rounded-3xl px-8 py-16 text-white md:px-14">
          <div className="relative z-10 max-w-2xl">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-accent">Preparação exclusiva para o ENEM</p>
            <h1 className="font-display text-4xl font-extrabold leading-tight md:text-5xl">Estude o que você realmente precisa, no seu ritmo.</h1>
            <p className="mt-4 text-base text-white/85">O NEXO identifica o que cada estudante precisa aprender, melhorar, aprofundar ou revisar — e você continua livre para estudar o que quiser.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href="/cadastro" variant="inverse" size="lg" className="rounded-full">Começar gratuitamente</LinkButton>
              <LinkButton href="/entrar" variant="ghost" size="lg" className="rounded-full text-white hover:bg-white/10 hover:text-white">Já tenho conta</LinkButton>
            </div>
          </div>
          <div className="absolute -right-10 -top-10 h-80 w-80 rounded-full bg-accent/15 blur-3xl" aria-hidden />
        </section>
        <section className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-2xl border border-line bg-surface p-6 shadow-card">
              <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-soft text-primary dark:text-link"><f.icon className="h-5 w-5" /></span>
              <h2 className="text-base font-bold text-ink">{f.title}</h2>
              <p className="mt-1.5 text-sm text-muted">{f.text}</p>
            </div>
          ))}
        </section>
        <p className="mt-12 text-center text-xs text-muted">Sem anúncios, sem venda de dados e sem promessas de aprovação. Notas de redação são estimativas, não avaliação oficial.</p>
      </main>
      <footer className="border-t border-line py-6 text-center text-xs text-muted">
        <nav className="flex flex-wrap justify-center gap-4">
          <Link href="/legal/termos">Termos</Link><Link href="/legal/privacidade">Privacidade</Link><Link href="/legal/assinaturas">Assinaturas</Link><Link href="/legal/cookies">Cookies</Link><Link href="/legal/responsaveis">Responsáveis</Link>
        </nav>
      </footer>
    </div>
  );
}
