import "server-only";
import path from "node:path";
import * as schema from "@/db/schema";
import { env } from "@/lib/env";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
export { schema };

type Holder = { db?: DB; ready?: Promise<DB> };
const g = globalThis as unknown as { __nexoDb?: Holder };
const holder: Holder = (g.__nexoDb ??= {});

async function connect(): Promise<DB> {
  const migrationsFolder = path.join(process.cwd(), "supabase", "migrations");
  if (env.DATABASE_URL) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const client = postgres(env.DATABASE_URL, { max: 5, prepare: false });
    return drizzle(client, { schema }) as unknown as DB;
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { vector } = await import("@electric-sql/pglite/vector");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dataDir = path.join(process.cwd(), ".data", "pglite");
  const { mkdirSync } = await import("node:fs");
  mkdirSync(path.dirname(dataDir), { recursive: true });
  const client = new PGlite(process.env.NEXO_DB_MEMORY ? "memory://" : dataDir, { extensions: { vector } });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });
  return db as unknown as DB;
}

/** Conexão única por processo. Local: PGlite migrado automaticamente; demais ambientes: Postgres (Supabase). */
export function getDb(): Promise<DB> {
  if (holder.db) return Promise.resolve(holder.db);
  holder.ready ??= connect().then((db) => (holder.db = db));
  return holder.ready;
}
