import * as schema from "./schema";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import { PGlite } from "@electric-sql/pglite";
import { mkdirSync } from "node:fs";
import path from "node:path";

export type DB = ReturnType<typeof drizzlePglite<typeof schema>>;

const g = globalThis as unknown as { __db?: DB };

/** Neon bila DATABASE_URL diisi; selain itu PGlite lokal (dev/tes). */
export function createDb(opts?: { memory?: boolean }): DB {
  const url = process.env.DATABASE_URL;
  if (url && !opts?.memory) {
    return drizzleNeon(neon(url), { schema }) as unknown as DB;
  }
  const dir = opts?.memory ? undefined : process.env.PGLITE_DIR ?? ".data/pglite";
  if (dir) mkdirSync(path.dirname(dir), { recursive: true });
  return drizzlePglite(new PGlite(dir), { schema });
}

export function getDb(): DB {
  g.__db ??= createDb();
  return g.__db;
}

export { schema };
