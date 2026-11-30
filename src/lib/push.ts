import "server-only";
import * as webpush from "web-push";
import { and, eq, inArray } from "drizzle-orm";
import type { DB } from "@/db";
import { kelas, kelasMurid, murid, pushLangganan, users } from "@/db/schema";

export const vapidPublik = () => process.env.VAPID_PUBLIC_KEY ?? null;
let siap = false;
function aktif() {
  const pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  if (!siap) { webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:admin@rainbowkids.app", pub, priv); siap = true; }
  return true;
}

export async function simpanLangganan(db: DB, userId: number, sub: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  await db.insert(pushLangganan).values({ userId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth })
    .onConflictDoUpdate({ target: pushLangganan.endpoint, set: { userId, p256dh: sub.keys.p256dh, auth: sub.keys.auth } });
}

export async function hapusLangganan(db: DB, endpoint: string) {
  await db.delete(pushLangganan).where(eq(pushLangganan.endpoint, endpoint));
}

/** Kirim notifikasi ke HP. Tidak pernah menggagalkan aksi utama. */
export async function kirimPush(db: DB, userIds: number[], pesan: { judul: string; isi: string; url: string }) {
  try {
    const ids = [...new Set(userIds)];
    if (!ids.length || !aktif()) return;
    const subs = await db.select().from(pushLangganan).where(inArray(pushLangganan.userId, ids));
    await Promise.all(subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: pesan.judul, body: pesan.isi, url: pesan.url }), { TTL: 86400 });
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await hapusLangganan(db, s.endpoint);
      }
    }));
  } catch (e) {
    console.error("kirimPush gagal", e);
  }
}

// ---------- Penerima ----------

export async function idAdmin(db: DB, cabangId: number) {
  return (await db.select({ id: users.id }).from(users).where(and(eq(users.cabangId, cabangId), eq(users.role, "admin")))).map((x) => x.id);
}

export async function idTutorKelas(db: DB, kelasId: number) {
  return (await db.select({ id: kelas.tutorId }).from(kelas).where(eq(kelas.id, kelasId))).map((x) => x.id);
}

export async function idOrtuMurid(db: DB, muridId: number) {
  return (await db.select({ id: murid.ortuId }).from(murid).where(eq(murid.id, muridId))).map((x) => x.id);
}

/** Orang tua murid di satu kelas, atau semua orang tua di cabang bila kelasId null. */
export async function idOrtu(db: DB, cabangId: number, kelasId: number | null) {
  const rows = kelasId
    ? await db.select({ id: murid.ortuId }).from(kelasMurid).innerJoin(murid, eq(murid.id, kelasMurid.muridId))
      .where(and(eq(kelasMurid.kelasId, kelasId), eq(murid.aktif, true)))
    : await db.select({ id: murid.ortuId }).from(murid).where(and(eq(murid.cabangId, cabangId), eq(murid.aktif, true)));
  return rows.map((x) => x.id);
}
