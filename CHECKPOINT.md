# Project Checkpoint — AI Full-Stack Web & Mobile App Builder

> **Instruksi untuk AI Agent:** Baca file ini, `PRD.md`, dan `SYSTEM_PROMPT.md` **sebelum** menulis atau mengubah kode apa pun di `C:\dev\v0_clone`. Jangan mengubah keputusan yang sudah dikunci tanpa persetujuan eksplisit pengguna.

- **Last Updated:** `2026-12-29`
- **Workspace Root:** `C:\dev\v0_clone`
- **Current Phase:** `Fase 4 — Brand Rename MintCode, Security Headers & Audit Hardening Selesai (typecheck & verify-hardening lulus)`
- **Source of Truth:**
  - `PRD.md` — Spesifikasi produk, skema DB, kontrak API `/api/v1`, keamanan, harga IDR, dan `AC-01` s.d. `AC-12`.
  - `SYSTEM_PROMPT.md` — Core builder prompt, 6 framework adapters (termasuk Expo), dan auto-fix prompt.

---

## 1. Status File Aktual (Terverifikasi)

- [x] `PRD.md` — Lengkap dan terkunci.
- [x] `SYSTEM_PROMPT.md` — Lengkap dan siap dipecah ke `src/lib/prompts/`.
- [x] `CHECKPOINT.md` — File ini (pegangan handoff AI).
- [x] Config proyek Next.js (`package.json`, `tsconfig.json`, `next.config.mjs`, `tailwind.config.ts`, `postcss.config.mjs`, `drizzle.config.ts`, `.gitignore`). *(Catatan: `.env.example` belum ditulis otomatis karena proteksi file kredensial lokal.)*
- [x] Skema database `src/db/schema.ts` & client `src/db/index.ts`.
- [x] Domain helpers (`src/lib/utils.ts`, `src/lib/frameworks.ts`, `src/lib/models.ts`, `src/lib/email-guard.ts`, `src/lib/prompts.ts`).
- [x] Halaman UI (`/`, `/pricing`, `/templates`, `/chat/[id]`) + `src/app/api/v1/health/route.ts`.

---

## 2. Keputusan Teknis & Produk yang Sudah Dikunci (WAJIB DIPATUHI)

### Core Stack
- **Frontend & API:** Next.js (App Router, TypeScript), Tailwind CSS, shadcn/ui, Lucide Icons.
- **AI Layer:** Vercel AI SDK (multi-provider: Gemini, OpenAI, Anthropic + **custom endpoint OpenAI-compatible & Anthropic-compatible** yang dikelola dari Dashboard Admin).
- **Database:** **Nile Postgres** (17/17 tabel MintCode terverifikasi live via `scripts/check-db.mjs`; **jangan** jalankan `drizzle-kit push --force` karena tabel bawaan `tenants` & larangan `DROP CASCADE`).
- **Auth:** **Clerk** (OAuth Google, GitHub, Email + MFA wajib untuk admin).
- **Preview Sandbox (MVP):** Client-side **Sandpack / WebContainer** (ringan, cepat).
- **Email Transaksional (Fase 3):** Resend.
- **Deploy Target:** **Deploy to Vercel (1-Klik)** via Vercel API/OAuth.

### Framework & Starter Templates
- Di bawah kotak prompt utama (`/` dan `/chat/[id]`) **wajib ada dropdown pemilih Framework JS**.
- **6 Framework wajib didukung** dengan *pre-built starter template* (`v0` snapshot + paket populer pre-bundled seperti `lucide-react`, `zod`, `clsx`, `tailwind-merge`):
  1. `nextjs` (default — App Router + Tailwind + shadcn/ui)
  2. `react_vite` (React + Vite + Tailwind)
  3. `vue_vite` (Vue 3 + Vite + Tailwind)
  4. `sveltekit` (SvelteKit + Tailwind)
  5. `html_vanilla` (HTML + Tailwind + Vanilla JS)
  6. `expo_rn` (**Expo / React Native** untuk **Android & iOS** + preview *device frame* via React Native Web; QR Expo Go & EAS Build di Fase 3)

### Model Aliasing, Model Gating & Custom Endpoint
- **Alias Netral Platform:** UI publik & respons API **hanya** menampilkan alias netral milik platform (contoh: `Builder Fast`, `Builder Pro`, `Builder Max`).
- **DILARANG** menampilkan model satu provider dengan nama merek dagang pihak ketiga (mis. melabeli model GPT sebagai "Claude").
- `provider`, `base_url`, dan `model_id` asli disembunyikan di server.
- **Model Gating per Paket (`allowed_plans_json`):** User `Free` hanya boleh memakai model hemat yang diizinkan admin; validasi **wajib di server** (`403` jika melanggar), bukan hanya di UI.
- **Custom Endpoint Security:** API key dienkripsi AES-GCM/KMS (tampil *masked* di UI admin), `base_url` wajib HTTPS di produksi dan memblokir IP privat/metadata cloud (anti-SSRF).

### Monetisasi, Kredit & Payment Gateway
- **Payment Gateway (Fase 3):** **Xendit** (QRIS, Virtual Account, e-Wallet, Kartu, Invoice). **JANGAN pakai Stripe.**
- **Webhook Idempotency:** Wajib verifikasi header `x-callback-token` dan deduplikasi melalui tabel `webhook_events` (`UNIQUE(provider, idempotency_key)`) agar kredit tidak pernah bertambah dua kali.
- **Sistem Kredit (`credit_ledger`):**
  - Urutan potong FIFO masa berlaku: `daily_grant` → `monthly_grant`/`rollover` (65 hari) → `purchased` (12 bulan).
  - Rumus: `credits_used = (tokens_in * rate_in + cache_read * rate_cache + tokens_out * rate_out) * margin_platform`.
  - Alur atomik: *pre-check/reserve* → baca `usage` riil dari AI SDK → *settle* di transaksi PostgreSQL (termasuk saat *Stop*).
- **Export ZIP Gating:** **DIBLOKIR untuk user `Free`** (`403 PLAN_LOCKED` di backend + lencana upgrade di UI). Hanya terbuka untuk `Pro`/`Team`.

### Anti-Abuse Registrasi (Free Trial Credit)
- **Normalisasi Email (`normalized_email` UNIQUE):** Strip `+alias` dan titik `.` pada bagian lokal khusus `@gmail.com` / `@googlemail.com` (`na.ma+1@gmail.com` → `nama@gmail.com`).
- **Blokir Temp Mail:** Cek domain pendaftar terhadap library `disposable-email-domains` di backend.
- **OTP No. HP (SMS / WhatsApp):** *Free trial credit* hanya cair setelah verifikasi OTP nomor HP unik (`phone_hash` UNIQUE — 1 nomor = 1 klaim).
- **Anti-Bot & Rate Limit:** Cloudflare Turnstile + rate limiting Redis/Upstash per IP, email ternormalisasi, dan nomor HP.

### Keamanan Admin & Proyek
- **Dashboard Admin (Fase 3):** Diletakkan di belakang **Cloudflare Zero Trust (Access)**, **jangan** dicantumkan di `robots.txt`, `sitemap.xml`, atau navigasi publik. Wajib Clerk MFA + verifikasi `platform_role` (`admin`/`super_admin`) di server + kembalikan **`404 Not Found`** bagi request tidak sah.
- **Moderasi & Anti-Phishing:** Sediakan `abuse_reports` dan tombol *Kill-Switch / Takedown* instan di `/admin`.
- **Env Vars Proyek (`project_env_vars`):** Disimpan terenkripsi; hanya **nama key** (`ENV_KEY_NAMES_ONLY`) yang pernah masuk ke prompt AI, tidak pernah nilai secret-nya.
- **Guest Draft Persistence:** Prompt + `framework_id` pengunjung sebelum login disimpan di `sessionStorage` (TTL 24 jam) dan dipulihkan setelah login Clerk.

---

## 3. Larangan Keras (Do NOT Do)

1. Jangan gunakan **Stripe** di kode, skema, atau env vars — payment gateway proyek ini adalah **Xendit**.
2. Jangan menaruh URL/link ke route admin di komponen publik, `robots.txt`, atau `sitemap.xml`.
3. Jangan melabeli model LLM dengan merek dagang pihak ketiga (gunakan alias netral platform).
4. Jangan membiarkan user `Free` mengakses **Export ZIP** atau model flagship hanya lewat validasi client-side; selalu kunci di server.
5. Jangan memasukkan nilai secret `.env` proyek ke dalam konteks prompt LLM.
6. Jangan menggunakan path/file di luar root proyek pengguna (*path traversal*).
7. Jangan menulis nama merek/logo/aset milik `v0` atau Vercel ke UI produk (nama merek final terkunci: **`MintCode`** / `mintcode.pro`).

---

## 4. Roadmap Checklist (Lanjutkan dari Sini)

### Fase 1 — Fondasi, Skema & Shell Workspace
- [x] Buat config Next.js 15 App Router, TypeScript, Tailwind CSS v3.4, PostCSS, Drizzle Kit, `.gitignore` *( `.env.example` perlu dibuat manual di luar sandbox)*.
- [x] Jalankan `npm install` dan pastikan `npm run typecheck` bersih (`exit_code: 0`, 419 paket terpasang).
- [x] Buat `src/db/schema.ts` (17 tabel lengkap sesuai `PRD.md`) dan `src/db/index.ts`.
- [x] Buat helper inti di `src/lib/`:
  - `utils.ts` (`cn`)
  - `frameworks.ts` (6 framework + starter template `v0`)
  - `models.ts` (alias netral + `canAccessModel` + `canExportZip`)
  - `email-guard.ts` (normalisasi Gmail + blokir `disposable-email-domains`)
  - `prompts.ts` (arsitektur 3 lapis dari `SYSTEM_PROMPT.md`)
- [x] Bangun halaman publik & shell workspace:
  - `/` (`PromptComposer` dengan dropdown framework di bawah input + model selector + starter chips + guest draft persistence)
  - `/pricing` (tabel IDR draft + status fitur terkunci `Pro`/`Team`)
  - `/templates` (galeri filter kategori)
  - `/chat/[id]` (split view `AgentTimeline` + `Preview` + `Code Viewer` + *device frame* `expo_rn` + tombol *Export ZIP* terkunci untuk `Free` + *Deploy to Vercel*)
- [x] Tambahkan `src/app/api/v1/health/route.ts` dan jalankan `npm run build` (**Next.js 15.5.31**, 21/21 halaman statis & semua route API lulus).

### Fase 2 — Core AI Builder Loop
- [x] Integrasi streaming Vercel AI SDK (`POST /api/v1/chats/:id/messages` + `stop` via `src/lib/stream-registry.ts` + `src/lib/llm-router.ts`).
- [x] Tool calls (`write_file`, `patch_file`, `delete_file`, `install_package` dengan `path-safety.ts` di `src/lib/ai-tools.ts`).
- [x] Live preview sandbox (iframe sandbox `srcDoc` + error trap `postMessage` + device frame `expo_rn`, tersambung ke `WorkspaceWorkbench` bersama SSE streaming, tombol **Stop**, dan **Fix with AI**).
- [x] `project_versions` snapshot & rollback (`/versions`, `/restore`) + *Fix with AI* (`/fix`, loop breaker maks. 3 siklus).
- [x] *Shareable Preview Link* (`POST /api/v1/projects/:id/share`) + *Report Abuse* (`POST /api/v1/abuse-reports`).
- [x] *Export ZIP* (`GET /api/v1/projects/:id/export-zip`, murni Node.js via `src/lib/zip-builder.ts`, diblokir `403 PLAN_LOCKED` untuk `Free`).

### Fase 3 — Monetisasi, Admin & Ekosistem
- [x] Integrasi **Xendit** (`POST /api/v1/billing/checkout`) + webhook idempotent (`POST /api/v1/webhooks/xendit` + transaksi atomik `credit_ledger`).
- [x] OTP SMS/WhatsApp (`POST /api/v1/auth/otp/request` & `/verify`) + Cloudflare Turnstile + Clerk auth resolver (`src/lib/auth.ts`) + Redis/Upstash rate limit (`src/lib/rate-limit.ts`, termasuk kuota harian `Free` 7 pesan/hari `429 QUOTA_EXCEEDED`).
- [x] Dashboard Admin di belakang **Cloudflare Zero Trust** (`/admin` + `admin-guard.ts` return `404`, KPI, users, adjust kredit + `audit_logs`, CRUD `llm_providers` + *Test Connection* + masked key + anti-SSRF, takedown proyek).
- [ ] **Deploy to Vercel (1-Klik)** (`POST /api/v1/projects/:id/deploy/vercel` + polling Hobby `/deployments/:deploymentId/status`), env vars terenkripsi (`/env`), dan email Resend (`src/lib/email.ts`) selesai; GitHub Sync, MCP client & Design Mode menyusul.

### Fase 4 — Hardening & Peluncuran
- [x] Unit/security audit script (`scripts/verify-hardening.mjs`, 10/10 lulus) & scaffold E2E Playwright (`playwright.config.ts`, `tests/e2e/acceptance.spec.ts` mencakup `AC-01` s.d. `AC-12`). *(Untuk eksekusi live Playwright, pasang `@playwright/test` lalu jalankan `npx playwright test`.)*
- [x] Audit keamanan (`robots.ts` & `sitemap.ts` bebas `/admin`, security headers di `next.config.mjs`, CSP sandbox iframe, anti-SSRF custom endpoint, anti-phishing, secret handling `ENV_KEY_NAMES_ONLY`, **0 referensi Stripe**, **0 sisa `AppForge`**).
- [x] Upgrade `next` ke `15.5.31` (mitigasi `CVE-2025-66478`) & `npm run build` lokal lulus bersih.
- [x] Eksekusi live Playwright (`npx playwright test`) lulus: **7 passed (2.4s), 5 skipped** (butuh `E2E_AUTH_COOKIE` / env staging untuk `AC-02` s.d. `AC-10`).
- [x] Workflow CI GitHub Actions (`.github/workflows/ci.yml`) & checklist deploy produksi (`DEPLOY_CHECKLIST.md`) untuk `mintcode.pro`.
- [ ] Benchmark kualitas 25 prompt & uji staging live (`E2E_AUTH_COOKIE` / Xendit / OTP).

---

## 5. Protokol Saat AI Baru Membuka Proyek Ini

1. Baca `CHECKPOINT.md`, lalu rujuk detail di `PRD.md` dan `SYSTEM_PROMPT.md`.
2. Cek item `[ ]` pertama pada bagian Roadmap Checklist dan lanjutkan dari sana.
3. Setiap selesai menyelesaikan satu blok/fase dan terverifikasi (`typecheck` / `build` lulus), **perbarui status `[x]` dan `Current Phase` di `CHECKPOINT.md` ini**.
