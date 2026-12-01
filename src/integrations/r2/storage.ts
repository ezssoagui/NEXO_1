import "server-only";
/** Arquivos do acervo (imagens de questões, materiais) no Cloudflare R2; local: /public/acervo. */
import { env } from "@/lib/env";

export function assetUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  if (/^https?:\/\//.test(key) || key.startsWith("/")) return key;
  if (env.R2_ACCOUNT_ID) return `https://${env.R2_BUCKET}.${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${encodeURIComponent(key)}`;
  return `/acervo/${key}`;
}
