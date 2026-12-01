"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button } from "@/components/ui";

export function SimulateButtons({ subscriptionId }: { subscriptionId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  const fire = async (event: string) => {
    try { await api("/api/assinatura/simular", { subscriptionId, event }); setMsg(`Evento ${event} processado.`); router.refresh(); } catch (e) { setMsg((e as Error).message); }
  };
  return (
    <div className="mt-4 space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => fire("PAYMENT_CONFIRMED")}>Pagamento confirmado</Button>
        <Button size="sm" variant="secondary" onClick={() => fire("PAYMENT_OVERDUE")}>Pagamento recusado/vencido</Button>
        <Button size="sm" variant="ghost" onClick={() => fire("PAYMENT_REFUNDED")}>Estorno</Button>
      </div>
      {msg && <p className="text-xs text-muted">{msg}</p>}
      <Button size="sm" variant="soft" onClick={() => router.push("/configuracoes")}>Ver em Configurações</Button>
    </div>
  );
}
