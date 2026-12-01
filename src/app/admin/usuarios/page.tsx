import Link from "next/link";
import { listUsers } from "@/modules/admin/service";
import { Badge, Card, PageHeader, inputClass } from "@/components/ui";
import { formatDate } from "@/lib/utils";
import type { PlanId } from "@/config/plans";

export default async function AdminUsuarios({ searchParams }: { searchParams: Promise<{ q?: string; plano?: string; status?: string }> }) {
  const sp = await searchParams;
  const users = await listUsers({ q: sp.q, plan: (sp.plano as PlanId) || undefined, status: sp.status || undefined });
  return (
    <div>
      <PageHeader title="Usuários e assinaturas" subtitle="Consulta por plano e atividade. Não há acesso a senhas nem alteração de resultados pedagógicos." />
      <form className="mb-4 flex flex-wrap gap-2" method="get">
        <input name="q" defaultValue={sp.q} placeholder="Nome ou e-mail" className={`${inputClass} max-w-xs`} />
        <select name="plano" defaultValue={sp.plano ?? ""} className={`${inputClass} max-w-[160px]`}><option value="">Todos os planos</option><option value="gratuito">Gratuito</option><option value="plus">Plus</option><option value="pro">Pro</option></select>
        <select name="status" defaultValue={sp.status ?? ""} className={`${inputClass} max-w-[160px]`}><option value="">Todos</option><option value="ativo">Ativos</option><option value="suspenso">Suspensos</option></select>
        <button className="rounded-xl bg-primary px-4 text-sm font-semibold text-white">Filtrar</button>
      </form>
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="p-3">Nome</th><th>E-mail</th><th>Plano</th><th>ENEM</th><th>Status</th><th>Última atividade</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-line last:border-0">
                <td className="p-3"><Link href={`/admin/usuarios/${u.id}`} className="font-semibold text-link">{u.name}</Link>{u.isMinor && <Badge tone="accent" className="ml-2">menor</Badge>}</td>
                <td className="text-muted">{u.email}</td>
                <td><Badge tone={u.plan === "gratuito" ? "neutral" : "soft"}>{u.plan}{u.planSource === "concessao" ? " (concessão)" : ""}</Badge></td>
                <td className="text-muted">{u.enemTargetYear}</td>
                <td><Badge tone={u.status === "ativo" ? "success" : "danger"}>{u.status}</Badge></td>
                <td className="text-muted">{u.lastActive ? formatDate(u.lastActive) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
