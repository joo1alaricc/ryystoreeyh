import { getBtzpayCredentials } from "@/lib/payment-credentials";
import { matchesBtzpayWebhookToken, parseBtzpayCallback } from "@/lib/btzpay";
import { completeBtzpayOrder } from "@/lib/btzpay-order";

type Ctx = { params: Promise<{ token: string }> };

/**
 * BTZPay callback. The token in the URL is the shared secret
 * (BTZPAY_WEBHOOK_SECRET) because the callback carries no signature.
 */
export async function POST(request: Request, { params }: Ctx) {
  const { token } = await params;
  const connection = await getBtzpayCredentials("", "live").catch(
    () => undefined
  );
  if (!connection?.webhookSecret) {
    return Response.json(
      { error: "BTZPay webhook is not configured" },
      { status: 404 }
    );
  }
  if (!matchesBtzpayWebhookToken(token, connection.webhookSecret)) {
    return Response.json({ error: "Invalid webhook token" }, { status: 401 });
  }
  try {
    const payload = parseBtzpayCallback(await request.text());
    await completeBtzpayOrder(payload, request.url);
    return Response.json({ success: true });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not process BTZPay callback",
      },
      { status: 400 }
    );
  }
}
