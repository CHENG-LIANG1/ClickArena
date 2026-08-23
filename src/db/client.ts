import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is required");
}

const globalForDb = globalThis as unknown as {
  bidstarterSql?: ReturnType<typeof postgres>;
};

const client =
  globalForDb.bidstarterSql ??
  postgres(connectionString, {
    max: process.env.NODE_ENV === "production" ? 1 : 3,
    prepare: false,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.bidstarterSql = client;
}

export const sqlClient = client;
export const db = drizzle(client, { schema });
