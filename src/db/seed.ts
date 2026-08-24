import { config } from "dotenv";

config({ path: ".env.local" });

async function main() {
  const { db, sqlClient } = await import("./client");
  const { siteCounters } = await import("./schema");

  await db.insert(siteCounters).values({ id: 1 }).onConflictDoNothing();

  console.log("Initialized empty arena counters. No sample listings were added.");
  await sqlClient.end();
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
