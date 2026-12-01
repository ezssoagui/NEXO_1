"use client";
import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { CorrectionPanel, type Correction, type PlayerQuestion } from "@/components/domain/question-player";

export function ListResult({ corrections, questions }: { corrections: Correction[]; questions: PlayerQuestion[] }) {
  const [open, setOpen] = useState<string | null>(corrections.find((c) => !c.isCorrect)?.questionId ?? corrections[0]?.questionId ?? null);
  const byQ = new Map(corrections.map((c) => [c.questionId, c]));
  return (
    <div className="space-y-3">
      {questions.map((q, i) => {
        const c = byQ.get(q.id);
        return (
          <div key={q.id} className="rounded-2xl border border-line bg-surface">
            <button type="button" onClick={() => setOpen(open === q.id ? null : q.id)} className="flex w-full items-center gap-3 p-4 text-left">
              {c ? (c.isCorrect ? <CheckCircle2 className="h-5 w-5 text-success" /> : <XCircle className="h-5 w-5 text-danger" />) : <span className="h-5 w-5 rounded-full border border-line-strong" />}
              <span className="text-sm font-semibold text-ink">Questão {i + 1}</span>
              <span className="truncate text-xs text-muted">{q.stem}</span>
              <span className={cn("ml-auto text-xs font-semibold", c ? (c.isCorrect ? "text-success" : "text-danger") : "text-muted")}>{c ? `Sua resposta: ${c.selected} · Gabarito: ${c.answerKey}` : "Em branco"}</span>
            </button>
            {open === q.id && c && <div className="border-t border-line px-4 pb-4"><CorrectionPanel c={c} areaCode={q.areaCode} /></div>}
          </div>
        );
      })}
    </div>
  );
}
