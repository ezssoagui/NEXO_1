import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { supabaseConfigured, supabaseGoogleUrl } from "@/integrations/supabase/auth";

/** Login Google via Supabase Auth (13.3); indisponível no provedor local */
export async function GET(req: Request) {
  if (env.AUTH_PROVIDER !== "supabase" || !supabaseConfigured()) return NextResponse.redirect(new URL("/entrar", req.url));
  const url = await supabaseGoogleUrl(`${env.NEXT_PUBLIC_APP_URL}/api/auth/callback`);
  return NextResponse.redirect(url);
}
