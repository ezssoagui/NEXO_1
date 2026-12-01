"use client";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { api, requestId } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Badge, Button } from "@/components/ui";

type Card = { id: string; front: string; back: string; isNew?: boolean };
const RATINGS = [
  { r: 1, label: "Errei", cls: "bg-danger-soft text-danger" },
  { r: 2, label: "Difícil", cls: "bg-accent-soft text-accent-text" },
  { r: 3, label: "Bom", cls: "bg-soft text-primary dark:text-link" },
  { r: 4, label: "Fácil", cls: "bg-success-soft text-success" },
] as const;

function rel(d: string | Date) {
  const ms = new Date(d).getTime() - Date.now();
  const min = Math.round(ms / 60000);
  if (min < 60) return `${Math.max(1, min)} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  return `${Math.round(h / 24)} d`;
}

/** Revisão FSRS (5.6, 15.7): recuperar antes de ver a resposta; Errei/Difícil/Bom/Fácil */
export function FlashcardReviewer({ cards, onFinish }: { cards: Card[]; onFinish?: () => void }) {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [preview, setPreview] = useState<Record<number, string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(0);
  const card = cards[i];
  if (!card) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-10 text-center shadow-card">
        <h3 className="text-lg font-bold text-ink">{done ? `Revisão concluída: ${done} cartões.` : "Nenhum cartão pendente agora."}</h3>
        <p className="mt-1 text-sm text-muted">O FSRS agenda cada cartão no momento mais útil para sua memória.</p>
        {onFinish && <Button className="mt-4" onClick={onFinish}>Continuar</Button>}
      </div>
    );
  }
  const flip = async () => {
    setFlipped(true);
    setPreview(await api<Record<number, string>>(`/api/flashcards/cartoes/${card.id}/previa`, undefined, "GET").catch(() => null));
  };
  const rate = async (r: number) => {
    setError(null);
    try {
      await api("/api/flashcards/revisar", { cardId: card.id, rating: r, requestId: requestId() });
      setDone((d) => d + 1);
      setFlipped(false);
      setPreview(null);
      setI((x) => x + 1);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-xs text-muted">
        <span>Cartão {i + 1} de {cards.length}</span>
        {card.isNew && <Badge tone="soft">Novo</Badge>}
      </div>
      <button type="button" onClick={() => !flipped && flip()} className={cn("flex min-h-[240px] w-full flex-col items-center justify-center rounded-3xl border border-line bg-surface p-8 text-center shadow-card transition", !flipped && "hover:border-primary-2")} aria-label={flipped ? "Resposta" : "Mostrar resposta"}>
        <p className="font-display text-2xl font-bold text-ink">{card.front}</p>
        {flipped ? <p className="mt-6 border-t border-line pt-6 text-lg text-ink">{card.back}</p> : <p className="mt-6 flex items-center gap-1.5 text-xs text-muted"><RotateCcw className="h-3.5 w-3.5" /> Tente lembrar e toque para ver a resposta</p>}
      </button>
      {flipped && (
        <div className="mt-4 grid grid-cols-4 gap-2">
          {RATINGS.map((x) => (
            <button key={x.r} type="button" onClick={() => rate(x.r)} className={cn("rounded-2xl px-2 py-3 text-sm font-bold transition hover:brightness-95", x.cls)}>
              {x.label}
              {preview?.[x.r] && <span className="block text-[10px] font-medium opacity-80">{rel(preview[x.r])}</span>}
            </button>
          ))}
        </div>
      )}
      {error && <p className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
