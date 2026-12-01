import { NextResponse } from "next/server";
import { verifyWebhookToken } from "@/integrations/asaas/client";
import { processWebhook } from "@/modules/subscriptions/service";

/** Webhook autenticado e idempotente (15.9). Responde 200 a duplicados para evitar reenvio infinito. */
export async function POST(req: Request) {
  if (!verifyWebhookToken(req.headers.get("asaas-access-token"))) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  const payload = await req.json().catch(() => null);
  if (!payload?.event) return NextResponse.json({ error: "payload inválido" }, { status: 400 });
  try {
    const r = await processWebhook("asaas", payload);
    return NextResponse.json(r);
  } catch {
    return NextResponse.json({ error: "falha ao processar" }, { status: 500 });
  }
}
