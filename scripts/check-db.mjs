import { existsSync, readFileSync } from "fs";
import { resolve } from "path";
import postgres from "postgres";

function loadDatabaseUrl() {
  for (const filename of [".env.local", ".env"]) {
    const filePath = resolve(process.cwd(), filename);
    if (!existsSync(filePath)) continue;
    const content = readFileSync(filePath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eqIdx = line.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      if (key === "DATABASE_URL") {
        return line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
      }
    }
  }
  return process.env.DATABASE_URL ?? "";
}

const EXPECTED_TABLES = [
  "abuse_reports",
  "audit_logs",
  "chats",
  "credit_ledger",
  "deployments",
  "framework_templates",
  "integrations",
  "llm_providers",
  "messages",
  "otp_verifications",
  "payment_transactions",
  "project_env_vars",
  "project_versions",
  "projects",
  "templates",
  "users",
  "webhook_events",
];

const url = loadDatabaseUrl();
if (!url) {
  console.error("DATABASE_URL tidak ditemukan di .env.local atau .env");
  process.exit(1);
}

const sql = postgres(url, { prepare: false });
try {
  const rows = await sql`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name
  `;
  const existing = new Set(rows.map((r) => r.table_name));
  console.log("Tabel di schema public:");
  console.table(rows);

  const missing = EXPECTED_TABLES.filter((t) => !existing.has(t));
  console.log(
    `Status MintCode: ${EXPECTED_TABLES.length - missing.length}/${EXPECTED_TABLES.length} tabel ada.`
  );
  if (missing.length > 0) {
    console.log("Tabel yang belum ada:", missing.join(", "));
  }
} catch (err) {
  console.error("Gagal konek ke DB:", err);
  process.exitCode = 1;
} finally {
  await sql.end();
}
