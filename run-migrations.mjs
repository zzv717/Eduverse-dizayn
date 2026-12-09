import { config } from "dotenv";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

config({ path: ".env.local" });
config({ path: ".env" });

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL topilmadi.");
}

const client = postgres(connectionString, {
  max: 1,
});

try {
  console.log("PostgreSQL ga ulanmoqda...");

  const db = drizzle(client);

  await migrate(db, {
    migrationsFolder: "./drizzle",
  });

  console.log("MIGRATIONS SUCCESSFULLY APPLIED!");
} catch (error) {
  console.error("MIGRATION FAILED:");
  console.error(error);

  process.exitCode = 1;
} finally {
  await client.end();
}