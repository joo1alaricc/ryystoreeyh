import { getSessionUser } from "@/lib/auth";
import {
  getBtzpayEnvStatus,
  getBtzpayRequiredEnvKeys,
  getBtzpayCredentials,
} from "@/lib/payment-credentials";
import { jsonError } from "@/lib/utils";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return jsonError("Unauthorized", 401);
  const requestedMode = new URL(request.url).searchParams.get("mode");
  const mode =
    requestedMode === "live" || requestedMode === "sandbox"
      ? requestedMode
      : user.environment;
  const [status, credentials] = await Promise.all([
    getBtzpayEnvStatus(),
    getBtzpayCredentials(user.id, mode),
  ]);
  return Response.json({
    connected: status.credentialsConfigured && status.webhookSecretConfigured,
    mode,
    webhookConfigured: status.webhookSecretConfigured,
    // The secret itself is never returned; the path token is shown masked.
    webhookUrl: credentials?.webhookSecret
      ? new URL("/api/webhooks/btzpay/<BTZPAY_WEBHOOK_SECRET>", request.url).toString()
      : undefined,
    requiredEnvVars: getBtzpayRequiredEnvKeys(),
    configuredEnvVars: status.configuredEnvVars,
    missingEnvVars: status.missingEnvVars,
  });
}

export async function POST() {
  return jsonError(
    "BTZPay is configured through environment variables (BTZPAY_APIKEY and BTZPAY_WEBHOOK_SECRET).",
    400
  );
}
