import { getDb } from "../src/db";
import { migrateDb } from "../src/db/migrate";

/** Dipanggil saat build di Vercel. Hanya build produksi yang menyentuh database; bila gagal, build berhenti dan versi lama tetap tayang. */
async function main() {
  if (process.env.VERCEL_ENV !== "production") return console.log("Bukan produksi: migrasi dilewati.");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL belum diisi.");
  await migrateDb(getDb());
  console.log("Migrasi produksi selesai.");
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
