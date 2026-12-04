import { eq } from "drizzle-orm";
import { readSheet } from "read-excel-file/node";
import { getDb } from "../src/db";
import { users } from "../src/db/schema";
import * as d from "../src/lib/data";

const BULAN = ["januari","februari","maret","april","mei","juni","juli","agustus","september","oktober","november","desember"];
function ttl(v: unknown): { tempat: string; tgl: string } | null {
  const m = String(v ?? "").replace(/,/g, " ").match(/^\s*([a-zA-Z .]+?)\s+(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})/);
  if (!m) return null;
  const bl = BULAN.indexOf(m[3].toLowerCase()) + 1;
  if (!bl) return null;
  return { tempat: m[1].trim(), tgl: `${m[4]}-${String(bl).padStart(2, "0")}-${m[2].padStart(2, "0")}` };
}

/** Impor data siswa (NAMA, TEMPAT TGL LAHIR, JENIS KELAMIN, -, NAMA AYAH, NAMA IBU, ALAMAT, NO HP) + biodata. */
async function main() {
  const [admin, file] = process.argv.slice(2);
  const db = getDb();
  const [a] = await db.select().from(users).where(eq(users.nama, admin));
  if (!a || a.role !== "admin") throw new Error("Admin tidak ditemukan.");
  const u = { id: a.id, role: a.role, cabangId: a.cabangId, nama: a.nama };
  const rows = (await readSheet(file)).slice(3).filter((r) => r[0]);
  let ok = 0; const gagal: string[] = [];
  for (const r of rows) {
    const nama = String(r[0]).trim();
    try {
      const id = await d.tambahAnak(db, u, { nama, hp: r[7] ? String(r[7]) : null, namaOrtu: r[5] ? String(r[5]) : null });
      const t = ttl(r[1]);
      if (t) await d.simpanBiodata(db, u, id, {
        namaLengkap: nama, tempatLahir: t.tempat, tglLahir: t.tgl,
        jenisKelamin: String(r[2] ?? "").toLowerCase().startsWith("p") ? "P" : "L",
        namaAyah: r[4] ? String(r[4]) : null, namaIbu: r[5] ? String(r[5]) : null,
        alamat: r[6] ? String(r[6]) : null, hpIbu: r[7] ? String(r[7]) : null,
      });
      else gagal.push(`${nama}: tanggal lahir tidak terbaca (${r[1]}), biodata dilewati`);
      ok++;
    } catch (e) { gagal.push(`${nama}: ${(e as Error).message}`); }
  }
  console.log(`${ok} dari ${rows.length} siswa masuk.`);
  gagal.forEach((g) => console.log(" -", g));
}
main().then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); });
