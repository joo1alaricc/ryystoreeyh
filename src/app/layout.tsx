import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ServiceWorkerCleanup } from "@/components/ServiceWorkerCleanup";
import "./globals.css";
import CustomHeader from "./CustomHeader";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  ),
  title: {
    default: "RYY STORE | Aplikasi Premium Resmi Indonesia Harga Terjangkau",
    template: "%s · RYY STORE",
  },
  description:
    "RYY STORE menjual aplikasi premium resmi di Indonesia dengan harga terjangkau. Bayar mudah dengan QRIS, akun langsung dikirim setelah pembayaran.",
  applicationName: "RYY STORE",
  keywords: [
    "aplikasi premium",
    "aplikasi premium murah",
    "aplikasi premium resmi Indonesia",
    "langganan premium",
    "bayar QRIS",
    "RYY STORE",
  ],
  category: "commerce",
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "RYY STORE",
    title: "RYY STORE | Aplikasi Premium Resmi Indonesia Harga Terjangkau",
    description:
      "Aplikasi premium resmi dengan harga terjangkau. Bayar dengan QRIS, langsung aktif.",
  },
  twitter: {
    card: "summary",
    title: "RYY STORE | Aplikasi Premium Resmi Indonesia Harga Terjangkau",
    description:
      "Aplikasi premium resmi dengan harga terjangkau. Bayar dengan QRIS, langsung aktif.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <link rel="icon" href="/favicon.ico" type="image/x-icon" />
        <CustomHeader />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ServiceWorkerCleanup />
        {children}
      </body>
    </html>
  );
}
