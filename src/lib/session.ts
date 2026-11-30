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
  const jwt = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(String(u.id)).setIssuedAt().setExpirationTime("7d").sign(secret());
  (await cookies()).set(COOKIE, jwt, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 7 * 86400,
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
    return { id: u.id, role: u.role, cabangId: u.cabangId, nama: u.nama, wajibGantiPin: u.wajibGantiPin };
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
