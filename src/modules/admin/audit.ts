import "server-only";
import { getDb, schema } from "@/lib/db";

/** Trilha de auditoria de ações administrativas e sensíveis (12.4, 15.3). */
export async function audit(actorId: string | null, action: string, targetKind?: string, targetId?: string, details?: unknown) {
  const db = await getDb();
  await db.insert(schema.auditLogs).values({ actorId, action, targetKind, targetId, details: details as object | undefined });
}

/** Alertas deduplicados (12.7) */
export async function raiseAlert(kind: string, severity: "info" | "preventivo" | "prioritario" | "critico", message: string, dedupeKey: string) {
  const db = await getDb();
  await db.insert(schema.alerts).values({ kind, severity, message, dedupeKey }).onConflictDoNothing();
}
