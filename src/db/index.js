import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema.js";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL sozlanmagan. .env.local faylini tekshiring.");
}

const globalForPostgres = globalThis;

const client =
  globalForPostgres.eduversePostgres ??
  postgres(connectionString, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPostgres.eduversePostgres = client;
}

export const db = drizzle(client, { schema });