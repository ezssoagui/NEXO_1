"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { api } from "@/lib/client";
import { Button } from "@/components/ui";

export function CompleteLessonButton({ id, done }: { id: string; done: boolean }) {
  const [ok, setOk] = useState(done);
  const router = useRouter();
  return (
    <Button size="sm" variant={ok ? "soft" : "secondary"} disabled={ok} onClick={async () => { await api(`/api/aulas/${id}/concluir`, {}); setOk(true); router.refresh(); }}>
      <CheckCircle2 className="h-3.5 w-3.5" /> {ok ? "Concluída" : "Marcar como concluída"}
    </Button>
  );
}
