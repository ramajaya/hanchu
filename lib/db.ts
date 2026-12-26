import pg from "pg";
import { HttpError } from "./http-error";

let pool: pg.Pool | undefined;

export function db(): pg.Pool {
  if (!process.env.DATABASE_URL) {
    throw new HttpError(503, "Hanchu isn't connected to its database yet. Please try again soon.");
  }
  if (!pool) {
    pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 10_000,
    });
    // An idle connection dropped by the server must not crash the process.
    pool.on("error", (error) => console.error("Idle database connection failed:", error.message));
  }
  return pool;
}

export async function transaction<T>(run: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await db().connect();
  try {
    await client.query("begin");
    const result = await run(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
