"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button } from "@/components/ui";

export function ContentReview({ kind, id, status }: { kind: string; id: string; status: string }) {
  const [checks, setChecks] = useState({ integridade: false, qualidade: false, classificacao: kind !== "questao", direitos: false });
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  const act = async (op: string) => {
    try { await api("/api/admin/acao", { action: "conteudo", kind, id, op, checks }); router.refresh(); } catch (e) { setMsg((e as Error).message); }
  };
  return (
    <div className="flex flex-col items-end gap-2">
      {status !== "publicado" && (
        <div className="flex flex-wrap gap-3 text-[11px] text-muted">
          {(Object.keys(checks) as Array<keyof typeof checks>).map((k) => <label key={k} className="flex items-center gap-1"><input type="checkbox" checked={checks[k]} onChange={(e) => setChecks({ ...checks, [k]: e.target.checked })} /> {k}</label>)}
        </div>
      )}
      <div className="flex gap-1.5">
        {status === "rascunho" && <Button size="sm" variant="secondary" onClick={() => act("validar")}>Enviar à validação</Button>}
        {status !== "publicado" && <Button size="sm" onClick={() => act("publicar")}>Publicar</Button>}
        {status === "publicado" && <Button size="sm" variant="ghost" onClick={() => act("desativar")}>Desativar</Button>}
        {status === "em_validacao" && <Button size="sm" variant="ghost" onClick={() => act("rejeitar")}>Devolver</Button>}
      </div>
      {msg && <p className="max-w-xs text-[11px] text-danger">{msg}</p>}
    </div>
  );
}
