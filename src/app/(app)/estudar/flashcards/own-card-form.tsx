"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button, inputClass, textareaClass } from "@/components/ui";

export function OwnCardForm() {
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      try { await api("/api/flashcards/cartoes", { front, back }); setFront(""); setBack(""); setMsg("Cartão criado."); router.refresh(); } catch (err) { setMsg((err as Error).message); }
    }}>
      <input value={front} onChange={(e) => setFront(e.target.value)} placeholder="Frente (pergunta ou conceito)" className={inputClass} maxLength={300} required />
      <textarea value={back} onChange={(e) => setBack(e.target.value)} placeholder="Verso (resposta)" rows={3} className={textareaClass} maxLength={600} required />
      {msg && <p className="text-xs text-muted">{msg}</p>}
      <Button type="submit" size="sm">Adicionar</Button>
    </form>
  );
}
