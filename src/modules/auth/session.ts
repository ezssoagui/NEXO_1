import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { and, eq, gt, isNull } from "drizzle-orm";
import { env } from "@/lib/env";
import { getDb, schema } from "@/lib/db";

export const SESSION_COOKIE = "nexo_session";
const TTL_DAYS = 30;
const key = () => new TextEncoder().encode(env.SESSION_SECRET);

export type Session = { sid: string; userId: string; mfaVerified: boolean; roles: string[] };

export async function createSession(userId: string, mfaVerified = false): Promise<void> {
  const db = await getDb();
  const expiresAt = new Date(Date.now() + TTL_DAYS * 86_400_000);
  const [row] = await db.insert(schema.authSessions).values({ userId, mfaVerified, expiresAt }).returning({ id: schema.authSessions.id });
  const token = await new SignJWT({ sid: row.id, sub: userId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(expiresAt).sign(key());
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, { httpOnly: true, secure: env.NEXO_ENV !== "local", sameSite: "lax", path: "/", expires: expiresAt });
}

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    const sid = String(payload.sid);
    const db = await getDb();
    const [s] = await db
      .select()
      .from(schema.authSessions)
      .where(and(eq(schema.authSessions.id, sid), isNull(schema.authSessions.revokedAt), gt(schema.authSessions.expiresAt, new Date())));
    if (!s) return null;
    const roles = await db.select({ role: schema.roles.role }).from(schema.roles).where(eq(schema.roles.userId, s.userId));
    return { sid, userId: s.userId, mfaVerified: s.mfaVerified, roles: roles.map((r) => r.role) };
  } catch {
    return null;
  }
}

export async function markMfaVerified(sid: string) {
  const db = await getDb();
  await db.update(schema.authSessions).set({ mfaVerified: true }).where(eq(schema.authSessions.id, sid));
}

/** encerra a sessão atual: revoga no banco e expira o cookie */
export async function endSession(): Promise<void> {
  const s = await getSession();
  if (s) {
    const db = await getDb();
    await db.update(schema.authSessions).set({ revokedAt: new Date() }).where(eq(schema.authSessions.id, s.sid));
  }
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function revokeAllSessions(userId: string) {
  const db = await getDb();
  await db.update(schema.authSessions).set({ revokedAt: new Date() }).where(and(eq(schema.authSessions.userId, userId), isNull(schema.authSessions.revokedAt)));
}
