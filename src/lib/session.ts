import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import type { Role, SessionUser } from "./auth-core";

const COOKIE = "rk_session";

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s && process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET wajib diisi di produksi.");
  return new TextEncoder().encode(s ?? "dev-secret-ganti-di-produksi-0123456789abcdef");
}

export const homeFor = (r: Role) => (r === "ortu" ? "/beranda" : r === "tutor" ? "/tutor" : "/admin");

export async function startSession(u: SessionUser) {
  // Masuk cukup sekali: sesi berlaku 1 tahun sampai Keluar atau PIN direset. Mode cek pemilik hanya 1 hari.
  const umur = u.intip || u.pemilik ? 86400 : 365 * 86400;
  const jwt = await new SignJWT({ sv: u.sesiVersi ?? 0, ...(u.intip ? { intip: true } : {}), ...(u.pemilik ? { pemilik: true } : {}) })
    .setProtectedHeader({ alg: "HS256" }).setSubject(String(u.id)).setIssuedAt().setExpirationTime(`${umur}s`).sign(secret());
  (await cookies()).set(COOKIE, jwt, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: umur,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

/** Pengguna aktif dari cookie; data peran/cabang selalu dibaca ulang dari database. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    const id = Number(payload.sub);
    const [u] = await getDb().select().from(users).where(eq(users.id, id)).limit(1);
    if (!u || !u.aktif) return null;
    if ((payload.sv ?? 0) !== u.sesiVersi) return null; // PIN sudah direset/diganti: sesi lama tidak berlaku
    const intip = payload.intip === true;
    const pemilik = payload.pemilik === true;
    // Orang tua masuk tanpa PIN. Mode cek dan PIN pemilik tidak memaksa ganti PIN milik pemilik akun.
    return { id: u.id, role: u.role, cabangId: u.cabangId, nama: u.nama, wajibGantiPin: intip || pemilik || u.role === "ortu" ? false : u.wajibGantiPin, intip, pemilik, sesiVersi: u.sesiVersi };
  } catch {
    return null;
  }
});

export async function requireUser(...roles: Role[]): Promise<SessionUser> {
  const u = await getUser();
  if (!u) redirect("/login");
  if (roles.length && !roles.includes(u.role)) redirect(homeFor(u.role));
  return u;
}

const COOKIE_ANAK = "rk_anak";

/** Ingat anak yang namanya dipakai saat login, agar langsung terpilih di beranda. */
export async function ingatAnak(muridId: number) {
  (await cookies()).set(COOKIE_ANAK, String(muridId), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 30 * 86400,
  });
}

/** Anak aktif: dari ?anak=, lalu dari anak yang dipakai login, lalu anak pertama. */
export async function pilihAnak<T extends { id: number }>(anak: T[], dariUrl?: string): Promise<T | undefined> {
  const id = Number(dariUrl) || Number((await cookies()).get(COOKIE_ANAK)?.value);
  return anak.find((a) => a.id === id) ?? anak[0];
}
