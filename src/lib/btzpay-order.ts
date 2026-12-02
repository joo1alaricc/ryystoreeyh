import {
  completeCommerceFeatures,
  getOrderLicense,
} from "./commerce-features";
import { findOrderByBtzpayTransactionId, findProductForOrder, updateOrder } from "./db";
import { grantGitHubOrderAccess } from "./github-access";
import { notifyPaymentReceived } from "./notification-events";
import { isBtzpayPaidStatus, toBtzpayAmount } from "./btzpay";
import type { BtzpayCallbackData } from "./btzpay.types";
import { sendStoreOrderPaymentEmail } from "./store-notification-emails";
import { sendPurchaseConfirmationEmail } from "./transactional-emails";

export async function completeBtzpayOrder(
  payload: BtzpayCallbackData,
  requestUrl: string
) {
  const order = await findOrderByBtzpayTransactionId(payload.transactionId);
  if (!order || order.gateway !== "btzpay") throw new Error("Order not found");
  if (order.status === "paid") {
    const product = await findProductForOrder(order);
    if (
      order.githubUsername &&
      (order.githubAccessStatus === "pending" ||
        order.githubAccessStatus === "error")
    ) {
      await grantGitHubOrderAccess(order, product);
    }
    return order;
  }
  if (!isBtzpayPaidStatus(payload.status)) {
    throw new Error(`BTZPay payment is ${payload.status || "unknown"}`);
  }
  // BTZPay may add its own fee on top (totalAmount), so only reject underpayment.
  if (
    payload.amount !== undefined &&
    Number.isFinite(payload.amount) &&
    payload.amount < toBtzpayAmount(order.amount)
  ) {
    throw new Error("BTZPay payment amount mismatch");
  }
  const updated = await updateOrder(order.id, {
    status: "paid",
    paidAt: payload.paidAt || new Date().toISOString(),
    paymentFailureDetails: null,
  });
  if (!updated) throw new Error("Could not update order");
  const product = await findProductForOrder(order);
  await completeCommerceFeatures(updated, product);
  const license = await getOrderLicense(updated.userId, updated.id);
  await notifyPaymentReceived(updated);
  await sendStoreOrderPaymentEmail({ order: updated });
  await sendPurchaseConfirmationEmail({
    order: updated,
    deliveryContent: product?.deliveryContent,
    licenseKey: license?.title,
    license,
    requestUrl,
  });
  return updated;
}
