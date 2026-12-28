import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL ?? "";
const hasDatabase = Boolean(databaseUrl);

function createOptionalDb() {
  const chain = {
    where: () => chain,
    orderBy: () => chain,
    limit: async () => [],
    groupBy: () => chain,
    innerJoin: () => chain,
    leftJoin: () => chain,
    on: () => chain,
    then: (resolve: (rows: never[]) => unknown, reject: (reason: unknown) => unknown) =>
      Promise.resolve<never[]>([]).then(resolve, reject),
  };

  return {
    select: () => ({
      from: () => chain,
      where: () => chain,
      orderBy: () => chain,
      limit: async () => [],
      groupBy: () => chain,
      innerJoin: () => chain,
      leftJoin: () => chain,
      on: () => chain,
    }),
    update: () => ({
      set: () => ({
        where: async () => undefined,
      }),
      where: async () => undefined,
    }),
    insert: () => ({
      values: () => ({
        returning: async () => [],
        onConflictDoUpdate: async () => undefined,
      }),
      returning: async () => [],
    }),
    delete: () => ({
      where: async () => undefined,
    }),
    execute: async () => ({ rows: [], rowCount: 0 }),
    transaction: async (fn: (tx: any) => Promise<any>) => fn(createOptionalDb()),
  } as any;
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool: Pool | null = hasDatabase
  ? (globalForDb.__arenaNextJsPostgresqlPool ??
      new Pool({
        connectionString: databaseUrl,
      }))
  : null;

if (pool && process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db: any = hasDatabase ? drizzle(pool!) : createOptionalDb();
export const hasDbConnection = hasDatabase;
