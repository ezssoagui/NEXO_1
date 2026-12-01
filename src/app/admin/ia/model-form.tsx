"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button, inputClass } from "@/components/ui";

export function ModelForm() {
  const [role, setRole] = useState("redacao");
  const [identifier, setIdentifier] = useState("");
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  return (
    <form className="mt-4 grid grid-cols-2 gap-2" onSubmit={async (e) => {
      e.preventDefault();
      try { await api("/api/admin/acao", { action: "modelo", role, identifier, input: input ? Number(input) : undefined, output: output ? Number(output) : undefined }); setMsg("Modelo aprovado e ativado."); router.refresh(); } catch (err) { setMsg((err as Error).message); }
    }}>
      <select value={role} onChange={(e) => setRole(e.target.value)} className={inputClass}><option value="redacao">redação</option><option value="mini">mini</option><option value="nano">nano</option><option value="embedding">embedding</option></select>
      <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="identificador" className={inputClass} required />
      <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="US$/Mtok entrada" className={inputClass} />
      <input value={output} onChange={(e) => setOutput(e.target.value)} placeholder="US$/Mtok saída" className={inputClass} />
      <Button type="submit" size="sm" className="col-span-2">Aprovar e ativar modelo</Button>
      {msg && <p className="col-span-2 text-xs text-muted">{msg}</p>}
    </form>
  );
}
