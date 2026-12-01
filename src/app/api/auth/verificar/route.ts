import { NextResponse } from "next/server";
import { verifyEmailLocal } from "@/modules/auth/service";

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  try {
    await verifyEmailLocal(token);
    return NextResponse.redirect(new URL("/entrar?verificado=1", req.url));
  } catch {
    return NextResponse.redirect(new URL("/entrar", req.url));
  }
}
