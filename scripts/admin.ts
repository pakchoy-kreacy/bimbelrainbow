import { getDb } from "../src/db";
import { cabang, users } from "../src/db/schema";
import { eq } from "drizzle-orm";
import { kodeAcak, normalisasiHp } from "../src/lib/auth-core";

/** Buat admin pertama + cabang (bila belum ada). Pakai: npm run db:admin -- "Nama Admin" 08xxxxxxxxxx */
async function main() {
  const [nama, hpRaw] = process.argv.slice(2);
  if (!nama || !hpRaw) throw new Error('Pakai: npm run db:admin -- "Nama Admin" 08xxxxxxxxxx');
  const db = getDb();
  const hp = normalisasiHp(hpRaw);
  let [cab] = await db.select().from(cabang).limit(1);
  cab ??= (await db.insert(cabang).values({ nama: "Bimba Rainbow Kids Griya Bekasi Permai" }).returning())[0];
  const [ada] = await db.select().from(users).where(eq(users.hp, hp));
  if (ada) throw new Error("Nomor HP sudah terdaftar.");
  const kode = kodeAcak();
  await db.insert(users).values({
    cabangId: cab.id, role: "admin", nama, hp, kodeAktivasi: kode, kodeBerlakuSampai: new Date(Date.now() + 7 * 24 * 3600_000),
  });
  console.log(`Admin dibuat. Buka /aktivasi, HP ${hp}, kode ${kode} (berlaku 7 hari), lalu buat PIN.`);
}
main().then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); });
