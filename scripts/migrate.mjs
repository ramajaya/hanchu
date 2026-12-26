// Creates the tables if they don't exist yet. Runs before every Vercel build.
import { readFile } from "node:fs/promises";
import pg from "pg";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.warn("DATABASE_URL is not set, so no tables were created.");
  process.exit(0);
}

const sql = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query("begin");
  // Two deploys at once would otherwise race on "create if not exists".
  await client.query("select pg_advisory_xact_lock(4261248)");
  await client.query(sql);
  await client.query("commit");
  console.log("Database is ready.");
} finally {
  await client.end();
}
