import { defineConfig } from "drizzle-kit";

// Gera SQL a partir de src/db/schema.ts para supabase/migrations (mesmo SQL em PGlite e Supabase).
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./supabase/migrations",
  migrations: { prefix: "index" },
});
