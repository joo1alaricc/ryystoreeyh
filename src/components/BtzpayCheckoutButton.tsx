"use client";

import { useEffect, useState } from "react";
import { Alert, Button } from "./ui";
import type {
  BtzpayCheckoutButtonProps,
  BtzpayCheckoutResponse,
} from "./BtzpayCheckoutButton.types";

export function BtzpayCheckoutButton({
  disabled,
  label = "Bayar dengan QRIS",
  ...details
}: BtzpayCheckoutButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<BtzpayCheckoutResponse | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);

  async function checkout() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/payments/btzpay/create-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(details),
      });
      const data = (await response.json()) as BtzpayCheckoutResponse;
      if (!response.ok || !data.orderId) {
        throw new Error(data.error || "Tidak bisa memulai pembayaran");
      }
      if (!data.qrisString && data.paymentUrl) {
        window.location.href = data.paymentUrl;
        return;
      }
      setSession(data);
    } catch (checkoutError) {
      setError(
        checkoutError instanceof Error
          ? checkoutError.message
          : "Tidak bisa memulai pembayaran"
      );
    }
    setLoading(false);
  }

  // Render the QR image through our proxy.
  useEffect(() => {
    if (!session?.qrisString) return;
    let objectUrl: string | undefined;
    let cancelled = false;
    fetch("/api/payments/btzpay/qr", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ qrisString: session.qrisString }),
    })
      .then((response) => (response.ok ? response.blob() : Promise.reject()))
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setQrUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled && session.paymentUrl) {
          window.location.href = session.paymentUrl;
        }
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [session]);

  // Poll until the callback marks the order paid.
  useEffect(() => {
    if (!session?.orderId) return;
    const orderId = session.orderId;
    const timer = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/orders/${orderId}/public`);
        if (!response.ok) return;
        const { order } = (await response.json()) as {
          order?: { status?: string };
        };
        if (order?.status === "paid") {
          window.location.href = `/checkout/success?orderId=${encodeURIComponent(orderId)}`;
        }
      } catch {
        /* keep polling */
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [session]);

  if (session) {
    return (
      <div className="space-y-3 rounded-xl border border-border p-4 text-center">
        <p className="text-sm font-semibold">Scan QRIS untuk membayar</p>
        {qrUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrUrl}
            alt="QRIS"
            className="mx-auto h-64 w-64 rounded-lg bg-white p-2"
          />
        ) : (
          <p className="py-16 text-sm text-muted">Memuat QR…</p>
        )}
        {session.totalAmount ? (
          <p className="text-sm">
            Total:{" "}
            <strong>
              Rp{session.totalAmount.toLocaleString("id-ID")}
            </strong>
          </p>
        ) : null}
        <p className="text-xs text-muted">
          Halaman ini otomatis lanjut setelah pembayaran terdeteksi.
        </p>
        {session.paymentUrl && (
          <a
            href={session.paymentUrl}
            className="block text-xs text-accent underline"
          >
            Buka halaman pembayaran
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {error && <Alert>{error}</Alert>}
      <Button
        type="button"
        className="w-full bg-accent hover:bg-accent-hover"
        disabled={disabled || loading}
        onClick={checkout}
      >
        {loading ? "Membuat QRIS…" : label}
      </Button>
    </div>
  );
}
