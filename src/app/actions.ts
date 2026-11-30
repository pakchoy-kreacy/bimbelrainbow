"use server";

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { activateAccount, authenticate, AuthError, type SessionUser } from "@/lib/auth-core";
import * as d from "@/lib/data";
import { endSession, homeFor, requireUser, startSession } from "@/lib/session";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => Number(f.get(k));

function balik(path: string, kind: "msg" | "err", text: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}${kind}=${encodeURIComponent(text)}`);
}

/** Jalankan aksi; pesan galat aturan/akses ditampilkan ke pengguna, galat lain dilempar. */
async function jalankan(
  back: string, roles: SessionUser["role"][],
  fn: (u: SessionUser, db: ReturnType<typeof getDb>) => Promise<string | void>,
): Promise<never> {
  const u = await requireUser(...roles);
  let pesan: string;
  try {
    pesan = (await fn(u, getDb())) ?? "Tersimpan.";
  } catch (e) {
    if (e instanceof d.AccessError || e instanceof d.RuleError || e instanceof AuthError) balik(back, "err", e.message);
    throw e;
  }
  balik(back, "msg", pesan);
}

// ---------- Login ----------

export async function loginAction(f: FormData) {
  let user: SessionUser;
  try {
    user = await authenticate(getDb(), str(f, "hp"), str(f, "pin"));
  } catch (e) {
    if (e instanceof AuthError) balik("/login", "err", e.message);
    throw e;
  }
  await startSession(user);
  redirect(homeFor(user.role));
}

export async function aktivasiAction(f: FormData) {
  if (str(f, "pin") !== str(f, "pin2")) balik("/aktivasi", "err", "PIN dan ulangi PIN tidak sama.");
  let user: SessionUser;
  try {
    user = await activateAccount(getDb(), str(f, "hp"), str(f, "kode"), str(f, "pin"));
  } catch (e) {
    if (e instanceof AuthError) balik("/aktivasi", "err", e.message);
    throw e;
  }
  await startSession(user);
  redirect(homeFor(user.role));
}

export async function keluarAction() {
  await endSession();
  redirect("/login");
}

// ---------- Tutor ----------

export async function absensiAction(f: FormData) {
  const kelasId = num(f, "kelasId");
  const tanggal = str(f, "tanggal") || d.hariIni();
  await jalankan(`/tutor/kelas/${kelasId}`, ["tutor", "admin"], async (u, db) => {
    const entri = [...f.entries()]
      .filter(([k]) => k.startsWith("status_"))
      .map(([k, v]) => ({ muridId: Number(k.slice(7)), status: String(v) as "hadir" | "izin" | "sakit" | "alfa" }));
    await d.simpanAbsensi(db, u, kelasId, tanggal, entri);
    return `Absensi ${entri.length} murid tersimpan.`;
  });
}

export async function nilaiAction(f: FormData) {
  const kelasId = num(f, "kelasId");
  await jalankan(`/tutor/kelas/${kelasId}`, ["tutor", "admin"], async (u, db) => {
    await d.simpanNilai(db, u, {
      muridId: num(f, "muridId"), judul: str(f, "judul") || "Tes", tanggal: d.hariIni(), nilai: num(f, "nilai"),
    });
    return "Nilai tersimpan.";
  });
}

export async function modulAction(f: FormData) {
  const kelasId = num(f, "kelasId");
  await jalankan(`/tutor/kelas/${kelasId}`, ["tutor", "admin"], async (u, db) => {
    await d.tandaiModulSelesai(db, u, num(f, "muridId"), num(f, "modulId"));
    return "Modul ditandai selesai.";
  });
}

export async function catatanAction(f: FormData) {
  const kelasId = num(f, "kelasId");
  await jalankan(`/tutor/kelas/${kelasId}`, ["tutor", "admin"], async (u, db) => {
    await d.tambahCatatan(db, u, num(f, "muridId"), str(f, "isi"));
    return "Catatan tersimpan.";
  });
}

export async function putuskanIzinAction(f: FormData) {
  await jalankan("/persetujuan", ["tutor", "admin"], async (u, db) => {
    const setuju = str(f, "keputusan") === "setuju";
    await d.putuskanIzin(db, u, num(f, "id"), setuju);
    return setuju ? "Izin disetujui." : "Izin ditolak.";
  });
}

// ---------- Orang tua ----------

export async function ajukanIzinAction(f: FormData) {
  const anak = num(f, "muridId");
  await jalankan(`/izin?anak=${anak}`, ["ortu"], async (u, db) => {
    await d.ajukanIzin(db, u, {
      muridId: anak, kelasId: num(f, "kelasId"), tanggal: str(f, "tanggal"),
      jenis: str(f, "jenis") === "sakit" ? "sakit" : "izin", alasan: str(f, "alasan"),
    });
    return "Pengajuan terkirim, menunggu persetujuan tutor.";
  });
}

const BUKTI_DIR = path.join(process.cwd(), "storage", "bukti");
const TIPE: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function buktiAction(f: FormData) {
  const anak = num(f, "anak");
  await jalankan(`/spp?anak=${anak}`, ["ortu"], async (u, db) => {
    const file = f.get("bukti");
    if (!(file instanceof File) || file.size === 0) throw new d.RuleError("Pilih foto bukti pembayaran.");
    const ext = TIPE[file.type];
    if (!ext) throw new d.RuleError("Bukti harus berupa foto (JPG, PNG, atau WebP).");
    if (file.size > 5 * 1024 * 1024) throw new d.RuleError("Ukuran foto maksimal 5 MB.");
    const nama = `${randomUUID()}.${ext}`;
    // Cek hak akses dulu sebelum menulis file.
    await d.listTagihan(db, u, anak);
    await mkdir(BUKTI_DIR, { recursive: true });
    await writeFile(path.join(BUKTI_DIR, nama), Buffer.from(await file.arrayBuffer()));
    await d.unggahBukti(db, u, num(f, "tagihanId"), nama);
    return "Bukti terkirim, menunggu verifikasi admin.";
  });
}

// ---------- Pengumuman ----------

export async function pengumumanAction(f: FormData) {
  await jalankan("/pengumuman", ["tutor", "admin"], async (u, db) => {
    const k = num(f, "kelasId");
    await d.buatPengumuman(db, u, { judul: str(f, "judul"), isi: str(f, "isi"), kelasId: k > 0 ? k : null });
    return "Pengumuman terkirim.";
  });
}

export async function bacaAction(f: FormData) {
  await jalankan("/pengumuman", ["ortu", "tutor", "admin"], async (u, db) => {
    await d.tandaiDibaca(db, u, num(f, "id"));
    return "Ditandai sudah dibaca.";
  });
}

// ---------- Admin ----------

export async function buatAkunAction(f: FormData) {
  await jalankan("/admin/akun", ["admin"], async (u, db) => {
    const r = await d.buatAkun(db, u, {
      role: str(f, "role") === "tutor" ? "tutor" : "ortu", nama: str(f, "nama"), hp: str(f, "hp"),
      whatsapp: str(f, "whatsapp") || undefined,
    });
    return `Akun dibuat. Kode aktivasi: ${r.kode} (berlaku 7 hari).`;
  });
}

export async function resetAkunAction(f: FormData) {
  await jalankan("/admin/akun", ["admin"], async (u, db) => {
    const kode = await d.resetAkun(db, u, num(f, "id"));
    return `Kode aktivasi baru: ${kode} (berlaku 7 hari).`;
  });
}

export async function buatMuridAction(f: FormData) {
  await jalankan("/admin/murid", ["admin"], async (u, db) => {
    const k = num(f, "kelasId");
    await d.buatMurid(db, u, {
      nama: str(f, "nama"), tglLahir: str(f, "tglLahir") || null, ortuId: num(f, "ortuId"), kelasId: k > 0 ? k : null,
    });
    return "Murid ditambahkan.";
  });
}

export async function arsipMuridAction(f: FormData) {
  await jalankan("/admin/murid", ["admin"], async (u, db) => {
    await d.arsipkanMurid(db, u, num(f, "id"));
    return "Murid diarsipkan.";
  });
}

export async function imporAction(f: FormData) {
  await jalankan("/admin/murid", ["admin"], async (u, db) => {
    const file = f.get("csv");
    const teks = file instanceof File && file.size ? await file.text() : str(f, "teks");
    const r = await d.imporMurid(db, u, teks);
    const kode = r.akunBaru.map((a) => `${a.nama} (${a.hp}): ${a.kode}`).join("; ");
    return `${r.jumlah} murid diimpor.${kode ? ` Kode aktivasi: ${kode}.` : ""}${r.galat.length ? ` Galat: ${r.galat.join(" ")}` : ""}`;
  });
}

export async function buatTagihanAction(f: FormData) {
  await jalankan("/admin/tagihan", ["admin"], async (u, db) => {
    const n = await d.buatTagihan(db, u, {
      periode: str(f, "periode"), jumlah: num(f, "jumlah"), jatuhTempo: str(f, "jatuhTempo"),
    });
    return `${n} tagihan dibuat.`;
  });
}

export async function lunasManualAction(f: FormData) {
  await jalankan("/admin/tagihan", ["admin"], async (u, db) => {
    await d.tandaiLunasManual(db, u, num(f, "id"));
    return "Ditandai lunas.";
  });
}

export async function verifikasiAction(f: FormData) {
  await jalankan("/admin/verifikasi", ["admin"], async (u, db) => {
    const setuju = str(f, "keputusan") === "setuju";
    await d.verifikasiPembayaran(db, u, num(f, "id"), setuju, str(f, "catatan") || undefined);
    return setuju ? "Pembayaran diverifikasi: lunas." : "Bukti ditolak.";
  });
}
