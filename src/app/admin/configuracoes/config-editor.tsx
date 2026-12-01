"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button, inputClass, textareaClass } from "@/components/ui";

export function ConfigEditor({ k, value, isNew = false }: { k: string; value: string; isNew?: boolean }) {
  const [key, setKey] = useState(k);
  const [v, setV] = useState(value);
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  return (
    <div>
      {isNew && <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="chave" className={`${inputClass} mb-2`} />}
      <textarea value={v} onChange={(e) => setV(e.target.value)} rows={Math.min(10, v.split("\n").length + 1)} className={`${textareaClass} font-mono text-xs`} />
      <div className="mt-2 flex items-center gap-2">
        <Button size="sm" variant="secondary" onClick={async () => {
          try { await api("/api/admin/acao", { action: "config", key, value: JSON.parse(v) }); setMsg("Salvo."); router.refresh(); } catch (e) { setMsg(e instanceof SyntaxError ? "JSON inválido." : (e as Error).message); }
        }}>Salvar</Button>
        {msg && <span className="text-xs text-muted">{msg}</span>}
      </div>
    </div>
  );
}
