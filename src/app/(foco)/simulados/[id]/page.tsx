import { notFound, redirect } from "next/navigation";
import { requirePageUser } from "@/modules/auth/guards";
import { examQuestions, getAttempt } from "@/modules/simulations/service";
import { ExamPlayer } from "./exam-player";

export default async function SimuladoPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const { id } = await params;
  const data = await getAttempt(user.userId, id).catch(() => null);
  if (!data) notFound();
  if (data.attempt.status === "finalizado") redirect(`/simulados/${id}/resultado`);
  const questions = await examQuestions(user.userId, id);
  const elapsed = data.attempt.elapsedMs + (data.attempt.status === "em_andamento" && data.attempt.lastResumedAt ? Date.now() - data.attempt.lastResumedAt.getTime() : 0);
  return (
    <ExamPlayer
      attemptId={id}
      title={data.exam.title}
      kind={data.exam.kind}
      durationMinutes={data.exam.durationMinutes}
      elapsedMs={elapsed}
      paused={data.attempt.status === "pausado"}
      askConfidence={data.exam.kind === "diagnostico"}
      questions={questions}
      answers={data.attempt.answers as Record<string, { selected?: string | null; marked?: boolean; eliminated?: string[]; confidence?: number | null }>}
    />
  );
}
