import "server-only";
import { z } from "zod";

const schema = z.object({
  NEXO_ENV: z.enum(["local", "homologacao", "producao"]).default("local"),
  NEXT_PUBLIC_APP_URL: z.string().default("http://localhost:3000"),
  SESSION_SECRET: z.string().min(32).default("nexo-local-dev-secret-change-me-0123456789"),
  NEXO_TIMEZONE: z.string().default("America/Sao_Paulo"),
  DATABASE_URL: z.string().optional(),
  AUTH_PROVIDER: z.enum(["local", "supabase"]).default("local"),
  /** MFA: "obrigatorio_admin" (padrão, 13.3) ou "desativado" (somente fora de produção, decisão temporária dos sócios) */
  NEXO_MFA: z.enum(["obrigatorio_admin", "desativado"]).default("obrigatorio_admin"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  AI_MODEL_ESSAY: z.string().default("gpt-5.4"),
  AI_MODEL_MINI: z.string().default("gpt-5.4-mini"),
  AI_MODEL_NANO: z.string().default("gpt-5.4-nano"),
  AI_MODEL_EMBEDDING: z.string().default("text-embedding-3-small"),
  ASAAS_API_URL: z.string().default("https://sandbox.asaas.com/api/v3"),
  ASAAS_API_KEY: z.string().optional(),
  ASAAS_WEBHOOK_TOKEN: z.string().optional(),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().default("nexo-acervo"),
  NEXO_ADMIN_EMAIL: z.string().default("admin@nexo.local"),
});

const blank = (v: string | undefined) => (v === "" ? undefined : v);
export const env = schema.parse(Object.fromEntries(Object.entries(process.env).map(([k, v]) => [k, blank(v)])));

if (env.NEXO_ENV === "producao") {
  if (env.AUTH_PROVIDER !== "supabase") throw new Error("Produção exige AUTH_PROVIDER=supabase (13.3).");
  if (env.NEXO_MFA === "desativado") throw new Error("Produção exige MFA obrigatório para administradores (13.3): remova NEXO_MFA=desativado.");
  if (!env.DATABASE_URL) throw new Error("Produção exige DATABASE_URL.");
  if (env.SESSION_SECRET.startsWith("nexo-local")) throw new Error("Defina SESSION_SECRET próprio para produção.");
}

/** MFA desligado temporariamente (apenas local/homologação) */
export const mfaDisabled = () => env.NEXO_MFA === "desativado";
