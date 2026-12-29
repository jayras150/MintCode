import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

const globalForDb = globalThis as unknown as {
  postgresClient: postgres.Sql | undefined;
};

function createClient(): postgres.Sql {
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL belum dikonfigurasi. Isi variabel lingkungan sebelum mengakses database."
    );
  }
  return postgres(connectionString, {
    prepare: false,
    max: process.env.NODE_ENV === "production" ? 10 : 3,
  });
}

export function getDb() {
  if (!globalForDb.postgresClient) {
    globalForDb.postgresClient = createClient();
  }
  return drizzle(globalForDb.postgresClient, { schema });
}

export { schema };
