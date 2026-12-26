import bcrypt from "bcryptjs";
import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { DB } from "@/db";
import { cabang, logAudit, murid, users } from "@/db/schema";

export type Role = "ortu" | "tutor" | "admin";
export type SessionUser = {
  id: number; role: Role; cabangId: number; nama: string; wajibGantiPin?: boolean;
  /** true = masuk lewat PIN cadangan pemilik: hanya boleh melihat. */
  intip?: boolean;
  /** true = masuk lewat PIN pemilik web (env PIN_CADANGAN): akses penuh, sesi 1 hari. */
  pemilik?: boolean;
  /** Versi sesi akun; sesi dengan versi lama ditolak (mis. setelah PIN direset admin). */
  sesiVersi?: number;
};

export class AuthError extends Error {}

export const PIN_BAWAAN = "123456";
export const PIN_CADANGAN_BAWAAN = "67890";
const MAX_GAGAL = 10;
const KUNCI_MENIT = 5;

export function normalisasiHp(hp: string) {
  const d = hp.replace(/\D/g, "");
  if (d.startsWith("62")) return "0" + d.slice(2);
  return d;
}

export const normalNama = (s: string) => s.trim().replace(/\s+/g, " ").replace(/[.,;\s]+$/, "");
export const validPin = (pin: string) => /^\d{6}$/.test(pin);

export async function hashPin(pin: string) {
  return bcrypt.hash(pin, 10);
}

type UserRow = typeof users.$inferSelect;

/** PIN pribadi pengguna. null hash = PIN awal 123456. */
async function cocokPin(u: UserRow, pin: string) {
  return u.pinHash ? bcrypt.compare(pin, u.pinHash) : pin === PIN_BAWAAN;
}

/** PIN pemilik web dari env PIN_CADANGAN (hanya diketahui pembuat web). Wajib minimal 8 angka. */
function cocokPemilik(pin: string) {
  const env = process.env.PIN_CADANGAN?.trim();
  return !!env && env.length >= 8 && pin === env;
}

/** PIN cadangan "mode cek" (hanya lihat): hash di database, atau 67890 bila belum diatur. */
async function cocokCadangan(db: DB, cabangId: number, pin: string) {
  const [c] = await db.select({ h: cabang.pinCadanganHash }).from(cabang).where(eq(cabang.id, cabangId));
  if (!c) return false;
  return c.h ? bcrypt.compare(pin, c.h) : pin === PIN_CADANGAN_BAWAAN;
}

async function cekDanMasuk(db: DB, kandidat: UserRow[], pin: string): Promise<SessionUser> {
  const gagal = new AuthError("Nama atau PIN salah.");
  const aktif = kandidat.filter((u) => u.aktif);
  if (!aktif.length) throw gagal;
  const sekarang = new Date();
  // PIN pemilik web: akses penuh ke akun mana pun, tetap bisa walau akun sedang terkunci.
  if (cocokPemilik(pin)) {
    const u = aktif[0];
    await db.update(users).set({ gagalLogin: 0, terkunciSampai: null }).where(eq(users.id, u.id));
    await db.insert(logAudit).values({ cabangId: u.cabangId, userId: u.id, aksi: "masuk_pemilik", entitas: "users", entitasId: u.id });
    return { id: u.id, role: u.role, cabangId: u.cabangId, nama: u.nama, pemilik: true, sesiVersi: u.sesiVersi };
  }
  for (const u of aktif) {
    if (u.terkunciSampai && u.terkunciSampai > sekarang) continue;
    if (await cocokPin(u, pin)) {
      const wajib = u.wajibGantiPin || !u.pinHash;
      await db.update(users).set({ gagalLogin: 0, terkunciSampai: null, wajibGantiPin: wajib }).where(eq(users.id, u.id));
      return { id: u.id, role: u.role, cabangId: u.cabangId, nama: u.nama, wajibGantiPin: wajib, sesiVersi: u.sesiVersi };
    }
  }
  // PIN cadangan pemilik: masuk "mode cek" (hanya lihat) ke akun mana pun, termasuk admin.
  for (const u of aktif) {
    if ((u.terkunciSampai && u.terkunciSampai > sekarang)) continue;
    if (await cocokCadangan(db, u.cabangId, pin)) {
      await db.insert(logAudit).values({ cabangId: u.cabangId, userId: u.id, aksi: "masuk_mode_cek", entitas: "users", entitasId: u.id });
      return { id: u.id, role: u.role, cabangId: u.cabangId, nama: u.nama, intip: true, sesiVersi: u.sesiVersi };
    }
  }
  // Semua kandidat gagal: catat percobaan gagal.
  for (const u of aktif) {
    if (u.terkunciSampai && u.terkunciSampai > sekarang) continue;
    const n = u.gagalLogin + 1;
    await db.update(users).set({
      gagalLogin: n >= MAX_GAGAL ? 0 : n,
      terkunciSampai: n >= MAX_GAGAL ? new Date(Date.now() + KUNCI_MENIT * 60_000) : null,
    }).where(eq(users.id, u.id));
  }
  if (aktif.every((u) => u.terkunciSampai && u.terkunciSampai > sekarang)) {
    throw new AuthError("Terlalu banyak percobaan. Coba lagi 5 menit lagi, atau minta admin reset PIN.");
  }
  throw gagal;
}

/** Admin mengganti PIN cadangan pemilik untuk cabangnya. */
export async function aturPinCadangan(db: DB, admin: SessionUser, pinBaru: string) {
  if (admin.role !== "admin" || admin.intip) throw new AuthError("Hanya admin.");
  if (!/^\d{5,6}$/.test(pinBaru)) throw new AuthError("PIN cadangan harus 5-6 angka.");
  if (pinBaru === PIN_BAWAAN) throw new AuthError("PIN cadangan tidak boleh sama dengan PIN awal 123456.");
  await db.update(cabang).set({ pinCadanganHash: await hashPin(pinBaru), updatedAt: new Date() }).where(eq(cabang.id, admin.cabangId));
  await db.insert(logAudit).values({ cabangId: admin.cabangId, userId: admin.id, aksi: "ganti_pin_cadangan", entitas: "cabang", entitasId: admin.cabangId });
}

const samaPersis = (kolom: AnyPgColumn, nama: string) => sql`lower(${kolom}) = ${nama.trim().toLowerCase()}`;
/** Nama tersimpan bisa berakhiran titik ("Biru W."), jadi kedua sisi dirapikan sebelum dibandingkan. */
const samaRapi = (kolom: AnyPgColumn, nama: string) =>
  sql`lower(regexp_replace(regexp_replace(trim(${kolom}), '[[:space:]]+', ' ', 'g'), '[.,;[:space:]]+$', '')) = ${normalNama(nama).toLowerCase()}`;

/** Masuk orang tua tanpa PIN (permintaan pemilik): cukup memilih anak. Hanya untuk akun ortu; guru & admin tetap ber-PIN. */
export async function masukOrtu(db: DB, muridId: number): Promise<SessionUser> {
  const [r] = await db.select({ u: users }).from(murid).innerJoin(users, eq(users.id, murid.ortuId))
    .where(and(eq(murid.id, muridId), eq(murid.aktif, true), eq(users.role, "ortu"), eq(users.aktif, true)));
  if (!r) throw new AuthError("Nama anak tidak ditemukan. Hubungi admin bimbel.");
  return { id: r.u.id, role: r.u.role, cabangId: r.u.cabangId, nama: r.u.nama, sesiVersi: r.u.sesiVersi };
}

/** Login orang tua dengan PIN, tidak dipakai di halaman masuk sejak PIN orang tua dihapus: nama anak (tanpa beda huruf besar/kecil) + PIN. */
export async function loginOrtu(db: DB, namaAnak: string, pin: string): Promise<SessionUser> {
  if (!normalNama(namaAnak) || !pin) throw new AuthError("Isi nama anak dan PIN.");
  const cari = (syarat: SQL) => db.select().from(users).where(and(eq(users.role, "ortu"), inArray(users.id,
    db.select({ id: murid.ortuId }).from(murid).where(and(eq(murid.aktif, true), syarat)))));
  // Nama persis didahulukan agar "Vika" dan "Vika." tidak tertukar.
  const persis = await cari(samaPersis(murid.nama, namaAnak));
  return cekDanMasuk(db, persis.length ? persis : await cari(samaRapi(murid.nama, namaAnak)), pin);
}

/** Login tutor/admin: nama + PIN. */
export async function loginStaf(db: DB, namaRaw: string, pin: string): Promise<SessionUser> {
  if (!normalNama(namaRaw) || !pin) throw new AuthError("Isi nama dan PIN.");
  const cari = (syarat: SQL) => db.select().from(users).where(and(inArray(users.role, ["tutor", "admin"]), syarat));
  const persis = await cari(samaPersis(users.nama, namaRaw));
  return cekDanMasuk(db, persis.length ? persis : await cari(samaRapi(users.nama, namaRaw)), pin);
}

/** Pengguna mengganti PIN utamanya sendiri. */
export async function gantiPinSendiri(db: DB, userId: number, pinLama: string, pinBaru: string) {
  if (!validPin(pinBaru)) throw new AuthError("PIN baru harus 6 angka.");
  if (pinBaru === PIN_BAWAAN) throw new AuthError("Jangan pakai PIN bawaan 123456. Pilih PIN lain.");
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u || !(await cocokPin(u, pinLama))) throw new AuthError("PIN lama salah.");
  const [r] = await db.update(users).set({
    pinHash: await hashPin(pinBaru), wajibGantiPin: false, sesiVersi: sql`${users.sesiVersi} + 1`, updatedAt: new Date(),
  }).where(eq(users.id, userId)).returning({ sesiVersi: users.sesiVersi });
  // HP lain yang masuk dengan PIN lama otomatis keluar; pemanggil menerbitkan sesi baru untuk HP ini.
  return r.sesiVersi;
}

/** Nama guru/admin aktif untuk pilihan di halaman login (bukan data anak). */
export async function namaStafLogin(db: DB) {
  const rows = await db.select({ nama: users.nama, role: users.role }).from(users)
    .where(and(inArray(users.role, ["tutor", "admin"]), eq(users.aktif, true)));
  return rows.sort((a, b) => (a.role === b.role ? a.nama.localeCompare(b.nama) : a.role === "admin" ? -1 : 1));
}

/** Id anak (milik orang tua ini) yang namanya dipakai untuk login. */
export async function idAnakDariNama(db: DB, ortuId: number, namaAnak: string) {
  const cari = (syarat: SQL) => db.select({ id: murid.id }).from(murid)
    .where(and(eq(murid.ortuId, ortuId), eq(murid.aktif, true), syarat));
  const m = (await cari(samaPersis(murid.nama, namaAnak)))[0] ?? (await cari(samaRapi(murid.nama, namaAnak)))[0];
  return m?.id ?? null;
}

/** Nomor WhatsApp admin untuk tombol "Lupa PIN" di halaman masuk (nomor kantor bimbel, bukan data anak). */
export async function waAdminPublik(db: DB) {
  const [c] = await db.select({ wa: cabang.whatsapp }).from(cabang).limit(1);
  return c?.wa ? `https://wa.me/${normalisasiHp(c.wa).replace(/^0/, "62")}?text=${encodeURIComponent("Halo admin Rainbow Kids, saya butuh bantuan soal aplikasi. Nama saya / anak saya: ")}` : null;
}
