import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <p className="font-display text-6xl font-extrabold text-primary dark:text-link">404</p>
      <h1 className="mt-4 text-xl font-bold text-ink">Página não encontrada</h1>
      <p className="mt-2 text-sm text-muted">O conteúdo pode ter sido movido ou retirado do acervo.</p>
      <Link href="/inicio" className="mt-6 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white">Voltar ao início</Link>
    </div>
  );
}
