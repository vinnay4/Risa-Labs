import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { embeddedMigrations } from "./embedded-migrations";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
let pool: pg.Pool | undefined;
let local: PGlite | undefined;
let starting: Promise<void> | undefined;
let relaxSsl = false;

function connectionString(): string {
  if (!relaxSsl) return databaseUrl;
  const stripped = databaseUrl.replace(/([?&])sslmode=[^&]*/gi, "$1").replace(/[?&]$/, "");
  const join = stripped.includes("?") ? "&" : "?";
  return `${stripped}${join}sslmode=no-verify`;
}

function getPool(): pg.Pool {
  pool ??= new pg.Pool({ connectionString: connectionString(), max: 5, connectionTimeoutMillis: 15_000 });
  return pool;
}

function sslFailure(error: unknown): boolean {
  const message = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return message.includes("self-signed") || message.includes("unable to verify") || message.includes("certificate") || message.includes("no encryption") || message.includes("pg_hba") || message.includes("ssl");
}

export type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;
type Exec = (sqlText: string) => Promise<void>;

async function raw<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  if (databaseUrl !== "") {
    const result = await getPool().query(text, params);
    return result.rows as T[];
  }
  if (!local) throw new Error("Local database has not started.");
  const result = await local.query<T>(text, params);
  return result.rows;
}

async function withConnection<T>(run: (query: Query, exec: Exec) => Promise<T>, options?: { skipReady?: boolean }): Promise<T> {
  if (!options?.skipReady) await ready();
  if (databaseUrl !== "") {
    const client = await getPool().connect();
    const query: Query = async (text, params = []) => (await client.query(text, params)).rows as never;
    const exec: Exec = async (sqlText) => {
      await client.query(sqlText);
    };
    try {
      return await run(query, exec);
    } finally {
      client.release();
    }
  }
  const query: Query = (text, params = []) => raw(text, params);
  const exec: Exec = async (sqlText) => {
    if (!local) throw new Error("Local database has not started.");
    await local.exec(sqlText);
  };
  return run(query, exec);
}

async function migrationFiles(): Promise<{ name: string; sql: string }[]> {
  const dir = path.join(process.cwd(), "migrations");
  const names = (await readdir(dir).catch(() => [])).filter((file) => file.endsWith(".sql")).sort();
  if (names.length === 0) return embeddedMigrations;
  const files = [];
  for (const name of names) files.push({ name, sql: await readFile(path.join(dir, name), "utf8") });
  return files;
}

async function ensureSchema(query: Query, exec: Exec): Promise<void> {
  await query("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
  const done = new Set((await query<{ name: string }>("select name from schema_migrations")).map((row) => row.name));
  for (const file of await migrationFiles()) {
    if (done.has(file.name)) continue;
    await query("begin");
    try {
      await exec(file.sql);
      await query("insert into schema_migrations (name) values ($1) on conflict (name) do nothing", [file.name]);
      await query("commit");
    } catch (error) {
      try {
        await query("rollback");
      } catch {
        // The statement already aborted the transaction.
      }
      throw error;
    }
  }
}

async function openBooks(): Promise<void> {
  await withConnection(async (query, exec) => {
    if (databaseUrl !== "") await query("select pg_advisory_lock(7272742)");
    try {
      await ensureSchema(query, exec);
      const seeded = await query<{ value: string }>("select value from meta where key = 'seeded'");
      if (seeded.length === 0) {
        const { seedDatabase } = await import("./seed");
        await seedDatabase(query);
      }
    } catch (error) {
      try {
        await query("rollback");
      } catch {
        // Nothing to roll back, or the connection is already closed.
      }
      throw error;
    } finally {
      if (databaseUrl !== "") {
        try {
          await query("select pg_advisory_unlock(7272742)");
        } catch {
          // The connection failed before the lock could be released.
        }
      }
    }
  }, { skipReady: true });
}

async function boot(): Promise<void> {
  if (databaseUrl === "") {
    const { PGlite } = await import("@electric-sql/pglite");
    const dir = path.join(process.cwd(), ".data", "pglite");
    await mkdir(path.dirname(dir), { recursive: true });
    local = new PGlite(dir);
    await local.waitReady;
    await openBooks();
    return;
  }
  try {
    await openBooks();
  } catch (error) {
    if (!relaxSsl && sslFailure(error)) {
      relaxSsl = true;
      await pool?.end().catch(() => undefined);
      pool = undefined;
      await openBooks();
      return;
    }
    throw error;
  }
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
