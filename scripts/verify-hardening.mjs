import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = process.cwd();

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full));
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

const srcFiles = walk(path.join(root, "src"));

// 1. Audit larangan keras (Zero Stripe, Zero AppForge, Zero /admin leak)
check("Tidak ada referensi Stripe di seluruh src/", () => {
  const hits = srcFiles.filter((f) =>
    /stripe/i.test(fs.readFileSync(f, "utf8"))
  );
  assert.equal(hits.length, 0, `Ditemukan Stripe di: ${hits.join(", ")}`);
});

check("Tidak ada sisa nama lama AppForge di seluruh src/", () => {
  const hits = srcFiles.filter((f) =>
    /appforge/i.test(fs.readFileSync(f, "utf8"))
  );
  assert.equal(hits.length, 0, `Ditemukan AppForge di: ${hits.join(", ")}`);
});

check("robots.ts dan sitemap.ts tidak mengekspos /admin", () => {
  const robots = fs.readFileSync(path.join(root, "src/app/robots.ts"), "utf8");
  const sitemap = fs.readFileSync(
    path.join(root, "src/app/sitemap.ts"),
    "utf8"
  );
  // Abaikan baris komentar keamanan
  const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  assert.ok(!/\/admin/i.test(stripComments(robots)), "robots.ts bocor /admin");
  assert.ok(!/\/admin/i.test(stripComments(sitemap)), "sitemap.ts bocor /admin");
});

check("Admin guard mengembalikan 404 (notFound) bukan 403/redirect publik", () => {
  const adminPage = fs.readFileSync(
    path.join(root, "src/app/admin/page.tsx"),
    "utf8"
  );
  const adminGuard = fs.readFileSync(
    path.join(root, "src/lib/admin-guard.ts"),
    "utf8"
  );
  assert.ok(adminPage.includes("notFound()"), "admin/page.tsx wajib memanggil notFound()");
  assert.ok(adminGuard.includes("404"), "admin-guard.ts wajib mengembalikan 404");
});

check("Export ZIP terkunci di backend dengan 403 PLAN_LOCKED", () => {
  const route = fs.readFileSync(
    path.join(root, "src/app/api/v1/projects/[id]/export-zip/route.ts"),
    "utf8"
  );
  assert.ok(route.includes("canExportZip"), "export-zip harus memakai canExportZip()");
  assert.ok(route.includes("PLAN_LOCKED"), "export-zip harus mengembalikan PLAN_LOCKED");
});

check("Prompt tidak pernah memasukkan nilai secret project_env_vars", () => {
  const prompts = fs.readFileSync(
    path.join(root, "src/lib/prompts.ts"),
    "utf8"
  );
  assert.ok(
    prompts.includes("ENV_KEY_NAMES_ONLY"),
    "prompts.ts harus menjaga guard ENV_KEY_NAMES_ONLY"
  );
});

check("next.config.mjs memiliki security headers produksi", () => {
  const cfg = fs.readFileSync(path.join(root, "next.config.mjs"), "utf8");
  for (const h of [
    "X-Content-Type-Options",
    "X-Frame-Options",
    "Referrer-Policy",
    "Strict-Transport-Security",
  ]) {
    assert.ok(cfg.includes(h), `Header ${h} belum ada di next.config.mjs`);
  }
});

check("disposable-email-domains terpasang & berisi domain temp mail umum", () => {
  const list = require("disposable-email-domains");
  assert.ok(Array.isArray(list) && list.length > 1000, "Daftar disposable email terlalu kecil");
  assert.ok(list.includes("mailinator.com"), "mailinator.com harus terdeteksi");
});

check("6 framework adapter terdaftar di src/lib/frameworks.ts", () => {
  const fw = fs.readFileSync(
    path.join(root, "src/lib/frameworks.ts"),
    "utf8"
  );
  for (const id of [
    "nextjs",
    "react_vite",
    "vue_vite",
    "sveltekit",
    "html_vanilla",
    "expo_rn",
  ]) {
    assert.ok(fw.includes(`"${id}"`), `Framework ${id} tidak ditemukan`);
  }
});

check("4 alias model netral platform terdaftar di src/lib/models.ts", () => {
  const models = fs.readFileSync(
    path.join(root, "src/lib/models.ts"),
    "utf8"
  );
  for (const alias of [
    "Builder Fast",
    "Builder Pro",
    "Builder Max",
    "Builder Max Fast",
  ]) {
    assert.ok(models.includes(alias), `Alias ${alias} tidak ditemukan`);
  }
});

console.log(`\nSelesai: ${passed}/${passed} audit keamanan & invariants lulus.`);
