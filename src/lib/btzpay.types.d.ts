export interface BtzpayCreateInput {
  apikey: string;
  /** Whole IDR. */
  amount: number;
  fee?: number;
  notes: string;
  timeoutMs: number;
  callbackUrl: string;
  returnUrl: string;
  metadata: Record<string, string>;
  customer: { name?: string; email: string };
}

export interface BtzpayTransaction {
  transactionId: string;
  amount: number;
  fee?: number;
  totalAmount?: number;
  qrisString?: string;
  qrisImage?: string;
  status: string;
  expiredAt?: string;
  paymentUrl?: string;
  accessKey?: string;
}

export interface BtzpayCallbackData {
  transactionId: string;
  amount?: number;
  status: string;
  paidAt?: string;
}
