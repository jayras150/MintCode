# Checklist Deploy Produksi — MintCode

Gunakan checklist ini sebelum membuka trafik publik ke domain produksi MintCode (`mintcode.pro`).

## 1. Domain, DNS & Cloudflare
- [ ] Pastikan domain `mintcode.pro` sudah dibeli dan diarahkan ke nameserver Cloudflare.
- [ ] Aktifkan **Always Use HTTPS** dan **Full (strict)** SSL/TLS.
- [ ] Pasang **Cloudflare Zero Trust (Access)** khusus untuk path `/admin` dan `/api/v1/admin/*` (allowlist email admin saja).
- [ ] Buat widget **Cloudflare Turnstile** untuk domain produksi dan simpan `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`.
- [ ] Pastikan `/admin` tetap tidak muncul di `robots.txt`, `sitemap.xml`, dan navigasi publik.

## 2. Rahasia & Environment Variables (Vercel / Host Produksi)
- [ ] Generate **`ENCRYPTION_MASTER_KEY` baru** (32-byte hex acak) langsung di environment produksi — jangan pakai key yang pernah ter-paste di chat atau terminal log.
- [ ] Set:
  - `NEXT_PUBLIC_APP_NAME=MintCode`
  - `NEXT_PUBLIC_APP_URL` (origin produksi dengan skema HTTPS)
  - `DATABASE_URL` (Nile Postgres produksi)
  - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` (Clerk Live instance)
  - `XENDIT_SECRET_KEY`, `XENDIT_WEBHOOK_TOKEN`
  - `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
  - `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (mis. `no-reply@mintcode.pro`)
  - Provider OTP SMS/WhatsApp & key LLM platform (opsional bila dikelola lewat `/admin`)
  - `VERCEL_CLIENT_ID`, `VERCEL_CLIENT_SECRET`, `VERCEL_WEBHOOK_SECRET` (jika Deploy to Vercel diaktifkan)

## 3. Database (Nile Postgres)
- [ ] Verifikasi 17/17 tabel hadir dengan `node scripts/check-db.mjs`.
- [ ] **Jangan** jalankan `drizzle-kit push --force` terhadap Nile Postgres (melindungi tabel bawaan `tenants`). Gunakan migrasi SQL idempoten.
- [ ] Aktifkan jadwal backup otomatis sebelum menerima transaksi Xendit pertama.

## 4. Auth (Clerk Production)
- [ ] Aktifkan OAuth Google, GitHub, dan Email.
- [ ] **Wajibkan MFA** untuk akun dengan `platform_role` `admin` / `super_admin`.
- [ ] Pastikan akses `/admin` oleh akun biasa mengembalikan **`404 Not Found`**.

## 5. Payment Gateway (Xendit Production)
- [ ] Set Webhook Invoice URL di dashboard Xendit ke path `/api/v1/webhooks/xendit` pada origin produksi.
- [ ] Cocokkan `x-callback-token` dengan `XENDIT_WEBHOOK_TOKEN`.
- [ ] Uji 1 transaksi kecil dan kirim ulang payload webhook yang sama untuk memastikan idempotency (`webhook_events` + `credit_ledger` tidak double-credit).

## 6. Smoke Test Pasca-Deploy
- [ ] `GET /api/v1/health` → `200 OK` (`service: "mintcode"`).
- [ ] `GET /robots.txt` & `/sitemap.xml` → tidak mengandung `/admin`.
- [ ] `GET /admin` tanpa akses admin/Cloudflare Access → `404`.
- [ ] `GET /api/v1/projects/demo/export-zip` dengan akun `free` → `403 PLAN_LOCKED`.
- [ ] Jalankan Playwright ke produksi/staging dengan env `E2E_BASE_URL` diarahkan ke origin produksi (`npx playwright test`).
