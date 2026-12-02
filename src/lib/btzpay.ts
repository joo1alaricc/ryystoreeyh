import { timingSafeEqual } from "crypto";
import type {
  BtzpayCallbackData,
  BtzpayCreateInput,
  BtzpayTransaction,
} from "./btzpay.types";

export const BTZPAY_BASE_URL = "https://web.btzpay.my.id";
export const BTZPAY_CURRENCY = "IDR";
/** QRIS payment window: 15 minutes. */
export const BTZPAY_TIMEOUT_MS = 15 * 60 * 1000;

/** Order amounts are stored in hundredths of the currency unit; IDR has none. */
export function toBtzpayAmount(amountCents: number): number {
  return Math.round(amountCents / 100);
}

export async function createBtzpayTransaction(
  input: BtzpayCreateInput
): Promise<BtzpayTransaction> {
  const response = await fetch(`${BTZPAY_BASE_URL}/api/qris/create`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      apikey: input.apikey,
      amount: input.amount,
      ...(input.fee !== undefined ? { fee: input.fee } : {}),
      notes: input.notes,
      timeout: input.timeoutMs,
      callback_url: input.callbackUrl,
      return_url: input.returnUrl,
      metadata: input.metadata,
      customerInfo: {
        name: input.customer.name || "",
        email: input.customer.email,
        phone: "",
      },
      accountNumber: "",
      accountName: "",
      bankCode: null,
      additionalInfo: null,
    }),
  });
  const body = (await response.json().catch(() => null)) as {
    success?: boolean;
    message?: string;
    error?: string;
    data?: BtzpayTransaction;
  } | null;
  if (!response.ok || !body?.success || !body.data?.transactionId) {
    throw new Error(
      body?.message || body?.error || "BTZPay could not create the payment"
    );
  }
  return body.data;
}

export async function cancelBtzpayTransaction(
  transactionId: string,
  apikey: string
): Promise<void> {
  await fetch(
    `${BTZPAY_BASE_URL}/api/qris/cancel/${encodeURIComponent(transactionId)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ apikey, reason: "cancelled_by_user" }),
    }
  );
}

/** Renders a QRIS string as a PNG through BTZPay's QR generator. */
export async function renderBtzpayQrPng(qrisString: string): Promise<Response> {
  return fetch(`${BTZPAY_BASE_URL}/api/qris/create-qr-code`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      data: qrisString,
      size: "500x500",
      style: "4",
      color: "0f1056",
      format: "png",
      pngMode: "native",
      viewer: "0",
    }),
  });
}

export function matchesBtzpayWebhookToken(
  candidate: string,
  expected: string
): boolean {
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const PAID_STATUSES = new Set(["sukses", "success", "paid", "settlement"]);

export function isBtzpayPaidStatus(status: string | undefined): boolean {
  return PAID_STATUSES.has((status || "").trim().toLowerCase());
}

/** Accepts `{ data: {...} }` or a flat payload. */
export function parseBtzpayCallback(payload: string): BtzpayCallbackData {
  const json = JSON.parse(payload) as Record<string, unknown>;
  const data = (
    json && typeof json.data === "object" && json.data ? json.data : json
  ) as Record<string, unknown>;
  const transactionId = data.transactionId;
  if (typeof transactionId !== "string" || !transactionId) {
    throw new Error("Invalid BTZPay callback payload");
  }
  return {
    transactionId,
    amount: data.amount === undefined ? undefined : Number(data.amount),
    status: String(data.status ?? ""),
    paidAt: typeof data.paidAt === "string" ? data.paidAt : undefined,
  };
}
