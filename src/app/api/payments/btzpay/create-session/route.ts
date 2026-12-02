import { cookies } from "next/headers";
import { effectiveProduct } from "@/lib/product-variants";
import { z } from "zod";
import {
  findAffiliateByCode,
  resolveDiscount,
  subscribeCheckoutCustomer,
} from "@/lib/commerce-features";
import {
  createOrder,
  findProductById,
  updateOrder,
} from "@/lib/db";
import { getBtzpayCredentials } from "@/lib/payment-credentials";
import { notifyInvoiceCreated } from "@/lib/notification-events";
import { isSubscriptionProduct } from "@/lib/product-billing";
import { calculateCheckoutPricing } from "@/lib/product-pricing";
import { getRuntimeAbsoluteUrl } from "@/lib/runtime-env";
import {
  BTZPAY_CURRENCY,
  BTZPAY_TIMEOUT_MS,
  createBtzpayTransaction,
  toBtzpayAmount,
} from "@/lib/btzpay";
import { jsonError, uid } from "@/lib/utils";
import { getStoreById } from "@/lib/stores";
import { affiliateCookieMatchesStore } from "@/lib/affiliate-settings.utils";
import { resolveProductCheckoutPrice } from "@/lib/custom-product-amount";
import { checkoutCustomDataSchema } from "@/lib/checkout-custom-data";
import { assertSeatAddOnOrder, resolveCheckoutConfiguration, SeatAddOnError } from "@/lib/seat-addons";

const schema = z.object({
  productId: z.string().min(1),
  customAmount: z.number().int().min(0).max(1_000_000_000).optional(),
  customerEmail: z.string().email(),
  customerName: z.string().max(120).optional(),
  discountCode: z.string().max(60).optional(),
  affiliateCode: z.string().max(80).optional(),
  marketingOptIn: z.boolean().optional(),
  custom: checkoutCustomDataSchema.optional(),
});

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid input");
    }
    const loadedProduct = await findProductById(parsed.data.productId);
    const product = loadedProduct && effectiveProduct(loadedProduct, parsed.data.custom);
    if (!product || product.status !== "published") {
      return jsonError("Product not available", 404);
    }
    if (isSubscriptionProduct(product)) {
      return jsonError("BTZPay does not support subscriptions", 400);
    }
    if (product.currency.toUpperCase() !== BTZPAY_CURRENCY) {
      return jsonError("BTZPay only supports IDR products", 400);
    }
    const basePrice = resolveProductCheckoutPrice(
      product,
      parsed.data.customAmount,
    );
    const { configuration, seatAddOn } = await resolveCheckoutConfiguration(
      product,
      parsed.data.custom,
      basePrice,
    );
    assertSeatAddOnOrder(seatAddOn, configuration, parsed.data.customerEmail);
    const checkoutPrice = configuration.price;
    const store = await getStoreById(product.storeId, product.userId);
    if (store?.paymentGateway !== "btzpay") {
      return jsonError("BTZPay is not enabled for this store", 409);
    }
    const connection = await getBtzpayCredentials(
      product.userId,
      product.environment,
      product.storeId
    );
    if (!connection) {
      return jsonError("Seller has not configured BTZPay yet", 400);
    }
    const discount = await resolveDiscount(
      product.userId,
      parsed.data.discountCode,
      checkoutPrice,
      product.id,
      product.storeId,
      product.environment
    );
    const cookieJar = await cookies();
    const affiliateCookie = cookieJar.get("paymug_affiliate")?.value.split(":");
    const affiliateCode =
      affiliateCookieMatchesStore(
        affiliateCookie?.[0],
        product.userId,
        product.storeId
      )
        ? affiliateCookie?.[1]
        : undefined;
    const affiliate = await findAffiliateByCode(
      product.userId,
      parsed.data.affiliateCode || affiliateCode,
      product.storeId,
      product.environment
    );
    const pricing = calculateCheckoutPricing(
      product,
      discount?.amount,
      checkoutPrice,
    );
    if (pricing.total === 0) {
      return jsonError("This purchase is free and does not require payment", 400);
    }
    if (pricing.total % 100 !== 0) {
      return jsonError("BTZPay amounts must be whole IDR", 400);
    }
    if (parsed.data.marketingOptIn) {
      await subscribeCheckoutCustomer(
        product.userId,
        parsed.data.customerEmail,
        parsed.data.customerName,
        product.environment
      );
    }
    const order = await createOrder({
      id: uid(),
      userId: product.userId,
      storeId: product.storeId,
      productId: product.id,
      productName: product.name,
      variantId: product.variantId,
      variantName: product.variantName,
      productDescription: product.description,
      productPrice: checkoutPrice,
      deliveryContent: product.deliveryContent,
      productFiles: product.productFiles,
      githubRepoOwner: product.githubRepoOwner,
      githubRepoName: product.githubRepoName,
      amount: pricing.total,
      currency: product.currency,
      status: "pending",
      customerEmail: parsed.data.customerEmail,
      customerName: parsed.data.customerName,
      custom: configuration.custom,
      discountCode: discount?.code,
      discountAmount: pricing.discountAmount,
      transactionFeeAmount: pricing.transactionFeeAmount,
      affiliateId: affiliate?.id,
      environment: connection.mode,
      gateway: "btzpay",
      createdAt: new Date().toISOString(),
      githubAccessStatus:
        product.githubRepoOwner && product.githubRepoName
          ? "pending"
          : "not_required",
      githubAccessManaged: false,
    });
    const successUrl = await getRuntimeAbsoluteUrl(
      `/checkout/success?orderId=${encodeURIComponent(order.id)}`,
      request.url
    );
    if (!connection.webhookSecret) {
      await updateOrder(order.id, {
        status: "failed",
        paymentFailureDetails: "BTZPAY_WEBHOOK_SECRET is not configured",
      });
      return jsonError("Seller has not finished configuring BTZPay", 400);
    }
    const callbackUrl = await getRuntimeAbsoluteUrl(
      `/api/webhooks/btzpay/${encodeURIComponent(connection.webhookSecret)}`,
      request.url
    );
    let transaction;
    try {
      transaction = await createBtzpayTransaction({
        apikey: connection.apiKey,
        amount: toBtzpayAmount(pricing.total),
        fee: connection.fee,
        notes: `Order ${order.id.slice(0, 8)} - ${product.name}`.slice(0, 120),
        timeoutMs: BTZPAY_TIMEOUT_MS,
        callbackUrl,
        returnUrl: successUrl,
        metadata: { orderId: order.id, productName: product.name },
        customer: {
          name: parsed.data.customerName,
          email: parsed.data.customerEmail,
        },
      });
    } catch (gatewayError) {
      await updateOrder(order.id, {
        status: "failed",
        paymentFailureDetails:
          gatewayError instanceof Error
            ? gatewayError.message
            : "BTZPay could not create the payment",
      });
      throw gatewayError;
    }
    await updateOrder(order.id, { btzpayTransactionId: transaction.transactionId });
    await notifyInvoiceCreated(order);
    return Response.json({
      orderId: order.id,
      paymentUrl: transaction.paymentUrl,
      qrisString: transaction.qrisString || undefined,
      expiredAt: transaction.expiredAt,
      totalAmount: transaction.totalAmount,
    });
  } catch (error) {
    if (error instanceof SeatAddOnError) return jsonError(error.message, 400);
    const message =
      error instanceof Error ? error.message : "Failed to start BTZPay checkout";
    console.error("btzpay create-session error:", message);
    return jsonError(message, 500);
  }
}
