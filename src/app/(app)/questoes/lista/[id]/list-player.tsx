"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui";
import { QuestionPlayer, type PlayerQuestion } from "@/components/domain/question-player";

export function ListPlayer({ listId, questions, answers, layout }: { listId: string; questions: PlayerQuestion[]; answers: Record<string, { selected: string | null }>; layout: "vertical" | "dividido" }) {
  const [idx, setIdx] = useState(() => Math.max(0, questions.findIndex((q) => !answers[q.id]?.selected)));
  const [state, setState] = useState(answers);
  const [finishing, setFinishing] = useState(false);
  const router = useRouter();
  const answered = questions.filter((q) => state[q.id]?.selected).length;
  const q = questions[idx];
  const finish = async () => {
    setFinishing(true);
    await api(`/api/listas/${listId}/finalizar`, {});
    router.refresh();
  };
  return (
    <div>
      <nav className="mb-5 flex flex-wrap gap-1.5" aria-label="Navegação da lista">
        {questions.map((x, i) => (
          <button key={x.id} type="button" onClick={() => setIdx(i)} aria-current={i === idx} className={cn("h-9 w-9 rounded-xl text-xs font-bold", i === idx ? "bg-primary text-white" : state[x.id]?.selected ? "bg-soft text-primary dark:text-link" : "bg-surface text-muted ring-1 ring-line")}>{i + 1}</button>
        ))}
      </nav>
      {q && (
        <QuestionPlayer key={q.id} q={q} mode="bateria" position={{ index: idx, total: questions.length }} initialLayout={layout} initialSelected={state[q.id]?.selected ?? null} onAnswered={async (a) => {
          setState((s) => ({ ...s, [q.id]: { selected: a.selected } }));
          await api(`/api/listas/${listId}/resposta`, { questionId: q.id, selected: a.selected, eliminated: a.eliminated, timeMs: a.timeMs });
          if (idx < questions.length - 1) setIdx(idx + 1);
        }} />
      )}
      <div className="mt-6 flex items-center justify-between rounded-2xl border border-line bg-surface p-4">
        <p className="text-sm text-muted">{answered} de {questions.length} respondidas</p>
        <Button variant="accent" disabled={finishing || answered === 0} onClick={finish}>{finishing ? "Corrigindo…" : "Finalizar e ver correção"}</Button>
      </div>
    </div>
  );
}
