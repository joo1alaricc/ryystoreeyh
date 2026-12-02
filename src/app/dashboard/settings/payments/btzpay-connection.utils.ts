import type { PayPalMode } from "@/lib/types";
import type { StripeConnectionResponse } from "./page.types";

export async function fetchBtzpayConnection(
  mode: PayPalMode
): Promise<StripeConnectionResponse> {
  const response = await fetch(`/api/payments/btzpay/connect?mode=${mode}`);
  const data = (await response.json()) as StripeConnectionResponse;
  if (!response.ok) throw new Error(data.error || "BTZPay request failed");
  return data;
}
