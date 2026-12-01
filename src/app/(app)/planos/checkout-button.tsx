"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button, inputClass } from "@/components/ui";

export function CheckoutButton({ planId, priced, hasSubscription }: { planId: "plus" | "pro"; priced: boolean; hasSubscription: boolean }) {
  const [open, setOpen] = useState(false);
  const [cycle, setCycle] = useState<"mensal" | "anual">("mensal");
  const [cpf, setCpf] = useState("");
  const [coupon, setCoupon] = useState("");
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  if (!priced) return <Button className="mt-6 w-full" disabled>Disponível quando os preços forem publicados</Button>;
  if (hasSubscription) return <Button className="mt-6 w-full" variant="secondary" onClick={async () => { try { const r = await api<{ message: string }>("/api/assinatura/alterar", { planId }); setError(r.message); router.refresh(); } catch (e) { setError((e as Error).message); } }}>Mudar para este plano{error && <span className="block text-[10px]">{error}</span>}</Button>;
  return (
    <div className="mt-6">
      {!open ? <Button className="w-full" onClick={() => setOpen(true)}>Assinar</Button> : (
        <div className="space-y-3">
          <div className="flex gap-2">{(["mensal", "anual"] as const).map((c) => <button key={c} type="button" onClick={() => setCycle(c)} className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold ${cycle === c ? "border-primary-2 bg-soft" : "border-line text-muted"}`}>{c === "mensal" ? "Mensal" : "Anual"}</button>)}</div>
          <input placeholder="CPF do titular (para a cobrança)" value={cpf} onChange={(e) => setCpf(e.target.value)} className={inputClass} />
          <input placeholder="Cupom (opcional)" value={coupon} onChange={(e) => setCoupon(e.target.value)} className={inputClass} />
          {error && <p className="text-xs text-danger">{error}</p>}
          <Button className="w-full" onClick={async () => {
            setError(null);
            try { const r = await api<{ checkoutUrl: string | null }>("/api/assinatura/checkout", { planId, cycle, cpf: cpf || undefined, coupon: coupon || undefined }); if (r.checkoutUrl) window.location.href = r.checkoutUrl; }
            catch (e) { setError((e as Error).message); }
          }}>Ir para o pagamento</Button>
          <p className="text-[10px] text-muted">Você será direcionado ao checkout seguro do Asaas.</p>
        </div>
      )}
    </div>
  );
}
