import { getConfig } from "@/modules/admin/service";
import { Card, PageHeader } from "@/components/ui";
import { ConfigEditor } from "./config-editor";
import { formatDateTime } from "@/lib/utils";

/** Parâmetros configuráveis e versionados (A.3 regra 7): orçamento de IA, datas do ENEM, gêmeas, versões legais etc. */
export default async function AdminConfig() {
  const rows = await getConfig();
  return (
    <div>
      <PageHeader title="Configurações" subtitle="Cada alteração incrementa a versão e é registrada na auditoria." />
      <div className="space-y-3">
        {rows.map((r) => (
          <Card key={r.key} className="p-4">
            <div className="mb-2 flex justify-between text-xs text-muted"><strong className="text-sm text-ink">{r.key}</strong><span>v{r.version} · {formatDateTime(r.updatedAt)}</span></div>
            <ConfigEditor k={r.key} value={JSON.stringify(r.value, null, 2)} />
          </Card>
        ))}
        <Card className="p-4"><p className="mb-2 text-sm font-semibold text-ink">Nova chave</p><ConfigEditor k="" value="{}" isNew /></Card>
      </div>
    </div>
  );
}
