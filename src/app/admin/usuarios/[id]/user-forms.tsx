"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button, inputClass } from "@/components/ui";

export function UserAdminForms({ userId, suspended }: { userId: string; suspended: boolean }) {
  const [plan, setPlan] = useState<"plus" | "pro">("pro");
  const [days, setDays] = useState(30);
  const [reason, setReason] = useState("Piloto");
  const [susReason, setSusReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  const act = async (payload: Record<string, unknown>) => { try { await api("/api/admin/acao", payload); setMsg("Feito."); router.refresh(); } catch (e) { setMsg((e as Error).message); } };
  return (
    <div className="mt-5 space-y-4 border-t border-line pt-4">
      <div>
        <p className="mb-2 text-xs font-semibold text-ink">Conceder acesso temporário (piloto, campanha, parceria)</p>
        <div className="flex flex-wrap gap-2">
          <select value={plan} onChange={(e) => setPlan(e.target.value as "pro")} className={`${inputClass} w-28`}><option value="plus">Plus</option><option value="pro">Pro</option></select>
          <input type="number" value={days} onChange={(e) => setDays(Number(e.target.value))} className={`${inputClass} w-24`} aria-label="Dias" />
          <input value={reason} onChange={(e) => setReason(e.target.value)} className={`${inputClass} w-40`} aria-label="Motivo" />
          <Button size="sm" onClick={() => act({ action: "conceder_acesso", userId, planId: plan, days, reason })}>Conceder</Button>
        </div>
      </div>
      <div>
        <p className="mb-2 text-xs font-semibold text-ink">{suspended ? "Revogar suspensão" : "Suspensão justificada (passível de contestação)"}</p>
        <div className="flex flex-wrap gap-2">
          {!suspended && <input value={susReason} onChange={(e) => setSusReason(e.target.value)} placeholder="Justificativa (mín. 10 caracteres)" className={`${inputClass} flex-1`} />}
          <Button size="sm" variant={suspended ? "secondary" : "danger"} onClick={() => act({ action: "suspender", userId, suspend: !suspended, reason: suspended ? "Revogação" : susReason })}>{suspended ? "Revogar" : "Suspender"}</Button>
        </div>
      </div>
      {msg && <p className="text-xs text-muted">{msg}</p>}
    </div>
  );
}
