import { requirePageUser } from "@/modules/auth/guards";
import { decksOverview, nextCards } from "@/modules/flashcards/service";
import { quotaStatus } from "@/modules/quotas/service";
import { Card, CardHeader, PageHeader, Progress } from "@/components/ui";
import { StudyTabs } from "@/components/domain/study-tabs";
import { FlashcardReviewer } from "@/components/domain/flashcard-reviewer";
import { OwnCardForm } from "./own-card-form";
import Link from "next/link";

export const metadata = { title: "Flashcards" };

/** Seleção automática + liberdade para explorar baralhos e criar cartões próprios (5.6) */
export default async function FlashcardsPage({ searchParams }: { searchParams: Promise<{ deck?: string }> }) {
  const user = await requirePageUser();
  const { deck } = await searchParams;
  const [decks, cards, quota] = await Promise.all([decksOverview(user.userId), nextCards(user.userId, { deckId: deck, limit: 20 }), quotaStatus(user.userId, "flashcards")]);
  const current = decks.find((d) => d.id === deck);
  return (
    <div>
      <PageHeader breadcrumb={[{ label: "Estudar", href: "/estudar" }, { label: "Flashcards" }]} title="Flashcards" subtitle="Revisão espaçada com FSRS. Cartões vencidos primeiro; depois novos de conteúdos relevantes que você está estudando." />
      <StudyTabs active="flashcards" />
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold text-ink">{current ? current.title : "Seleção automática"}</h2>
            {current && <Link href="/estudar/flashcards" className="text-xs font-semibold text-link">Voltar à seleção automática</Link>}
          </div>
          {quota.limit !== null && <p className="mb-3 text-xs text-muted">Plano Gratuito: {quota.remaining} de {quota.limit} revisões de cartões curriculares restantes hoje. Cartões próprios não contam.</p>}
          <FlashcardReviewer cards={cards.map((c) => ({ id: c.id, front: c.front, back: c.back, isNew: c.isNew }))} />
        </div>
        <aside className="col-span-12 space-y-6 lg:col-span-5">
          <Card>
            <CardHeader title="Baralhos" subtitle="Curriculares validados e seus cartões próprios." />
            <ul className="space-y-2">
              {decks.map((d) => (
                <li key={d.id}>
                  <Link href={`/estudar/flashcards?deck=${d.id}`} className={`block rounded-xl border px-4 py-3 transition hover:border-primary-2 ${d.id === deck ? "border-primary-2 bg-soft" : "border-line"}`}>
                    <div className="flex items-center justify-between text-sm"><span className="font-semibold text-ink">{d.title}</span><span className="text-xs text-muted">{d.due > 0 ? `${d.due} para revisar` : `${d.total} cartões`}</span></div>
                    <Progress value={d.total ? (d.studied / d.total) * 100 : 0} className="mt-2" label={`Progresso em ${d.title}`} />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Criar cartão próprio" subtitle="Cartões pessoais de conceitos e erros, sem IA." />
            <OwnCardForm />
          </Card>
        </aside>
      </div>
    </div>
  );
}
