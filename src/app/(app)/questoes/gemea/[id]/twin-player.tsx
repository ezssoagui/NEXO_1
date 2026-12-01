"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { QuestionPlayer, type PlayerQuestion } from "@/components/domain/question-player";
import { Notice } from "@/components/ui";

/** Gêmea é registrada como item em bateria de 1 questão (lista própria), com correção ao final */
export function TwinPlayer({ q }: { q: PlayerQuestion }) {
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <>
      <QuestionPlayer q={{ ...q, isTwin: true }} mode="bateria" onAnswered={async ({ selected, eliminated, timeMs }) => {
        try {
          const r = await api<{ isCorrect: boolean; answerKey: string }>(`/api/questoes/gemea/${q.id}`, { selected, eliminated, timeMs });
          setMsg(r.isCorrect ? "Resposta correta! Isso conta como evidência de transferência." : `Resposta incorreta. Gabarito: ${r.answerKey}.`);
        } catch (e) {
          setMsg((e as Error).message);
        }
      }} />
      {msg && <Notice className="mt-4">{msg}</Notice>}
    </>
  );
}
