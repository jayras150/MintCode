---
title: "Product Requirements Document (PRD) — AI Full-Stack Web App Builder (v0.app Functional Clone)"
version: "1.0.0"
status: "Terkonfirmasi - Siap Fase 1"
product_type: "Web App / SaaS & AI/LLM Agentic Platform"
owner: "[TBD - Product Owner]"
last_updated: "2026-12-29"
target_release: "Q1 2027 (MVP Fase 1–2)"
---

# PRD: AI Full-Stack Web App Builder

Dokumen ini merumuskan spesifikasi produk, arsitektur fungsional, kebutuhan AI/LLM, kriteria penerimaan, dan batasan ruang lingkup untuk membangun aplikasi web AI full-stack app builder independen yang mereplikasi alur kerja dan kapabilitas inti `v0.app` di dalam repository `C:\dev\v0_clone`.

## 1. Ringkasan Eksekutif & Tujuan

### 1.1 Latar Belakang Masalah
Pengembang, desainer produk, dan pendiri startup membutuhkan waktu lama untuk mengubah ide, sketsa, atau kebutuhan bisnis menjadi aplikasi web modern yang siap dijalankan (UI responsif, komponen aksesibel, API route, dan database). Generator kode konvensional berbasis chat satu arah sering menghasilkan kode yang tidak lengkap, gagal di-build, sulit diedit secara visual, dan tidak terhubung dengan lingkungan eksekusi atau alur deployment nyata.

### 1.2 Proposisi Nilai
Platform ini menyediakan **workspace pembuatan aplikasi web & mobile (Android/iOS via Expo) berbasis AI agentic** yang menggabungkan prompt multi-modal (teks, gambar, file), orkestrasi tugas bertahap, preview live terisolasi, editor kode berbasis versi, penyesuaian visual (*Design Mode*), serta mekanisme perbaikan error otomatis dalam satu antarmuka terpadu.

### 1.3 Tujuan Terukur (Goals)
1. **Kecepatan Idea-to-Preview:** Pengguna dapat menghasilkan aplikasi web React/Next.js pertama yang dapat dirender dari prompt teks dalam `< 45 detik` pada MVP.
2. **Keandalan Build:** Tingkat keberhasilan render awal (*first-try preview render rate*) mencapai `>= 85%` untuk prompt UI standar.
3. **Iterasi Tanpa Friksi:** Pengguna dapat memodifikasi proyek melalui prompt lanjutan, *Code Viewer*, maupun *Design Mode* dengan riwayat versi yang dapat dipulihkan 1-klik.
4. **Kontrol Biaya & Keamanan:** Seluruh eksekusi LLM dan kode berjalan dengan pelacakan token/kredit yang transparan serta isolasi sandbox ketat.

### 1.4 Non-Goals (Di Luar Ruang Lingkup)
- **Kepatuhan Merek Dagang & Aset:** Tidak menyalin logo, nama merek, aset visual, copy resmi, atau kode sumber internal Vercel/v0. Produk ini harus memakai identitas merek independen (`[TBD - Nama Produk]`).
- **Aplikasi Mobile Pendamping Platform:** Aplikasi mobile iOS/Android khusus untuk mengoperasikan builder (seperti `v0 iOS app`) belum termasuk MVP. Namun **generasi kode aplikasi Android/iOS menggunakan Expo (React Native)** oleh AI agent **masuk ke dalam cakupan produk**.
- **Enterprise SAML SSO & Custom Model Proprietary:** SAML SSO, RBAC kompleks lintas divisi, dan pelatihan model LLM khusus berada di luar cakupan MVP (dijadwalkan pasca-Fase 3).
- **Autonomous Production Deployment Tanpa Persetujuan:** Agen AI tidak boleh men-deploy ke domain produksi atau memodifikasi repository eksternal tanpa tindakan eksplisit pengguna.

## 2. Pengguna, Persona & Alur Utama

### 2.1 Persona Utama
| Persona | Kebutuhan Inti | Contoh Tugas |
| --- | --- | --- |
| **Builder / Developer** | Mengakselerasi pembuatan komponen Next.js/Tailwind & integrasi API | Membuat dashboard admin, mengedit kode langsung, push ke GitHub |
| **Designer / PM** | Memvalidasi ide UI dengan cepat tanpa menulis boilerplate | Mengunggah tangkapan layar referensi, memodifikasi warna/teks lewat Design Mode |
| **Team Lead / Founder** | Mengelola proyek tim, template internal, dan kontrol biaya kredit | Membagikan proyek, memantau pemakaian token/kredit per anggota |
| **Admin Platform** | Mengawasi pengguna, biaya LLM, pembayaran Xendit, moderasi template, dan kesehatan sistem | Adjust kredit manual, suspend akun, cek log error & transaksi, atur model/flag |

### 2.2 User Stories
- **US-01 (Generasi Awal):** Sebagai pengguna, saya ingin mengetik prompt teks atau melampirkan gambar/file desain, sehingga AI menghasilkan proyek web lengkap beserta live preview.
- **US-02 (Transparansi Agen):** Sebagai pengguna, saya ingin melihat langkah kerja AI secara real-time (rencana, tool yang dijalankan, status error, tombol *Stop*), sehingga saya tetap memegang kendali penuh atas proses generasi.
- **US-03 (Iterasi & Code Viewer):** Sebagai developer, saya ingin meninjau file tree, membaca diff perubahan kode, dan mengedit file secara manual, sehingga saya dapat menyesuaikan logika secara presisi.
- **US-04 (Design Mode):** Sebagai desainer, saya ingin mengklik elemen di preview untuk mengubah teks, warna, spasi, dan tipografi secara visual, sehingga penyesuaian kecil tidak menghabiskan kuota LLM penuh.
- **US-05 (Auto-Fix Error):** Sebagai pengguna, saya ingin menekan tombol *Fix Error* saat build atau preview gagal, sehingga AI membaca log error dan memperbaiki kode secara otomatis.
- **US-06 (Versioning):** Sebagai pengguna, saya ingin kembali ke versi snapshot sebelumnya jika perubahan terbaru merusak tampilan atau fitur.
- **US-07 (Template & Forking):** Sebagai pengguna baru, saya ingin memilih template dari galeri publik dan melakukan *fork* ke workspace saya, sehingga saya bisa memulai lebih cepat.
- **US-08 (Kredit & Billing — Fase 3):** Sebagai pemilik akun/tim, saya ingin memantau saldo kredit, riwayat pemakaian token per proyek, dan meningkatkan paket saat kuota habis.
- **US-09 (Dashboard Admin — Fase 3):** Sebagai admin platform, saya ingin mengelola pengguna, memantau pemakaian & biaya token LLM lintas akun, memverifikasi transaksi Xendit, memoderasi template publik, dan meninjau audit log dari satu panel `/admin`.

### 2.3 Alur Pengguna Inti (Core Loop)
1. Pengguna membuka `/` → memasukkan prompt (atau memilih *starter chip* / template).
2. Jika belum login saat mengirim prompt generasi pertama → redirect/modal autentikasi (draft prompt dipertahankan).
3. Sistem membuat entitas `projects` & `chats`, mengarahkan ke `/chat/[id]`.
4. AI memulai streaming ke `AgentTimeline`: menyusun rencana → menghasilkan/memodifikasi file → memvalidasi sintaks/build → menampilkan hasil di panel `Preview`.
5. Pengguna mengiterasi via prompt lanjutan, *Code Viewer*, atau *Design Mode*.
6. Pengguna menyimpan/restore versi, sinkronisasi ke GitHub, atau men-deploy proyek.

## 3. Spesifikasi Fungsional (Web/App)

### 3.1 Peta Halaman & Prioritas Scope
| Rute | Deskripsi | Fase |
| --- | --- | --- |
| `/` | Landing page, hero `PromptComposer`, quick starter chips, showcase template | **MVP (Fase 1)** |
| `/templates` | Galeri template dengan pencarian, filter kategori, detail & tombol *Fork* | **MVP (Fase 2)** |
| `/chat/[id]` | Split workspace: Chat/Agent Timeline + Preview / Code / Terminal / Design Mode | **MVP (Fase 1–2)** |
| `/projects` | Daftar proyek pengguna, pencarian, duplikasi, hapus, pengaturan dasar | **MVP (Fase 2)** |
| `/pricing` | Informasi paket langganan & tabel perbandingan fitur/model | **Fase 1 (statis) / Fase 3 (aktif)** |
| `/docs` | Dokumentasi penggunaan, FAQ, dan referensi API v1 | **Fase 3** |
| `/settings` | Profil, API keys, integrasi DB/eksternal, konfigurasi MCP server | **Fase 3** |
| `/billing` & `/usage` | Saldo kredit, histori transaksi, analitik token per chat/proyek | **Fase 3** |
| `/admin` | Dashboard admin: KPI, users, kredit, transaksi Xendit, AI usage, template moderation, audit log, pengaturan model | **Fase 3** |

### 3.2 Modul Fitur & State Utama
- **`PromptComposer`**:
  - Input teks (batas `1–16.000` karakter per pesan), unggah lampiran gambar/dokumen (maks. 5 file, `<= 10 MB`/file, tipe PNG/JPG/WEBP/SVG/PDF/MD/TXT).
  - Pemilih tier model (`mini`, `pro`, `max`, `max-fast`) dan **dropdown pemilih Framework JS** di bawah kotak prompt pada halaman utama (`/` & `/chat/[id]`): `Next.js` (default), `React + Vite`, `Vue 3 + Vite`, `Svelte / SvelteKit`, `HTML / Tailwind Vanilla`, serta `Expo (React Native)` untuk Android & iOS.
  - **Pre-built Framework Starter Templates:** Setiap opsi framework memiliki template starter bawaan (struktur folder, `package.json`, `tsconfig.json`, konfigurasi Tailwind, komponen dasar, plus paket populer *pre-bundled* seperti `lucide-react`, `zod`, `clsx`, `tailwind-merge`) yang langsung di-clone ke snapshot `v0` saat proyek dibuat agar proses generasi & build jauh lebih cepat serta hemat token.
  - State: `idle` → `uploading` → `submitting` → `streaming` → `error` / `cancelled`.
- **`WorkspaceWorkbench` (`/chat/[id]`)**:
  - Layout split resizable (Desktop: 35–45% chat / 55–65% workbench; Mobile: tab toggle *Chat* / *Preview* / *Code*).
  - Tab *Preview*: iframe sandbox (`Sandpack`/`WebContainer`) untuk web dengan viewport switcher (`Desktop`, `Tablet`, `Mobile`), serta mode **Mobile Frame (Android/iOS)** berbasis **React Native Web** untuk proyek `mobile_expo` (plus QR **Expo Go** / ekspor proyek & **EAS Build** di Fase 3), tombol refresh, dan banner error overlay + aksi *Fix with AI*.
  - Tab *Code*: file tree hierarkis, editor sintaks (CodeMirror/Monaco), indikator file berubah, diff view antar versi.
  - Tab *Terminal* (Fase 2–3): streaming log instalasi/build dan kontrol mode izin perintah (`Ask`, `Auto`, `Full`).
  - Tab *Design Mode* (Fase 3): inspeksi elemen DOM di iframe via `postMessage` aman, mengubah class Tailwind/style inline dan teks secara langsung.
  - **Aksi Proyek & Distribusi:** tombol **Download ZIP 1-Klik** (termasuk `.env.example`, **khusus paket berbayar `Pro`/`Team`** — diblokir untuk user `Free` dengan lencana upgrade), **Shareable Preview Link** *read-only* (`Private`/`Unlisted`/`Public` + *Open in New Tab* + tombol *Report Abuse*), panel **Environment Variables (`.env`) terenkripsi** per proyek (secret tidak pernah dikirim mentah ke prompt AI), serta tombol **Deploy to Vercel (1-Klik)** (OAuth/token Vercel, status build, log error, dan tautan produksi).
- **Autentikasi, Otorisasi & Anti-Abuse Registrasi**:
  - Login/Sign-up via **Clerk** (OAuth **Google**, **GitHub**, & **Email**). Izin akses berbasis kepemilikan (`owner_id`) pada MVP; RBAC tim (`owner`, `billing`, `member`) dan role platform (`user`, `admin`, `super_admin`) untuk `/admin` pada Fase 3.
  - **Normalisasi Email:** Simpan `email` asli untuk pengiriman, namun hitung `normalized_email` (`UNIQUE`) dengan menghapus `+alias` serta titik `.` pada bagian lokal khusus `@gmail.com` / `@googlemail.com` (mis. `na.ma+1@gmail.com` → `nama@gmail.com`).
  - **Blokir Temp Mail:** Validasi domain email pendaftar terhadap daftar `disposable-email-domains` di backend sebelum membuat akun atau mencairkan kredit gratis.
  - **Verifikasi OTP HP (SMS / WhatsApp) untuk Free Trial:** User tetap dapat mendaftar mudah, namun **free trial credit hanya cair setelah verifikasi OTP nomor HP unik** (`phone_hash` berindeks `UNIQUE` — 1 nomor hanya dapat klaim 1x).
  - **Anti-Bot & Rate Limiting:** Pasang **Cloudflare Turnstile** pada form registrasi & request OTP, serta rate limiting Redis/Upstash per IP, email ternormalisasi, dan nomor HP.
- **Sistem Kredit & Pemotongan Saldo (`credit_ledger`)**:
  - **Urutan Pemotongan (FIFO masa berlaku):** `daily_grant` (hangus akhir hari) → `monthly_grant` / `rollover` (hangus 65 hari) → `purchased` (top-up **Xendit**).
  - **Rumus Potong Berbasis Token:** `credits_used = (tokens_in * rate_in + cache_read * rate_cache + tokens_out * rate_out) * margin_platform` (tarif per tier model `mini`/`pro`/`max`/`max-fast` diatur dari Dashboard Admin).
  - **Alur Atomik (Anti-Minus & Anti-Double Charge):** *Pre-check / reserve* saldo minimum sebelum memanggil LLM (`402`/`429` jika tidak cukup) → streaming membaca `usage` riil dari AI SDK → *settle* entri negatif di `credit_ledger` + simpan `tokens_in`/`tokens_out`/`credits_used` di `messages` dalam satu transaksi PostgreSQL (termasuk saat user menekan *Stop*).
- **`AdminDashboard` (Subdomain internal di belakang Cloudflare Zero Trust — Fase 3)**:
  - Keamanan Akses: dilindungi **Cloudflare Zero Trust (Access)** di level edge sebelum menyentuh aplikasi, tidak dicantumkan di `robots.txt`/`sitemap.xml`/UI publik, wajib **MFA (Clerk)** + verifikasi `platform_role` (`admin`/`super_admin`) di sisi server, serta mengembalikan `404 Not Found` bagi request tidak sah.
  - Overview KPI: total user aktif, proyek/generasi harian, total token & estimasi biaya LLM per provider, pendapatan & status transaksi Xendit, error rate.
  - Manajemen Pengguna & Kredit: pencarian/filter user, suspend/aktifkan akun, penyesuaian saldo kredit manual (tercatat di `credit_ledger` + `audit_logs`).
  - Transaksi Xendit: daftar invoice/pembayaran (`PENDING`, `PAID`, `EXPIRED`, `FAILED`), rekonsiliasi status, dan log webhook.
  - Moderasi Template, Anti-Phishing & Takedown: approve/hide/unpublish template yang melanggar aturan, tinjau laporan *Report Abuse*, dan tombol **Kill-Switch / Takedown** instan untuk proyek maupun preview link publik.
  - Konfigurasi AI, Model Aliasing, Model Gating & Custom Endpoint: kelola provider LLM termasuk **custom endpoint OpenAI-compatible & Anthropic-compatible** (`base_url`, API key terenkripsi, `model_id`, mapping tier `mini`/`pro`/`max`/`max-fast`, custom headers, prioritas fallback, tombol *Test Connection*), **alias netral milik platform** (`public_slug` & `display_name`, default contoh: `Builder Fast`, `Builder Pro`, `Builder Max` — tidak memakai merek pihak ketiga di UI publik dan menyembunyikan `provider`, `base_url`, serta `model_id` asli), **hak akses model per paket (`allowed_plans`: `free` / `pro` / `team`)**, tarif potong kredit per model (`rate_in`, `rate_out`, `rate_cache`), batas harian khusus free tier, kuota harian default, dan *feature flags*.

### 3.3 Skema Data Inti (PostgreSQL + Drizzle ORM / Prisma)
| Tabel | Kolom Utama | Relasi & Indeks |
| --- | --- | --- |
| `users` | `id`, `email`, `normalized_email`, `phone_hash?`, `phone_verified_at?`, `trial_claimed_at?`, `name`, `avatar_url`, `auth_provider_id`, `platform_role` (`user`/`admin`/`super_admin`), `status`, `created_at` | Unique(`email`), Unique(`normalized_email`), Unique(`phone_hash`), Unique(`auth_provider_id`) |
| `projects` | `id`, `owner_id`, `team_id?`, `name`, `target_platform` (`web_nextjs`/`mobile_expo`), `framework_id` (`nextjs`/`react_vite`/`vue_vite`/`sveltekit`/`html_vanilla`/`expo_rn`), `visibility`, `design_system_json`, `instructions_md`, `github_repo?`, `updated_at` | FK `owner_id -> users.id`, Index(`owner_id`, `updated_at`) |
| `chats` | `id`, `project_id`, `title`, `model_tier`, `status`, `created_at` | FK `project_id -> projects.id` |
| `messages` | `id`, `chat_id`, `role`, `content`, `attachments_json`, `tool_calls_json`, `tokens_in`, `tokens_out`, `credits_used`, `created_at` | Index(`chat_id`, `created_at`) |
| `project_versions` | `id`, `project_id`, `chat_id?`, `version_number`, `files_snapshot_key`, `diff_summary`, `created_at` | Unique(`project_id`, `version_number`) |
| `templates` | `id`, `slug`, `author_id`, `title`, `category`, `views_count`, `forks_count`, `snapshot_key` | Unique(`slug`), Index(`category`) |
| `deployments` | `id`, `project_id`, `version_id`, `status`, `url`, `build_logs_key`, `error_summary` | FK `project_id -> projects.id` |
| `integrations` | `id`, `project_id`, `provider`, `encrypted_credentials`, `config_json`, `status` | Unique(`project_id`, `provider`) |
| `credit_ledger` | `id`, `owner_type`, `owner_id`, `entry_type`, `amount`, `expires_at`, `created_at` | Index(`owner_id`, `created_at`) |
| `payment_transactions` | `id`, `user_id`, `xendit_invoice_id`, `external_id`, `amount_idr`, `payment_method`, `status`, `paid_at`, `created_at` | Unique(`xendit_invoice_id`), Index(`user_id`, `status`) |
| `webhook_events` | `id`, `provider` (`xendit`/`vercel`), `idempotency_key`, `payload_json`, `status`, `processed_at`, `created_at` | Unique(`provider`, `idempotency_key`) |
| `project_env_vars` | `id`, `project_id`, `key`, `encrypted_value`, `scope` (`development`/`preview`/`production`), `updated_at` | Unique(`project_id`, `key`, `scope`) |
| `abuse_reports` | `id`, `project_id`, `reporter_email?`, `reason`, `status` (`open`/`resolved`/`dismissed`), `created_at` | Index(`status`, `created_at`) |
| `audit_logs` | `id`, `actor_id`, `action`, `target_type`, `target_id`, `metadata_json`, `created_at` | Index(`actor_id`, `created_at`) |
| `otp_verifications` | `id`, `user_id`, `phone_hash`, `channel` (`sms`/`whatsapp`), `code_hash`, `expires_at`, `attempts`, `verified_at`, `created_at` | Index(`phone_hash`, `expires_at`) |
| `llm_providers` | `id`, `name`, `public_slug`, `display_name`, `public_description?`, `protocol` (`openai_compatible`/`anthropic_compatible`/`gemini_native`), `base_url`, `encrypted_api_key`, `model_id`, `tier_alias`, `allowed_plans_json`, `rate_in`, `rate_out`, `rate_cache`, `extra_headers_json`, `priority`, `is_active`, `updated_at` | Unique(`public_slug`), Index(`tier_alias`, `is_active`, `priority`) |
| `framework_templates` | `id`, `slug` (`nextjs`/`react_vite`/`vue_vite`/`sveltekit`/`html_vanilla`/`expo_rn`), `display_name`, `target_platform`, `starter_snapshot_key`, `preview_runtime`, `is_default`, `is_active` | Unique(`slug`), Index(`target_platform`, `is_active`) |

### 3.4 Kontrak API Inti (`/api/v1`)
- `POST /api/v1/chats` — Membuat proyek baru (opsional) + thread chat awal; mengembalikan `{ projectId, chatId }`.
- `POST /api/v1/chats/:id/messages` — Mengirim prompt & lampiran; merespons sebagai **SSE stream** (`plan`, `text_delta`, `tool_call`, `tool_result`, `file_patch`, `preview_ready`, `error`, `done`).
- `POST /api/v1/chats/:id/stop` — Membatalkan streaming/eksekusi agent aktif.
- `GET/PATCH/DELETE /api/v1/projects/:id` — Manajemen metadata proyek.
- `GET /api/v1/projects/:id/versions` & `POST /api/v1/projects/:id/restore` — Riwayat & pemulihan snapshot.
- `POST /api/v1/projects/:id/fix` — Mengirim log error build/runtime untuk perbaikan otomatis.
- `POST /api/v1/projects/:id/design-edit` — Menyimpan patch properti visual dari Design Mode.
- `GET /api/v1/templates` & `POST /api/v1/templates/:id/fork` — Galeri & duplikasi template.
- `GET /api/v1/projects/:id/export-zip` — Mengunduh source code proyek dalam format ZIP beserta `.env.example` (**khusus `Pro`/`Team`**; server mengembalikan HTTP `403 PLAN_LOCKED` untuk user `Free`).
- `GET/PUT/DELETE /api/v1/projects/:id/env` — Manajemen environment variables terenkripsi per proyek.
- `POST /api/v1/projects/:id/share` & `POST /api/v1/abuse-reports` — Membuat/mengatur link preview *read-only* dan pelaporan penyalahgunaan.
- `POST /api/v1/projects/:id/deploy/vercel` — **Deploy to Vercel (1-Klik)** via Vercel API/OAuth (membuat proyek, upload file snapshot & env vars, memantau status build).
- `POST /api/v1/auth/otp/request` & `POST /api/v1/auth/otp/verify` — Verifikasi OTP SMS/WhatsApp (dilindungi Cloudflare Turnstile + rate limit) untuk mengaktifkan klaim *free trial credit*.
- `GET /api/v1/usage` & `POST /api/v1/webhooks/xendit` — Analitik kredit & sinkronisasi pembayaran/langganan Xendit (verifikasi `x-callback-token` + **idempotency** berbasis `webhook_events`, mencegah double top-up, Fase 3).
- `GET /api/v1/admin/overview`, `/admin/users`, `/admin/transactions`, `/admin/templates`, `/admin/audit-logs`, `/admin/llm-providers`, `POST /api/v1/admin/llm-providers/:id/test`, `PATCH /api/v1/admin/users/:id`, `POST /api/v1/admin/credits/adjust`, `PATCH /api/v1/admin/settings` — Di belakang **Cloudflare Zero Trust**, khusus role `admin`/`super_admin` (mengembalikan `404` jika tidak sah, Fase 3).
- **Format Error Standar:** `{ "error": { "code": "STRING", "message": "STRING", "requestId": "UUID" } }`.

## 4. Spesifikasi AI/LLM & Agentic System

### 4.1 Kontrak Input/Output
- **Input Konteks ke Model:** System prompt adaptif sesuai `framework_id` & `target_platform` (**Web:** Next.js App Router / React+Vite / Vue+Vite / SvelteKit / HTML+Tailwind; **Mobile Android/iOS:** Expo Router, React Native, NativeWind) + **struktur starter template `v0`** (agar AI tidak menulis ulang boilerplate) + `instructions_md` proyek + riwayat chat (diringkas jika melebihi budget konteks) + peta file aktif & potongan file relevan + lampiran gambar/teks.
- **Output Terstruktur:** Model mengembalikan gabungan narasi ringkas dan *structured tool calls* (`write_file`, `patch_file`, `delete_file`, `install_package`, `web_search` [Fase 3], `run_command` [terbatas izin sandbox]).

### 4.2 Prompting, Retrieval, Dynamic Routing & Caching Rules
- **Dynamic Provider Routing:** AI agent membaca konfigurasi aktif dari tabel `llm_providers` (di-cache singkat di memori/Redis) dan mendukung **custom `base_url` OpenAI-compatible** (`@ai-sdk/openai-compatible` / `@ai-sdk/openai`) maupun **Anthropic-compatible** (`@ai-sdk/anthropic`). Perubahan di Dashboard Admin langsung berlaku tanpa redeploy.
- **Validasi Anti-SSRF & Proteksi Key:** `base_url` wajib HTTPS di produksi dan memblokir IP privat/metadata cloud (`127.0.0.1`, `10.x.x.x`, `169.254.169.254`); `encrypted_api_key` dienkripsi AES-GCM/KMS dan hanya ditampilkan versi *masked* di UI admin.
- Aktifkan *prompt caching* pada system prompt dan struktur library standar untuk menekan biaya input token.
- Gunakan strategi **diff/patch edit** untuk iterasi lanjutan (bukan menimpa ulang seluruh repository) guna menghemat token output dan mengurangi risiko regresi file lain.
- Jika prompt pengguna ambigu atau tidak menyebut fitur backend spesifik, hasilkan MVP frontend yang kohesif dengan data mock realistis lalu tawarkan integrasi lanjutan.

### 4.3 Fallback, Timeout & Latensi
- **Target Latensi:** Time-to-First-Token (`TTFT`) `< 2,5 detik` (p50) dan `< 5 detik` (p95) pada tier `mini`/`pro`.
- **Retry & Fallback:** Jika provider LLM mengembalikan `429` / `5xx` atau timeout `> 30 detik`, lakukan *exponential backoff* (maks. 2 retry), lalu tawarkan fallback ke model cadangan atau simpan draft prompt agar pengguna dapat mengulang tanpa kehilangan input.
- **Loop Breaker:** Batasi iterasi auto-fix berurutan maksimal **3 percobaan** per permintaan agar tidak terjadi *infinite token burn*.

### 4.4 Evaluasi Kualitas & Guardrail
- **Evaluasi Kualitas:** Benchmark internal berisi 25 prompt uji (landing page, dashboard, form CRUD, responsivitas mobile, konversi screenshot) yang mengukur *TypeScript/Build Pass Rate*, *Zero Console Error Rate*, dan *Average Fix Cycles*.
- **Guardrail Keamanan:**
  - Sanitasi output file: larang akses path di luar root proyek (*path traversal*).
  - Rahasia/kredensial tidak boleh dimasukkan ke dalam system prompt maupun kode client-side.
  - Sandbox preview dijalankan di origin terpisah dengan header CSP ketat (`sandbox="allow-scripts allow-forms allow-same-origin"` dievaluasi per arsitektur preview) agar kode hasil generasi tidak bisa mencuri cookie sesi platform utama.
  - Moderasi/pembatasan prompt berbahaya (termasuk filter **anti-phishing** untuk halaman login palsu bank/e-wallet & malware), validasi dependensi paket npm sebelum instalasi, serta pembatasan sumber daya sandbox.

## 5. Non-Functional Requirements (NFR)

- **Performa:** Halaman publik `/` memiliki LCP `< 2,5 detik`; editor kode dan preview dimuat secara *lazy-load* agar bundle awal ringan.
- **Skalabilitas & Availability:** Target uptime `99,5%` pada rilis produksi; pemrosesan build/deploy dan snapshot storage berjalan asinkron agar tidak memblokir API streaming chat.
- **Keamanan Data:** Enkripsi TLS 1.3 saat transit, AES-GCM/KMS untuk token integrasi pihak ketiga, **Cloudflare Zero Trust (Access)** untuk seluruh route/subdomain admin, serta rate limiting berbasis Redis/Upstash per user/IP.
- **Aksesibilitas:** Mendukung mode `light`/`dark`, navigasi keyboard (`⌘K` command palette, `Esc` menutup modal), serta kontras warna sesuai standar WCAG AA pada antarmuka platform.
- **Observability:** Structured logging dengan `requestId`, pelacakan token in/out & biaya per permintaan, serta alerting saat tingkat error LLM atau sandbox melonjak `> 5%`.
- **Email Transaksional (Resend — Fase 3):** Notifikasi otomatis untuk invoice/status pembayaran **Xendit** (`PAID`/`EXPIRED`), peringatan saldo kredit `< 15%`, perubahan role/keamanan akun, serta pemberitahuan *takedown* proyek oleh admin.
- **Privasi, Retensi Data & Kepatuhan (UU PDP Indonesia):** Kode dan prompt tier berbayar **tidak** digunakan untuk melatih model AI pihak ketiga. Sediakan fitur **Delete Account** mandiri (menghapus proyek, snapshot, dan env vars pengguna; catatan `payment_transactions` dipertahankan dalam bentuk ter-anonimisasi untuk audit pembukuan). Backup database harian otomatis dengan retensi minimal 14–30 hari (`[TBD - konfigurasi hosting DB]`).

### 5.1 Paket Harga (IDR / Xendit) & Batas Teknis (*Plan Limits*)
Angka harga dan kuota di bawah adalah **draft awal** yang dapat diubah melalui Dashboard Admin sebelum peluncuran komersial:

| Paket | Harga (IDR) | Kuota / Kredit | Batas Proyek & Storage | Deployment Vercel & Fitur Utama |
| --- | --- | --- | --- | --- |
| **Free** | `Rp 0` | `7 pesan/hari` + trial 1x setelah OTP HP | Maks. 3 proyek, `25 MB`/proyek | Preview link (`Public`/`Unlisted`) *(Export ZIP diblokir)* |
| **Pro** | `[TBD - Rp 149.000–249.000/bln]` | Kredit bulanan + *rollover* 65 hari | Maks. 50 proyek, `250 MB`/proyek | Export ZIP, Deploy to Vercel, Design Mode, GitHub Sync, opt-out training |
| **Team** | `[TBD - Rp 349.000/user/bln]` | Kredit per kursi + *shared pool* 1 thn | Unlimited wajar, `1 GB`/proyek | RBAC tim, template internal, analitik pemakaian tim |
| **Top-Up Kredit** | Mulai `[TBD - Rp 50.000]` | Sesuai nominal (via QRIS/VA/e-Wallet Xendit) | Mengikuti paket aktif | Berlaku 12 bulan sejak pembelian |

*Konversi token USD provider LLM ke kredit IDR menggunakan kurs referensi + margin platform yang disimpan di konfigurasi Admin (`exchange_rate_idr`, `margin_multiplier`).*

## 6. Acceptance Criteria & Edge Cases

### 6.1 Acceptance Criteria (Given / When / Then)
- **AC-01 (Generasi Aplikasi Pertama):**
  - *Given* pengguna telah login dan berada di `/` atau `/chat/[id]`,
  - *When* pengguna mengirim prompt valid `"Buat halaman login modern dengan validasi email dan dark mode"`,
  - *Then* sistem menampilkan progress real-time di `AgentTimeline`, menulis file proyek ke snapshot versi `v1`, dan merender tampilan di tab `Preview` tanpa error runtime.
- **AC-02 (Pembatalan Streaming):**
  - *Given* AI sedang melakukan streaming kode atau tool call,
  - *When* pengguna menekan tombol *Stop*,
  - *Then* koneksi SSE dihentikan dalam `< 2 detik`, status chat berubah menjadi `cancelled`, dan file yang sudah tersimpan sebelumnya tetap utuh.
- **AC-03 (Pemulihan Versi / Rollback):**
  - *Given* proyek memiliki minimal 2 versi (`v1` dan `v2`),
  - *When* pengguna memilih `Restore v1` di riwayat versi,
  - *Then* panel `Code` dan `Preview` kembali menampilkan state `v1` dan sistem mencatat snapshot aktif baru tanpa menghapus histori `v2`.
- **AC-04 (Perbaikan Error Otomatis):**
  - *Given* kode hasil generasi atau edit manual menimbulkan error kompilasi/runtime di preview,
  - *When* pengguna menekan tombol *Fix with AI*,
  - *Then* sistem menyertakan log error ke konteks AI, menghasilkan patch perbaikan, dan memperbarui preview hingga bebas error (atau berhenti dengan laporan jelas setelah 3 percobaan).
- **AC-05 (Batas Kuota / Rate Limit):**
  - *Given* akun pengguna paket `Free` telah mencapai batas harian (`7 pesan/hari` sebagai default awal),
  - *When* pengguna mencoba mengirim pesan ke-8,
  - *Then* server mengembalikan HTTP `429` dengan kode `QUOTA_EXCEEDED`, tidak memanggil LLM, dan UI menampilkan pesan sisa waktu reset atau opsi upgrade.
- **AC-06 (Fork Template Publik):**
  - *Given* pengguna membuka detail template di `/templates`,
  - *When* pengguna menekan tombol *Use Template / Fork*,
  - *Then* sistem menyalin snapshot template ke proyek baru milik pengguna, menambah `forks_count` +1, dan mengarahkan ke `/chat/[newId]`.
- **AC-07 (Idempotency Webhook Xendit):**
  - *Given* Xendit mengirim ulang webhook `PAID` dengan `xendit_invoice_id` yang sama lebih dari satu kali,
  - *When* endpoint `POST /api/v1/webhooks/xendit` menerima request kedua,
  - *Then* server memvalidasi `webhook_events`, mengembalikan HTTP `200`, dan **tidak** menambahkan saldo ke `credit_ledger` untuk kedua kalinya.
- **AC-08 (Normalisasi Gmail & Blokir Temp Mail):**
  - *Given* akun dengan `normalized_email = nama@gmail.com` sudah pernah mengklaim trial,
  - *When* pendaftar baru mencoba memakai `na.ma+promo@gmail.com` atau domain disposable (`tempmail`),
  - *Then* domain disposable ditolak saat registrasi, dan varian alias/titik Gmail tetap dipetakan ke `nama@gmail.com` sehingga tidak bisa mengklaim trial kedua.
- **AC-09 (Verifikasi OTP HP untuk Free Trial):**
  - *Given* pengguna baru baru selesai sign-up via Clerk (Google/GitHub/Email) tetapi belum memverifikasi nomor HP,
  - *When* pengguna membuka workspace,
  - *Then* kredit *free trial* belum cair hingga OTP SMS/WhatsApp terverifikasi dan `phone_hash` belum pernah terdaftar pada akun lain.
- **AC-10 (Dynamic Custom Endpoint LLM):**
  - *Given* admin menambahkan provider `openai_compatible` atau `anthropic_compatible` baru dan lulus *Test Connection* di `/admin`,
  - *When* admin mengaktifkannya sebagai prioritas utama untuk tier `pro`,
  - *Then* permintaan generasi chat berikutnya langsung merutekan trafik ke endpoint tersebut tanpa perlu redeploy aplikasi.
- **AC-11 (Generasi Expo Android & iOS):**
  - *Given* pengguna memilih framework `Expo (React Native)` pada dropdown di bawah prompt utama,
  - *When* pengguna mengirim prompt membuat aplikasi kasir/to-do mobile,
  - *Then* AI menggunakan starter template `expo_rn` dengan komponen React Native/NativeWind dan menampilkan hasil pada *device frame* mobile via React Native Web.
- **AC-12 (Deploy to Vercel & Export ZIP — Gated Berbayar):**
  - *Given* pengguna sudah memiliki snapshot versi valid pada proyek web,
  - *When* pengguna paket `Pro`/`Team` menekan **Download ZIP** atau **Deploy to Vercel**,
  - *Then* unduhan menghasilkan arsip kode lengkap beserta `.env.example`, atau proses deploy membuat proyek di Vercel dan menampilkan URL produksi beserta status build. Jika pengguna paket `Free` memanggil `GET /api/v1/projects/:id/export-zip`, server menolak dengan HTTP `403` (`PLAN_LOCKED`).

### 6.2 Edge Cases yang Harus Ditangani
- **Kondisi Kosong (Empty States):** Pengguna baru belum memiliki proyek (`/projects`), pencarian template tidak menemukan hasil (`/templates`), atau prompt dikirim dalam keadaan kosong/hanya spasi.
- **Kegagalan Lampiran:** File melebihi `10 MB` atau format tidak didukung harus ditolak di client dan server dengan pesan jelas sebelum memanggil LLM.
- **Koneksi Terputus Saat Streaming:** Jika tab browser ditutup atau jaringan putus saat generasi berjalan, reload halaman `/chat/[id]` harus memuat state pesan dan file terakhir yang berhasil disimpan di database.
- **Konflik Edit Manual vs AI:** Jika pengguna mengedit file secara manual di *Code Viewer* lalu mengirim prompt baru, AI wajib membaca versi file terbaru (bukan snapshot lama dari riwayat chat).
- **Isolasi Preview Gagal:** Jika iframe sandbox tidak dapat diinisialisasi (mis. browser memblokir storage/Cross-Origin Isolation), tampilkan fallback instruksi + tetap izinkan akses penuh ke tab *Code*.
- **Guest Draft Persistence:** Jika pengunjung belum login mengetik prompt dan memilih `framework_id` di halaman `/`, simpan sementara di `sessionStorage` (TTL 24 jam) dan pulihkan otomatis setelah login Clerk selesai sehingga pengguna tidak perlu mengetik ulang.

## 7. Metrik Sukses, Risiko & Mitigasi

### 7.1 KPI Utama & Metrik Guardrail
| Kategori | Metrik | Target MVP |
| --- | --- | --- |
| **Aktivasi** | % pengguna baru yang berhasil menghasilkan >= 1 preview valid | `>= 60%` |
| **Kualitas AI** | *First-try preview render rate* (tanpa error runtime) | `>= 85%` |
| **Efisiensi Iterasi** | Rata-rata siklus *Fix with AI* hingga build bersih | `<= 1,5 siklus` |
| **Performa** | TTFT streaming chat (p50 / p95) | `< 2,5 dtk / < 5 dtk` |
| **Guardrail Biaya** | Rata-rata biaya token LLM per generasi awal | Dipantau & dibatasi per tier |
| **Guardrail Keamanan** | Insiden sandbox escape / kebocoran secret | `0` insiden |

### 7.2 Risiko & Rencana Mitigasi
| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| Biaya token LLM membengkak akibat loop perbaikan atau prompt besar | Tinggi | Prompt caching, diff-based edits, batas 3x auto-fix, dan rate limit per akun |
| Kode hasil generasi mengandung celah XSS/akses tidak sah | Tinggi | Origin terpisah untuk preview iframe, header CSP ketat, validasi path file |
| Sinkronisasi lambat antara *Code Viewer*, *Design Mode*, dan konteks AI | Sedang | Satu *single source of truth* (virtual FS state + snapshot versi) sebelum tiap prompt |
| Ketersediaan provider LLM / sandbox terganggu | Sedang | Retry dengan backoff, pesan error ramah pengguna, dan abstraksi adapter provider |

## 8. Milestone & Rencana Rilis

1. **Fase 1 — Fondasi & Shell Workspace (Minggu 1–2):**
   - Inisialisasi Next.js (App Router), Tailwind CSS, shadcn/ui di `C:\dev\v0_clone`.
   - Autentikasi, skema PostgreSQL + migrasi awal, halaman `/`, `/pricing`, dan layout dasar `/chat/[id]`.
2. **Fase 2 — MVP Core AI Builder Loop (Minggu 3–5):**
   - `PromptComposer`, integrasi streaming LLM (AI SDK), `AgentTimeline` + tombol *Stop*.
   - Virtual file system, *Code Viewer* dengan diff, `project_versions` (restore), live preview sandbox, *Fix with AI*, dan galeri `/templates` dengan fitur *Fork*.
3. **Fase 3 — Ekosistem, Visual Editing & Monetisasi (Minggu 6–9):**
   - *Design Mode* visual editor, terminal dengan mode izin `Ask`/`Auto`/`Full`.
   - Sistem kredit/ledger + webhook **Xendit** idempotent (QRIS / Virtual Account / e-Wallet / Kartu / Invoice), `/billing` & `/usage`, **Dashboard Admin (`/admin` di belakang Cloudflare Zero Trust)** termasuk anti-phishing & takedown, kolaborasi tim/RBAC, sinkronisasi GitHub, integrasi eksternal & MCP client, serta **Deploy to Vercel (1-Klik)**.
4. **Fase 4 — Hardening & Peluncuran (Minggu 10–12):**
   - Pengujian unit/integrasi/E2E (Playwright), audit keamanan sandbox & CSP, benchmark kualitas 25 prompt, observability, dan CI/CD produksi.

## 9. Keputusan Teknis Terkonfirmasi & `[TBD]` Tersisa

1. **Provider LLM Utama:** Multi-provider melalui Vercel AI SDK (Gemini, OpenAI, Anthropic) + dukungan **custom OpenAI-compatible & Anthropic-compatible endpoints** yang dapat diatur langsung dari Dashboard Admin (`llm_providers`).
2. **Teknologi Sandbox Preview (MVP):** Client-side **Sandpack / WebContainer** (ringan, cepat, tanpa beban container backend di awal).
3. **Auth & Database:** **Clerk** + **PostgreSQL (Neon / Supabase)**.
4. **Payment Gateway & Skema Monetisasi Awal:** Gunakan **Xendit** untuk pembayaran di Fase 3 (webhook `/api/v1/webhooks/xendit`); pada MVP (Fase 1–2) siapkan tabel `credit_ledger` + kuota harian lokal lebih dulu agar skema DB siap tanpa memperlambat rilis core AI builder loop.
5. **Nama Produk & Branding:** `[TBD]` (nama aplikasi independen pengganti merek referensi, sementara dapat memakai kode kerja `appforge` / `builder`).
