import type { StripeCheckoutDetails } from "./StripeCheckoutButton.types";

export type BtzpayCheckoutDetails = StripeCheckoutDetails;

export interface BtzpayCheckoutButtonProps extends BtzpayCheckoutDetails {
  disabled: boolean;
  label?: string;
}

export interface BtzpayCheckoutResponse {
  orderId?: string;
  paymentUrl?: string;
  qrisString?: string;
  expiredAt?: string;
  totalAmount?: number;
  error?: string;
}
