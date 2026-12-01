import { NextResponse } from "next/server";
import { requireApiUser } from "@/modules/auth/guards";
import { exportUserData } from "@/modules/privacy/service";

/** cópia dos dados do titular (LGPD, 13.6) */
export async function GET() {
  const u = await requireApiUser().catch(() => null);
  if (!u) return NextResponse.json({ error: "Faça login." }, { status: 401 });
  const data = await exportUserData(u.userId);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="nexo-meus-dados-${new Date().toISOString().slice(0, 10)}.json"` },
  });
}
