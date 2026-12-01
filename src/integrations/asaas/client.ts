import "server-only";
/**
 * Adaptador Asaas (11.8, 15.9): checkout hospedado (fatura com billingType UNDEFINED),
 * assinaturas recorrentes e webhooks autenticados. Sem chave → modo de checkout simulado
 * (somente ambiente local), usado para testar os fluxos sem cobrança real.
 */
import { env } from "@/lib/env";

export const asaasConfigured = () => Boolean(env.ASAAS_API_KEY);

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${env.ASAAS_API_URL}${path}`, {
    method,
    headers: { "content-type": "application/json", access_token: env.ASAAS_API_KEY ?? "", "user-agent": "nexo-backend" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as T & { errors?: Array<{ description: string }> };
  if (!res.ok) throw new Error(`Asaas ${method} ${path}: ${res.status} ${json.errors?.map((e) => e.description).join("; ") ?? ""}`);
  return json;
}

export async function createCustomer(p: { name: string; email: string; cpfCnpj: string; externalReference: string }) {
  return call<{ id: string }>("POST", "/customers", { ...p, notificationDisabled: false });
}

export async function createSubscription(p: { customer: string; value: number; nextDueDate: string; cycle: "MONTHLY" | "YEARLY"; description: string; externalReference: string }) {
  return call<{ id: string }>("POST", "/subscriptions", { ...p, billingType: "UNDEFINED" });
}

export async function firstInvoiceUrl(subscriptionId: string): Promise<string | null> {
  const r = await call<{ data: Array<{ invoiceUrl: string }> }>("GET", `/subscriptions/${subscriptionId}/payments`);
  return r.data?.[0]?.invoiceUrl ?? null;
}

export async function cancelSubscription(subscriptionId: string) {
  return call<{ deleted: boolean }>("DELETE", `/subscriptions/${subscriptionId}`);
}

export async function updateSubscriptionValue(subscriptionId: string, value: number) {
  return call<{ id: string }>("POST", `/subscriptions/${subscriptionId}`, { value, updatePendingPayments: true });
}

export async function createOneOffCharge(p: { customer: string; value: number; dueDate: string; description: string; externalReference: string }) {
  return call<{ id: string; invoiceUrl: string }>("POST", "/payments", { ...p, billingType: "UNDEFINED" });
}

export async function refundPayment(paymentId: string) {
  return call<{ id: string }>("POST", `/payments/${paymentId}/refund`, {});
}

/** reconciliação periódica de eventos atrasados/perdidos (15.9) */
export async function listSubscriptionPayments(subscriptionId: string) {
  return call<{ data: Array<{ id: string; status: string; value: number; netValue: number; paymentDate: string | null; invoiceUrl: string }> }>("GET", `/subscriptions/${subscriptionId}/payments`);
}

/** autenticação do webhook pelo token configurado no painel Asaas (comparação em tempo constante) */
export function verifyWebhookToken(received: string | null): boolean {
  const expected = env.ASAAS_WEBHOOK_TOKEN;
  if (!expected || !received || received.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ received.charCodeAt(i);
  return diff === 0;
}
