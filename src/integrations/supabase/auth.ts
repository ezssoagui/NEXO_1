import "server-only";
/**
 * Supabase Auth (13.3): e-mail/senha e Google, e-mail verificado, recuperação, MFA.
 * O NEXO não armazena senhas próprias em produção. A sessão do app referencia o usuário do Supabase.
 */
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

export const supabaseConfigured = () => Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export function supabaseAnon() {
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) throw new Error("Supabase não configurado");
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
}

export async function supabaseSignUp(email: string, password: string, redirectTo: string) {
  const { data, error } = await supabaseAnon().auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } });
  if (error) throw new Error(error.message);
  return data.user?.id ?? null;
}

export async function supabaseSignIn(email: string, password: string) {
  const { data, error } = await supabaseAnon().auth.signInWithPassword({ email, password });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const, userId: data.user.id, emailConfirmed: Boolean(data.user.email_confirmed_at) };
}

export async function supabaseGoogleUrl(redirectTo: string) {
  const { data, error } = await supabaseAnon().auth.signInWithOAuth({ provider: "google", options: { redirectTo, skipBrowserRedirect: true } });
  if (error) throw new Error(error.message);
  return data.url;
}

export async function supabaseExchangeCode(code: string) {
  const { data, error } = await supabaseAnon().auth.exchangeCodeForSession(code);
  if (error) throw new Error(error.message);
  return { userId: data.user.id, email: data.user.email ?? "", name: (data.user.user_metadata?.full_name as string | undefined) ?? "" };
}

export async function supabaseResetPassword(email: string, redirectTo: string) {
  await supabaseAnon().auth.resetPasswordForEmail(email, { redirectTo });
}

/** cliente com chave de serviço — exclusivamente no backend (13.3, 15.2) */
export function supabaseService() {
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Supabase (service role) não configurado");
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
}
