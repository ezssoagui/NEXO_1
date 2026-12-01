import "server-only";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getSession, type Session } from "./session";
import { AppError, forbidden, unauthorized } from "@/lib/errors";
import { mfaDisabled } from "@/lib/env";

export type CurrentUser = Session & { profile: typeof schema.profiles.$inferSelect; isAdmin: boolean };

export async function currentUser(): Promise<CurrentUser | null> {
  const s = await getSession();
  if (!s) return null;
  const db = await getDb();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, s.userId));
  if (!profile) return null;
  return { ...s, profile, isAdmin: s.roles.includes("admin") };
}

/** páginas: redireciona para login */
export async function requirePageUser(): Promise<CurrentUser> {
  const u = await currentUser();
  if (!u) redirect("/entrar");
  if (u.profile.status === "suspenso") redirect("/conta-suspensa");
  return u;
}

/** MFA obrigatório para administrador (13.3) */
export async function requirePageAdmin(): Promise<CurrentUser> {
  const u = await requirePageUser();
  if (!u.isAdmin) redirect("/inicio");
  if (!u.mfaVerified && !mfaDisabled()) redirect("/entrar/mfa?next=/admin");
  return u;
}

/** APIs: lança erro tratável */
export async function requireApiUser(): Promise<CurrentUser> {
  const u = await currentUser();
  if (!u) throw unauthorized();
  if (u.profile.status === "suspenso") throw new AppError("suspenso", "Conta suspensa. Entre em contato para contestar.", 403);
  return u;
}

export async function requireApiAdmin(): Promise<CurrentUser> {
  const u = await requireApiUser();
  if (!u.isAdmin || (!u.mfaVerified && !mfaDisabled())) throw forbidden();
  return u;
}
