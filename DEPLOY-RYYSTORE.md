# Deploy RYY STORE ke Cloudflare Workers

## Pengaturan Build (Workers & Pages → ryystore → Settings → Build)
| Field | Isi |
|-------|-----|
| Build command | `yarn build` |
| Deploy command | `npx wrangler deploy` |

Nama Worker di dashboard harus sama dengan `name` di `wrangler.jsonc` (`ryystore`).

## Variables and Secrets (Settings → Variables and Secrets)
- `AUTH_SECRET`, `ENCRYPTION_SECRET` – string acak panjang
- `NEXT_PUBLIC_APP_URL` – URL publik, mis. `https://ryystore.<akun>.workers.dev`
- `BTZPAY_APIKEY` – API key metode pembayaran BTZPay
- `BTZPAY_WEBHOOK_SECRET` – string acak panjang
- (opsional) `BTZPAY_FEE`

## Webhook BTZPay
Callback URL otomatis dikirim saat membuat QRIS:
`<NEXT_PUBLIC_APP_URL>/api/webhooks/btzpay/<BTZPAY_WEBHOOK_SECRET>`

## Migrasi database (D1)
Setelah deploy pertama: `npx wrangler d1 migrations apply DB --remote`
Lalu buka `/setup` untuk membuat akun admin dan toko.
