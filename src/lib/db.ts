import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
let pool: pg.Pool | undefined;
let local: PGlite | undefined;
let starting: Promise<void> | undefined;

async function raw<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  if (databaseUrl !== "") {
    pool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    const result = await pool.query(text, params);
    return result.rows as T[];
  }
  if (!local) throw new Error("Local database has not started.");
  const result = await local.query<T>(text, params);
  return result.rows;
}

export type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

async function withConnection<T>(run: (query: Query) => Promise<T>, options?: { skipReady?: boolean }): Promise<T> {
  if (!options?.skipReady) await ready();
  if (databaseUrl !== "") {
    pool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    const client = await pool.connect();
    const query: Query = async (text, params = []) => (await client.query(text, params)).rows as never;
    try {
      return await run(query);
    } finally {
      client.release();
    }
  }
  const query: Query = (text, params = []) => raw(text, params);
  return run(query);
}

async function boot(): Promise<void> {
  if (databaseUrl === "") {
    const { PGlite } = await import("@electric-sql/pglite");
    const dir = path.join(process.cwd(), ".data", "pglite");
    await mkdir(path.dirname(dir), { recursive: true });
    local = new PGlite(dir);
    await local.waitReady;
    const migrations = path.join(process.cwd(), "migrations");
    const files = (await readdir(migrations).catch(() => [])).filter((file) => file.endsWith(".sql")).sort();
    for (const file of files) await local.exec(await readFile(path.join(migrations, file), "utf8"));
  } else {
    pool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
  }
  await withConnection(async (query) => {
    if (databaseUrl !== "") await query("select pg_advisory_lock(7272742)");
    try {
      const seeded = await query<{ value: string }>("select value from meta where key = 'seeded'");
      if (seeded.length === 0) {
        const { seedDatabase } = await import("./seed");
        await seedDatabase(query);
      }
    } finally {
      if (databaseUrl !== "") await query("select pg_advisory_unlock(7272742)");
    }
  }, { skipReady: true });
}

export async function ready(): Promise<void> {
  starting ??= boot().catch((error: unknown) => {
    starting = undefined;
    throw error;
  });
  await starting;
}

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  await ready();
  return raw<T>(text, params);
}

export async function transaction<T>(run: (query: Query) => Promise<T>): Promise<T> {
  return withConnection(async (query) => {
    await query("begin");
    try {
      const result = await run(query);
      await query("commit");
      return result;
    } catch (error) {
      await query("rollback");
      throw error;
    }
  });
}

export async function resetDemoDb(): Promise<void> {
  await ready();
  const { resetDatabase } = await import("./seed");
  await withConnection((query) => resetDatabase(query));
}

export function usingPostgres(): boolean {
  return databaseUrl !== "";
}
