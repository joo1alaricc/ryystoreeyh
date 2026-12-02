import { z } from "zod";
import { renderBtzpayQrPng } from "@/lib/btzpay";
import { jsonError } from "@/lib/utils";

const schema = z.object({ qrisString: z.string().min(20).max(2000) });

/** Server-side proxy so the browser never calls BTZPay directly. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid QRIS string");
  const upstream = await renderBtzpayQrPng(parsed.data.qrisString);
  if (!upstream.ok) return jsonError("Could not render QR code", 502);
  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("content-type") || "image/png",
      "Cache-Control": "no-store",
    },
  });
}
