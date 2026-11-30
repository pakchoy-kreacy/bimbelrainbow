import { getDb } from "../src/db";
import { cabang, users } from "../src/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { normalisasiHp, normalNama, PIN_BAWAAN, PIN_CADANGAN_BAWAAN } from "../src/lib/auth-core";

/** Buat admin pertama + cabang (bila belum ada). Pakai: npm run db:admin -- "Nama Admin" [08xxxxxxxxxx] */
async function main() {
  const [namaRaw, hpRaw] = process.argv.slice(2);
  if (!namaRaw) throw new Error('Pakai: npm run db:admin -- "Nama Admin" [08xxxxxxxxxx]');
  const db = getDb();
  const nama = normalNama(namaRaw);
  let [cab] = await db.select().from(cabang).limit(1);
  cab ??= (await db.insert(cabang).values({ nama: "Bimba Rainbow Kids Griya Bekasi Permai" }).returning())[0];
  const [ada] = await db.select().from(users).where(and(eq(users.role, "admin"), sql`lower(${users.nama}) = ${nama.toLowerCase()}`));
  if (ada) throw new Error("Admin dengan nama itu sudah ada.");
  await db.insert(users).values({ cabangId: cab.id, role: "admin", nama, hp: hpRaw ? normalisasiHp(hpRaw) : null });
  console.log(`Admin "${nama}" dibuat. Masuk lewat tab Guru & Admin: nama "${nama}", PIN ${PIN_BAWAAN} (cadangan ${PIN_CADANGAN_BAWAAN}), lalu ganti PIN.`);
}
main().then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); });
