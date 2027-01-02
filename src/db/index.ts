import { AsyncLocalStorage } from "node:async_hooks";
import { neon } from "@neondatabase/serverless";
import type { Pool as PgPool, PoolClient } from "pg";
import type { PGlite as PGliteInstance } from "@electric-sql/pglite";
import { logger } from "@/lib/logger";

const migrationContext = new AsyncLocalStorage<boolean>();

export type DbRow = Record<string, unknown>;

export interface SqlExecutor {
  (strings: TemplateStringsArray, ...params: unknown[]): Promise<DbRow[]>;
  transaction(
    queriesOrFn:
      | Promise<DbRow[]>[]
      | ((txn: SqlExecutor) => Array<Promise<DbRow[]> | unknown>)
  ): Promise<DbRow[][]>;
}

const globalForDb = globalThis as typeof globalThis & {
  __hajatPglite?: PGliteInstance;
  __hajatPgliteUrl?: string;
  __hajatPgliteInitPromise?: Promise<PGliteInstance>;
  __hajatPgliteMigrated?: Promise<void>;
  __hajatPgPool?: PgPool;
  __hajatPgUrl?: string;
  __hajatNeonClient?: ReturnType<typeof neon<false, false>>;
  __hajatNeonUrl?: string;
};

function getNeonClient(connectionString: string): ReturnType<typeof neon<false, false>> {
  if (globalForDb.__hajatNeonClient && globalForDb.__hajatNeonUrl === connectionString) {
    return globalForDb.__hajatNeonClient;
  }
  const client = neon(connectionString);
  globalForDb.__hajatNeonClient = client;
  globalForDb.__hajatNeonUrl = connectionString;
  return client;
}

function compileTaggedQuery(
  strings: TemplateStringsArray,
  params: unknown[]
): { text: string; values: unknown[] } {
  let text = "";
  for (let i = 0; i < strings.length; i++) {
    text += strings[i];
    if (i < params.length) {
      text += `$${i + 1}`;
    }
  }
  return { text, values: params };
}

function isLocalTcpPostgres(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      (parsed.protocol === "postgres:" || parsed.protocol === "postgresql:") &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

async function getPgliteClient(connectionString: string): Promise<PGliteInstance> {
  if (
    !globalForDb.__hajatPgliteInitPromise ||
    globalForDb.__hajatPgliteUrl !== connectionString
  ) {
    globalForDb.__hajatPgliteUrl = connectionString;
    globalForDb.__hajatPgliteMigrated = undefined;
    globalForDb.__hajatPgliteInitPromise = (async () => {
      const { PGlite } = await import("@electric-sql/pglite");
      const rawTarget = connectionString.slice("pglite://".length);
      const dataDir =
        !rawTarget || rawTarget === "memory" || rawTarget === ":memory:"
          ? undefined
          : rawTarget;
      const instance = dataDir ? new PGlite(dataDir) : new PGlite();
      await instance.waitReady;
      globalForDb.__hajatPglite = instance;
      return instance;
    })();
  }

  const instance = await globalForDb.__hajatPgliteInitPromise;
  if (migrationContext.getStore() === true) {
    return instance;
  }

  if (!globalForDb.__hajatPgliteMigrated) {
    globalForDb.__hajatPgliteMigrated = migrationContext
      .run(true, () => import("./migrate").then((m) => m.ensureSchemaMigrations()))
      .catch((err) => {
        globalForDb.__hajatPgliteMigrated = undefined;
        throw err;
      });
  }
  await globalForDb.__hajatPgliteMigrated;
  return instance;
}

async function getPgPool(connectionString: string): Promise<PgPool> {
  if (globalForDb.__hajatPgPool && globalForDb.__hajatPgUrl === connectionString) {
    return globalForDb.__hajatPgPool;
  }
  const pgModule = await import("pg");
  const PoolCtor = pgModule.Pool || pgModule.default?.Pool;
  const pool = new PoolCtor({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
  pool.on("error", (err: Error) => {
    logger.error("Unexpected idle PostgreSQL pool error", err);
  });
  globalForDb.__hajatPgPool = pool;
  globalForDb.__hajatPgUrl = connectionString;
  return pool;
}

interface PendingQuery {
  __isDeferredQuery: true;
  text: string;
  values: unknown[];
}

function isPendingQuery(value: unknown): value is PendingQuery {
  return (
    typeof value === "object" &&
    value !== null &&
    "__isDeferredQuery" in value &&
    (value as PendingQuery).__isDeferredQuery === true
  );
}

function createDeferredTxn(): SqlExecutor {
  const fn = (strings: TemplateStringsArray, ...params: unknown[]) => {
    const compiled = compileTaggedQuery(strings, params);
    return {
      __isDeferredQuery: true,
      text: compiled.text,
      values: compiled.values,
    } as unknown as Promise<DbRow[]>;
  };
  return Object.assign(fn, {
    transaction: async () => {
      throw new Error("Nested transactions are not supported");
    },
  });
}

function createDynamicExecutor(): SqlExecutor {
  const exec = async (
    strings: TemplateStringsArray,
    ...params: unknown[]
  ): Promise<DbRow[]> => {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not configured");
    }

    if (connectionString.startsWith("pglite://")) {
      if (process.env.VERCEL === "1") {
        throw new Error("pglite:// is not allowed in Vercel production");
      }
      const client = await getPgliteClient(connectionString);
      const { text, values } = compileTaggedQuery(strings, params);
      const result = await client.query(text, values);
      return (result.rows || []) as DbRow[];
    }

    if (isLocalTcpPostgres(connectionString)) {
      const pool = await getPgPool(connectionString);
      const { text, values } = compileTaggedQuery(strings, params);
      const result = await pool.query(text, values);
      return (result.rows || []) as DbRow[];
    }

    const neonClient = getNeonClient(connectionString);
    return (await neonClient(strings, ...params)) as DbRow[];
  };

  const transaction: SqlExecutor["transaction"] = async (queriesOrFn) => {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not configured");
    }

    if (connectionString.startsWith("pglite://")) {
      if (process.env.VERCEL === "1") {
        throw new Error("pglite:// is not allowed in Vercel production");
      }
      const client = await getPgliteClient(connectionString);
      if (typeof queriesOrFn === "function") {
        const txnItems = queriesOrFn(createDeferredTxn());
        return await client.transaction(async (tx) => {
          const results: DbRow[][] = [];
          for (const item of txnItems) {
            if (isPendingQuery(item)) {
              const res = await tx.query(item.text, item.values);
              results.push((res.rows || []) as DbRow[]);
            } else {
              results.push(await (item as Promise<DbRow[]>));
            }
          }
          return results;
        });
      }
      await client.exec("BEGIN");
      try {
        const results = await Promise.all(queriesOrFn);
        await client.exec("COMMIT");
        return results;
      } catch (err) {
        await client.exec("ROLLBACK");
        throw err;
      }
    }

    if (isLocalTcpPostgres(connectionString)) {
      const pool = await getPgPool(connectionString);
      const pgClient: PoolClient = await pool.connect();
      try {
        await pgClient.query("BEGIN");
        const results: DbRow[][] = [];
        if (typeof queriesOrFn === "function") {
          const txnItems = queriesOrFn(createDeferredTxn());
          for (const item of txnItems) {
            if (isPendingQuery(item)) {
              const res = await pgClient.query(item.text, item.values);
              results.push((res.rows || []) as DbRow[]);
            } else {
              results.push(await (item as Promise<DbRow[]>));
            }
          }
        } else {
          for (const q of queriesOrFn) {
            results.push(await q);
          }
        }
        await pgClient.query("COMMIT");
        return results;
      } catch (err) {
        await pgClient.query("ROLLBACK");
        throw err;
      } finally {
        pgClient.release();
      }
    }

    const neonClient = getNeonClient(connectionString);
    return (await neonClient.transaction(
      queriesOrFn as Parameters<typeof neonClient.transaction>[0]
    )) as DbRow[][];
  };

  return Object.assign(exec, { transaction });
}

const dynamicSql = createDynamicExecutor();

export function getSql(): SqlExecutor | null {
  return process.env.DATABASE_URL ? dynamicSql : null;
}

export async function resetDbClientForTests(): Promise<void> {
  if (globalForDb.__hajatPglite) {
    try {
      await globalForDb.__hajatPglite.close();
    } catch {
      // Ignore close errors in test teardown
    }
    globalForDb.__hajatPglite = undefined;
    globalForDb.__hajatPgliteUrl = undefined;
    globalForDb.__hajatPgliteInitPromise = undefined;
    globalForDb.__hajatPgliteMigrated = undefined;
  }
  globalForDb.__hajatNeonClient = undefined;
  globalForDb.__hajatNeonUrl = undefined;
  if (globalForDb.__hajatPgPool) {
    try {
      await globalForDb.__hajatPgPool.end();
    } catch {
      // Ignore close errors in test teardown
    }
    globalForDb.__hajatPgPool = undefined;
    globalForDb.__hajatPgUrl = undefined;
  }
}

export const sql: SqlExecutor | null = new Proxy(dynamicSql, {
  apply(target, thisArg, argArray) {
    if (!process.env.DATABASE_URL) {
      return Promise.reject(new Error("DATABASE_URL is not configured"));
    }
    return Reflect.apply(target, thisArg, argArray);
  },
  get(target, prop, receiver) {
    if (!process.env.DATABASE_URL) {
      return undefined;
    }
    return Reflect.get(target, prop, receiver);
  },
});
