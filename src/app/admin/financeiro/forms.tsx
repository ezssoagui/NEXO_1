"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button, inputClass } from "@/components/ui";

const LABELS: Record<string, string> = { questoes_oficiais: "Questões/dia", sessoes_adaptativas: "Sessões/dia", flashcards: "Flashcards/dia", explicacoes_ativas: "Explicações/dia", redacoes_completas: "Redações/mês", reescritas: "Reescritas/mês", exercicios_discursivos: "Exercícios/mês", simulados: "Simulados/mês" };
type Plan = { id: string; name: string; limits: Record<string, number | null>; priceMonthlyCents: number | null; priceYearlyCents: number | null; version: string };

export function PlanEditor({ plans }: { plans: Plan[] }) {
  const [sel, setSel] = useState(plans[0]?.id ?? "gratuito");
  const plan = plans.find((p) => p.id === sel)!;
  const [limits, setLimits] = useState<Record<string, string>>(Object.fromEntries(Object.entries(plan.limits).map(([k, v]) => [k, v === null ? "" : String(v)])));
  const [pm, setPm] = useState(plan.priceMonthlyCents?.toString() ?? "");
  const [py, setPy] = useState(plan.priceYearlyCents?.toString() ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  const pick = (id: string) => {
    const p = plans.find((x) => x.id === id)!;
    setSel(id); setLimits(Object.fromEntries(Object.entries(p.limits).map(([k, v]) => [k, v === null ? "" : String(v)]))); setPm(p.priceMonthlyCents?.toString() ?? ""); setPy(p.priceYearlyCents?.toString() ?? "");
  };
  return (
    <div>
      <div className="mb-3 flex gap-2">{plans.map((p) => <button key={p.id} type="button" onClick={() => pick(p.id)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${sel === p.id ? "bg-primary text-white" : "bg-surface-2 text-muted"}`}>{p.name}</button>)}</div>
      <p className="mb-2 text-[11px] text-muted">Versão {plan.version}. Campo vazio = ilimitado.</p>
      <div className="grid grid-cols-2 gap-2">
        {Object.keys(LABELS).map((k) => <label key={k} className="text-[11px] text-muted">{LABELS[k]}<input value={limits[k] ?? ""} onChange={(e) => setLimits({ ...limits, [k]: e.target.value })} className={`${inputClass} mt-1`} /></label>)}
        {sel !== "gratuito" && <><label className="text-[11px] text-muted">Preço mensal (centavos)<input value={pm} onChange={(e) => setPm(e.target.value)} className={`${inputClass} mt-1`} /></label><label className="text-[11px] text-muted">Preço anual (centavos)<input value={py} onChange={(e) => setPy(e.target.value)} className={`${inputClass} mt-1`} /></label></>}
      </div>
      <Button size="sm" className="mt-3" onClick={async () => {
        try {
          await api("/api/admin/acao", { action: "plano", planId: sel, limits: Object.fromEntries(Object.entries(limits).map(([k, v]) => [k, v === "" ? null : Number(v)])), priceMonthlyCents: sel === "gratuito" ? undefined : pm === "" ? null : Number(pm), priceYearlyCents: sel === "gratuito" ? undefined : py === "" ? null : Number(py) });
          setMsg("Plano atualizado (nova versão registrada)."); router.refresh();
        } catch (e) { setMsg((e as Error).message); }
      }}>Salvar plano</Button>
      {msg && <p className="mt-2 text-xs text-muted">{msg}</p>}
    </div>
  );
}

export function ExpenseForm({ month }: { month: string }) {
  const [category, setCategory] = useState("infraestrutura");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [isEstimate, setIsEstimate] = useState(false);
  const router = useRouter();
  return (
    <form className="mt-3 grid grid-cols-2 gap-2" onSubmit={async (e) => { e.preventDefault(); await api("/api/admin/acao", { action: "despesa", category, month, amountCents: Math.round(Number(amount.replace(",", ".")) * 100), description: description || undefined, isEstimate }); setAmount(""); setDescription(""); router.refresh(); }}>
      <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass}>{["infraestrutura", "marketing", "contabilidade", "tributos", "outros"].map((c) => <option key={c}>{c}</option>)}</select>
      <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Valor (R$)" className={inputClass} required />
      <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descrição" className={`${inputClass} col-span-2`} />
      <label className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={isEstimate} onChange={(e) => setIsEstimate(e.target.checked)} /> Estimado</label>
      <Button type="submit" size="sm">Registrar</Button>
    </form>
  );
}

export function CouponForm() {
  const [code, setCode] = useState("");
  const [pctOff, setPct] = useState("10");
  const [maxUses, setMax] = useState("");
  const router = useRouter();
  return (
    <form className="mt-3 grid grid-cols-3 gap-2" onSubmit={async (e) => { e.preventDefault(); await api("/api/admin/acao", { action: "cupom", code, discountPct: Number(pctOff), maxUses: maxUses ? Number(maxUses) : null, active: true }); setCode(""); router.refresh(); }}>
      <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="CÓDIGO" className={inputClass} required />
      <input value={pctOff} onChange={(e) => setPct(e.target.value)} placeholder="%" className={inputClass} />
      <input value={maxUses} onChange={(e) => setMax(e.target.value)} placeholder="usos máx." className={inputClass} />
      <Button type="submit" size="sm" className="col-span-3">Salvar cupom</Button>
    </form>
  );
}
