import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { migrate as migrateNeon } from "drizzle-orm/neon-http/migrator";
import type { DB } from "./index";

/** Menjalankan migrasi SQL di folder ./drizzle ke database aktif. */
export async function migrateDb(db: DB, opts?: { memory?: boolean }) {
  const folder = "./drizzle";
  if (process.env.DATABASE_URL && !opts?.memory) {
    await migrateNeon(db as never, { migrationsFolder: folder });
  } else {
    await migratePglite(db, { migrationsFolder: folder });
  }
}
