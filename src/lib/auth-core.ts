import bcrypt from "bcryptjs";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { DB } from "@/db";
import { murid, users } from "@/db/schema";

export type Role = "ortu" | "tutor" | "admin";
export type SessionUser = { id: number; role: Role; cabangId: number; nama: string; wajibGantiPin?: boolean };

export class AuthError extends Error {}

export const PIN_BAWAAN = "123456";
export const PIN_CADANGAN_BAWAAN = "67890";
const MAX_GAGAL = 5;
const KUNCI_MENIT = 15;

export function normalisasiHp(hp: string) {
  const d = hp.replace(/\D/g, "");
  if (d.startsWith("62")) return "0" + d.slice(2);
  return d;
}

export const normalNama = (s: string) => s.trim().replace(/\s+/g, " ");
export const validPin = (pin: string) => /^\d{6}$/.test(pin);

export async function hashPin(pin: string) {
  return bcrypt.hash(pin, 10);
}

type UserRow = typeof users.$inferSelect;

/** Cocokkan PIN utama atau PIN cadangan. null hash = PIN bawaan. */
async function cocokPin(u: UserRow, pin: string): Promise<"utama" | "cadangan" | null> {
  const utama = u.pinHash ? await bcrypt.compare(pin, u.pinHash) : pin === PIN_BAWAAN;
  if (utama) return "utama";
  const cad = u.pinCadanganHash ? await bcrypt.compare(pin, u.pinCadanganHash) : pin === PIN_CADANGAN_BAWAAN;
  return cad ? "cadangan" : null;
}

async function cekDanMasuk(db: DB, kandidat: UserRow[], pin: string): Promise<SessionUser> {
  const gagal = new AuthError("Nama atau PIN salah.");
  const aktif = kandidat.filter((u) => u.aktif);
  if (!aktif.length) throw gagal;
  const sekarang = new Date();
  for (const u of aktif) {
    if (u.terkunciSampai && u.terkunciSampai > sekarang) continue;
    const hasil = await cocokPin(u, pin);
    if (!hasil) continue;
    const wajib = u.wajibGantiPin || hasil === "cadangan" || !u.pinHash;
    await db.update(users).set({ gagalLogin: 0, terkunciSampai: null, wajibGantiPin: wajib }).where(eq(users.id, u.id));
    return { id: u.id, role: u.role, cabangId: u.cabangId, nama: u.nama, wajibGantiPin: wajib };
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
    throw new AuthError("Terlalu banyak percobaan. Coba lagi 15 menit lagi.");
  }
  throw gagal;
}

/** Login orang tua: nama anak (tanpa beda huruf besar/kecil) + PIN. */
export async function loginOrtu(db: DB, namaAnak: string, pin: string): Promise<SessionUser> {
  const nama = normalNama(namaAnak).toLowerCase();
  if (!nama || !pin) throw new AuthError("Isi nama anak dan PIN.");
  const ortuIds = db.select({ id: murid.ortuId }).from(murid)
    .where(and(eq(murid.aktif, true), sql`lower(${murid.nama}) = ${nama}`));
  const kandidat = await db.select().from(users).where(and(eq(users.role, "ortu"), inArray(users.id, ortuIds)));
  return cekDanMasuk(db, kandidat, pin);
}

/** Login tutor/admin: nama + PIN. */
export async function loginStaf(db: DB, namaRaw: string, pin: string): Promise<SessionUser> {
  const nama = normalNama(namaRaw).toLowerCase();
  if (!nama || !pin) throw new AuthError("Isi nama dan PIN.");
  const kandidat = await db.select().from(users)
    .where(and(inArray(users.role, ["tutor", "admin"]), sql`lower(${users.nama}) = ${nama}`));
  return cekDanMasuk(db, kandidat, pin);
}

/** Pengguna mengganti PIN utamanya sendiri. */
export async function gantiPinSendiri(db: DB, userId: number, pinLama: string, pinBaru: string) {
  if (!validPin(pinBaru)) throw new AuthError("PIN baru harus 6 angka.");
  if (pinBaru === PIN_BAWAAN) throw new AuthError("Jangan pakai PIN bawaan 123456. Pilih PIN lain.");
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u || !(await cocokPin(u, pinLama))) throw new AuthError("PIN lama salah.");
  await db.update(users).set({ pinHash: await hashPin(pinBaru), wajibGantiPin: false, updatedAt: new Date() })
    .where(eq(users.id, userId));
}

/** Nama guru/admin aktif untuk pilihan di halaman login (bukan data anak). */
export async function namaStafLogin(db: DB) {
  const rows = await db.select({ nama: users.nama, role: users.role }).from(users)
    .where(and(inArray(users.role, ["tutor", "admin"]), eq(users.aktif, true)));
  return rows.sort((a, b) => (a.role === b.role ? a.nama.localeCompare(b.nama) : a.role === "admin" ? -1 : 1));
}

/** Id anak (milik orang tua ini) yang namanya dipakai untuk login. */
export async function idAnakDariNama(db: DB, ortuId: number, namaAnak: string) {
  const [m] = await db.select({ id: murid.id }).from(murid)
    .where(and(eq(murid.ortuId, ortuId), eq(murid.aktif, true), sql`lower(${murid.nama}) = ${normalNama(namaAnak).toLowerCase()}`));
  return m?.id ?? null;
}
