import { aiDashboard } from "@/modules/admin/ai";
import { listModels, promptRegistry } from "@/modules/admin/service";
import { aiConfigured } from "@/integrations/openai/client";
import { Badge, Card, CardHeader, Notice, PageHeader, Stat } from "@/components/ui";
import { AdminAction } from "@/components/admin/action-button";
import { ModelForm } from "./model-form";
import { formatDate } from "@/lib/utils";

/** Acompanhamento de IA (7.10): custos por função/plano, modelos, tokens, latência, erros, reportes; rollback de prompts */
export default async function AdminIA() {
  const [d, models, prompts] = await Promise.all([aiDashboard(30), listModels(), promptRegistry()]);
  const calls = d.byFeature.reduce((s, r) => s + r.calls, 0);
  return (
    <div>
      <PageHeader title="Inteligência artificial" subtitle="Últimos 30 dias. Nenhuma troca de modelo ou redução de qualidade ocorre automaticamente." />
      {!aiConfigured() && <Notice tone="accent" className="mb-6">OPENAI_API_KEY não configurada: funções de IA operam como "indisponível" (ou simuladas no ambiente local), sem consumo de franquia.</Notice>}
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Card><Stat label="Chamadas" value={calls} /></Card>
        <Card><Stat label="Custo no mês" value={`US$ ${d.monthCostUsd.toFixed(2)}`} hint="estimado" /></Card>
        <Card><Stat label="Saídas inválidas" value={d.invalid} /></Card>
        <Card><Stat label="Reportes de estudantes" value={d.reported} /></Card>
      </div>
      <Card className="mb-6 overflow-x-auto">
        <CardHeader title="Por função e modelo" />
        <table className="w-full text-sm"><thead><tr className="text-left text-xs text-muted"><th className="py-2">Função</th><th>Modelo</th><th>Status</th><th>Chamadas</th><th>Tokens (in/out)</th><th>Custo US$</th><th>Latência</th></tr></thead>
          <tbody>{d.byFeature.map((r, i) => <tr key={i} className="border-t border-line"><td className="py-2">{r.feature}</td><td>{r.model}</td><td><Badge tone={r.status === "ok" ? "success" : r.status === "simulado" ? "accent" : "danger"}>{r.status}</Badge></td><td>{r.calls}</td><td>{r.input}/{r.output}</td><td>{Number(r.cost).toFixed(4)}</td><td>{r.latency} ms</td></tr>)}</tbody>
        </table>
        <h3 className="mt-6 text-sm font-bold text-ink">Por plano</h3>
        {d.byPlan.map((r) => <p key={r.plan ?? "admin"} className="text-sm text-muted">{r.plan ?? "administrativo"}: {r.calls} chamadas · {r.users} usuários · US$ {Number(r.cost).toFixed(4)}</p>)}
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Modelos" subtitle="Identificadores, disponibilidade e preço devem ser confirmados antes de produção (7.2)." />
          <ul className="space-y-1 text-sm">{models.map((m) => <li key={m.id} className="flex justify-between border-t border-line py-1.5"><span>{m.role}: <strong>{m.identifier}</strong></span><span className="text-xs text-muted">{m.active ? "ativo" : "inativo"} · {formatDate(m.createdAt)}</span></li>)}</ul>
          <ModelForm />
        </Card>
        <Card>
          <CardHeader title="Versões de prompt" subtitle="Ative uma versão para rollback; cada uso registra a versão." />
          {prompts.map((p) => (
            <div key={p.feature} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2 text-sm">
              <span>{p.feature} · ativa: <strong>{p.active}</strong></span>
              <div className="flex gap-1">{p.versions.filter((v) => v !== p.active).map((v) => <AdminAction key={v} label={`Ativar ${v}`} payload={{ action: "prompt", feature: p.feature, version: v }} variant="ghost" />)}</div>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
