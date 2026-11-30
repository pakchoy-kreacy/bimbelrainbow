import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import type { DB } from "@/db";
import { users } from "@/db/schema";

export type Role = "ortu" | "tutor" | "admin";
export type SessionUser = { id: number; role: Role; cabangId: number; nama: string };

export class AuthError extends Error {}

const MAX_GAGAL = 5;
const KUNCI_MENIT = 15;

export function normalisasiHp(hp: string) {
  const d = hp.replace(/\D/g, "");
  if (d.startsWith("62")) return "0" + d.slice(2);
  return d;
}

export function validPin(pin: string) {
  return /^\d{6}$/.test(pin);
}

export function kodeAcak() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function toSession(u: typeof users.$inferSelect): SessionUser {
  return { id: u.id, role: u.role, cabangId: u.cabangId, nama: u.nama };
}

/** Login dengan nomor HP + PIN (6 digit). Dikunci 15 menit setelah 5x gagal. */
export async function authenticate(db: DB, hpRaw: string, pin: string): Promise<SessionUser> {
  const hp = normalisasiHp(hpRaw);
  const [u] = await db.select().from(users).where(eq(users.hp, hp)).limit(1);
  const gagal = new AuthError("Nomor HP atau PIN salah.");
  if (!u || !u.aktif || !u.pinHash) throw gagal;
  if (u.terkunciSampai && u.terkunciSampai > new Date()) {
    throw new AuthError("Terlalu banyak percobaan. Coba lagi beberapa menit lagi.");
  }
  const ok = await bcrypt.compare(pin, u.pinHash);
  if (!ok) {
    const n = u.gagalLogin + 1;
    await db.update(users).set({
      gagalLogin: n >= MAX_GAGAL ? 0 : n,
      terkunciSampai: n >= MAX_GAGAL ? new Date(Date.now() + KUNCI_MENIT * 60_000) : null,
    }).where(eq(users.id, u.id));
    throw gagal;
  }
  await db.update(users).set({ gagalLogin: 0, terkunciSampai: null }).where(eq(users.id, u.id));
  return toSession(u);
}

/** Aktivasi akun: kode sekali pakai dari admin (berlaku 7 hari) + buat PIN. */
export async function activateAccount(db: DB, hpRaw: string, kode: string, pin: string): Promise<SessionUser> {
  if (!validPin(pin)) throw new AuthError("PIN harus 6 angka.");
  const hp = normalisasiHp(hpRaw);
  const [u] = await db.select().from(users).where(eq(users.hp, hp)).limit(1);
  const salah = new AuthError("Kode aktivasi tidak valid atau sudah kedaluwarsa.");
  if (!u || !u.aktif || !u.kodeAktivasi || u.kodeAktivasi !== kode) throw salah;
  if (!u.kodeBerlakuSampai || u.kodeBerlakuSampai < new Date()) throw salah;
  const pinHash = await bcrypt.hash(pin, 10);
  await db.update(users).set({
    pinHash, kodeAktivasi: null, kodeBerlakuSampai: null, gagalLogin: 0, terkunciSampai: null,
  }).where(eq(users.id, u.id));
  return toSession(u);
}

export async function hashPin(pin: string) {
  return bcrypt.hash(pin, 10);
}
