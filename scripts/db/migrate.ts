/** Aplica as migrações (PGlite local é migrado automaticamente ao conectar; Postgres remoto via drizzle). */
import path from "node:path";
import { env } from "@/lib/env";
import { getDb } from "@/lib/db";

async function main() {
  if (env.DATABASE_URL) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const client = postgres(env.DATABASE_URL, { max: 1 });
    await migrate(drizzle(client), { migrationsFolder: path.join(process.cwd(), "supabase", "migrations") });
    await client.end();
  } else {
    await getDb();
  }
  console.log("✓ migrações aplicadas");
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
