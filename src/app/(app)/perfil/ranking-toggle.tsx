"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

export function RankingToggle({ optIn, isMinor }: { optIn: boolean; isMinor: boolean }) {
  const [on, setOn] = useState(optIn);
  const router = useRouter();
  return (
    <label className="mb-4 flex items-start gap-3 rounded-xl bg-surface-2 p-3 text-sm text-ink">
      <input type="checkbox" checked={on} onChange={async (e) => { setOn(e.target.checked); await api("/api/configuracoes/preferencias", { rankingOptIn: e.target.checked }); router.refresh(); }} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
      <span>Participar do ranking com meu nome de exibição{isMinor ? " (desativado por padrão para menores; use um nome que não identifique você)" : ""}.</span>
    </label>
  );
}
