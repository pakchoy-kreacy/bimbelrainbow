import { eq } from "drizzle-orm";
import { getDb } from "../src/db";
import { users } from "../src/db/schema";
import * as d from "../src/lib/data";

/** Siapkan cabang baru: kurikulum Bimba, Sesi 1-5, rekening bank. Pakai: npm run db:siapkan -- "Nama Admin" */
async function main() {
  const [nama] = process.argv.slice(2);
  const db = getDb();
  const [a] = await db.select().from(users).where(eq(users.nama, nama));
  if (!a || a.role !== "admin") throw new Error("Admin tidak ditemukan.");
  const u = { id: a.id, role: a.role, cabangId: a.cabangId, nama: a.nama };
  console.log("Kurikulum:", await d.pasangKurikulum(db, u));
  console.log("Sesi dibuat:", await d.buatSesiStandar(db, u, a.id));
  const c = await d.infoCabang(db, u);
  await d.simpanProfilBimbel(db, u, {
    nama: c!.nama, alamat: c!.alamat, whatsapp: c!.whatsapp,
    bankNama: "BCA", bankNorek: "4860141651", bankAtasNama: "Habibatul Wahidah",
  });
  console.log("Rekening BCA disimpan.");
}
main().then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); });
