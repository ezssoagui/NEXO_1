"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button } from "@/components/ui";

/** botão genérico de ação administrativa (POST /api/admin/acao) */
export function AdminAction({ payload, label, variant = "secondary", confirm }: { payload: Record<string, unknown>; label: string; variant?: "primary" | "secondary" | "ghost" | "danger" | "soft"; confirm?: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button size="sm" variant={variant} disabled={busy} onClick={async () => {
        if (confirm && !window.confirm(confirm)) return;
        setBusy(true); setMsg(null);
        try { await api("/api/admin/acao", payload); router.refresh(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
      }}>{label}</Button>
      {msg && <span className="max-w-xs text-[11px] text-danger">{msg}</span>}
    </span>
  );
}
