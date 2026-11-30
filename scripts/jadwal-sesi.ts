import { and, eq, sql } from "drizzle-orm";
import { getDb } from "../src/db";
import { jadwal, kelas, users } from "../src/db/schema";
import * as d from "../src/lib/data";

const JAM: Record<string, [string, string]> = {
  "sesi 1": ["08:00", "09:00"], "sesi 2": ["09:00", "10:00"], "sesi 3": ["10:00", "11:00"],
  "sesi 4": ["11:00", "12:00"], "sesi 5": ["13:00", "14:00"],
};

/** Jadwal Sesi 1-5, Senin-Jumat. Pakai: npm run db:jadwal-sesi -- "Nama Admin" */
async function main() {
  const db = getDb();
  const [a] = await db.select().from(users).where(eq(users.nama, process.argv[2]));
  if (!a || a.role !== "admin") throw new Error("Admin tidak ditemukan.");
  const u = { id: a.id, role: a.role, cabangId: a.cabangId, nama: a.nama };
  for (const [nama, [mulai, selesai]] of Object.entries(JAM)) {
    const [k] = await db.select().from(kelas).where(and(eq(kelas.cabangId, a.cabangId), sql`lower(${kelas.nama}) = ${nama}`));
    if (!k) { console.log(`${nama}: tidak ada`); continue; }
    let n = 0;
    for (let hari = 1; hari <= 5; hari++) {
      const [ada] = await db.select().from(jadwal).where(and(eq(jadwal.kelasId, k.id), eq(jadwal.hari, hari), eq(jadwal.jamMulai, mulai)));
      if (ada) continue;
      await d.buatJadwal(db, u, { kelasId: k.id, hari, jamMulai: mulai, jamSelesai: selesai });
      n++;
    }
    console.log(`${k.nama}: ${mulai}-${selesai}, ${n} jadwal ditambah`);
  }
}
main().then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); });
