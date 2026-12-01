import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { runSubscriptionMaintenance } from "@/modules/subscriptions/service";

/** Rotina periódica (Cron Trigger): expira tolerâncias/cancelamentos. Protegida por segredo. */
export async function POST(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${env.SESSION_SECRET}`) return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  return NextResponse.json(await runSubscriptionMaintenance());
}
