import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { supabaseExchangeCode } from "@/integrations/supabase/auth";
import { createSession } from "@/modules/auth/session";
import { getDb, schema } from "@/lib/db";

/** Retorno do OAuth: se o perfil ainda não existe, o estudante completa o cadastro mínimo */
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/entrar", req.url));
  const u = await supabaseExchangeCode(code);
  const db = await getDb();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, u.userId));
  await createSession(u.userId);
  return NextResponse.redirect(new URL(profile ? "/inicio" : "/completar-cadastro", req.url));
}
