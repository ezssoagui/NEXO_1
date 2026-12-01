/** Recria o banco LOCAL (PGlite em .data/pglite). Recusa-se a rodar com DATABASE_URL definido. */
import { rmSync, existsSync } from "node:fs";
import path from "node:path";

if (process.env.DATABASE_URL) {
  console.error("Recusado: DATABASE_URL definido. Este script só recria o banco local.");
  process.exit(1);
}
const dir = path.join(process.cwd(), ".data", "pglite");
if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
console.log("✓ banco local removido; rode `npm run db:seed` para recriar.");
