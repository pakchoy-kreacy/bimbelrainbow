/**
 * Lapisan data + otorisasi terpusat (pengganti RLS).
 * Semua akses data aplikasi WAJIB lewat fungsi di sini; tiap fungsi menerima
 * `user` dari sesi dan membatasi query berdasarkan cabang, peran, dan relasi.
 */
import { and, asc, desc, eq, gte, inArray, lt, lte, sql, type SQL } from "drizzle-orm";
import type { DB } from "@/db";
import {
  absensi, catatanTutor, jadwal, kelas, kelasMurid, kemajuanModul, levels, logAudit,
  modul, murid, pembayaran, pengajuanIzin, pengumuman, pengumumanDibaca, tagihan,
  tesNilai, users,
} from "@/db/schema";
import { kodeAcak, normalisasiHp, type SessionUser } from "./auth-core";

export class AccessError extends Error {}
export class RuleError extends Error {}

export const hariIni = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
const geser = (tgl: string, hari: number) => {
  const d = new Date(tgl + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + hari);
  return d.toISOString().slice(0, 10);
};

async function audit(db: DB, u: SessionUser, aksi: string, entitas: string, entitasId: number | null, detail?: unknown) {
  await db.insert(logAudit).values({ cabangId: u.cabangId, userId: u.id, aksi, entitas, entitasId, detail: detail as never });
}

function butuhPeran(u: SessionUser, ...roles: SessionUser["role"][]) {
  if (!roles.includes(u.role)) throw new AccessError("Tidak punya akses.");
}

// ---------- Cakupan akses ----------

function muridIdsTutor(db: DB, tutorId: number) {
  return db.select({ id: kelasMurid.muridId }).from(kelasMurid)
    .innerJoin(kelas, eq(kelas.id, kelasMurid.kelasId)).where(eq(kelas.tutorId, tutorId));
}

function muridScope(db: DB, u: SessionUser): SQL {
  const cab = eq(murid.cabangId, u.cabangId);
  if (u.role === "admin") return cab;
  if (u.role === "ortu") return and(cab, eq(murid.ortuId, u.id))!;
  return and(cab, inArray(murid.id, muridIdsTutor(db, u.id)))!;
}

export async function listMurid(db: DB, u: SessionUser) {
  return db.select().from(murid).where(and(muridScope(db, u), eq(murid.aktif, true))).orderBy(asc(murid.nama));
}

/** Satu murid, atau lempar AccessError bila di luar cakupan peran pengguna. */
export async function getMurid(db: DB, u: SessionUser, id: number) {
  const [m] = await db.select().from(murid).where(and(muridScope(db, u), eq(murid.id, id))).limit(1);
  if (!m) throw new AccessError("Data murid tidak ditemukan.");
  return m;
}

export async function listKelas(db: DB, u: SessionUser) {
  const cab = eq(kelas.cabangId, u.cabangId);
  if (u.role === "admin") return db.select().from(kelas).where(cab).orderBy(asc(kelas.nama));
  if (u.role === "tutor") return db.select().from(kelas).where(and(cab, eq(kelas.tutorId, u.id))).orderBy(asc(kelas.nama));
  const ids = db.select({ id: kelasMurid.kelasId }).from(kelasMurid)
    .innerJoin(murid, eq(murid.id, kelasMurid.muridId)).where(eq(murid.ortuId, u.id));
  return db.select().from(kelas).where(and(cab, inArray(kelas.id, ids)));
}

async function kelasKelolaan(db: DB, u: SessionUser, kelasId: number) {
  butuhPeran(u, "tutor", "admin");
  const cond = [eq(kelas.id, kelasId), eq(kelas.cabangId, u.cabangId)];
  if (u.role === "tutor") cond.push(eq(kelas.tutorId, u.id));
  const [k] = await db.select().from(kelas).where(and(...cond)).limit(1);
  if (!k) throw new AccessError("Kelas tidak ditemukan.");
  return k;
}

export async function muridDiKelas(db: DB, u: SessionUser, kelasId: number) {
  await kelasKelolaan(db, u, kelasId);
  return db.select({ id: murid.id, nama: murid.nama }).from(kelasMurid)
    .innerJoin(murid, eq(murid.id, kelasMurid.muridId))
    .where(and(eq(kelasMurid.kelasId, kelasId), eq(murid.aktif, true))).orderBy(asc(murid.nama));
}

// ---------- F3 Perkembangan anak ----------

export async function perkembangan(db: DB, u: SessionUser, muridId: number) {
  const m = await getMurid(db, u, muridId);
  const [lv] = m.levelId ? await db.select().from(levels).where(eq(levels.id, m.levelId)) : [];
  const modulLevel = m.levelId
    ? await db.select().from(modul).where(eq(modul.levelId, m.levelId)).orderBy(asc(modul.urutan)) : [];
  const selesai = await db.select({ modulId: kemajuanModul.modulId }).from(kemajuanModul)
    .where(eq(kemajuanModul.muridId, m.id));
  const selesaiSet = new Set(selesai.map((s) => s.modulId));
  const nilai = await db.select().from(tesNilai).where(eq(tesNilai.muridId, m.id)).orderBy(desc(tesNilai.tanggal));
  const bulan = hariIni().slice(0, 7);
  const [th, bl] = bulan.split("-").map(Number);
  const bulanDepan = bl === 12 ? `${th + 1}-01-01` : `${th}-${String(bl + 1).padStart(2, "0")}-01`;
  const abs = await db.select({ status: absensi.status }).from(absensi).where(and(
    eq(absensi.muridId, m.id), gte(absensi.tanggal, bulan + "-01"), lt(absensi.tanggal, bulanDepan)));
  const hadir = abs.filter((a) => a.status === "hadir").length;
  const alfa = abs.filter((a) => a.status === "alfa").length;
  const [catatan] = await db.select({
    isi: catatanTutor.isi, tanggal: catatanTutor.tanggal, tutor: users.nama,
  }).from(catatanTutor).innerJoin(users, eq(users.id, catatanTutor.tutorId))
    .where(eq(catatanTutor.muridId, m.id)).orderBy(desc(catatanTutor.tanggal), desc(catatanTutor.id)).limit(1);

  const nilaiLevel = nilai.filter((n) => n.levelId === m.levelId);
  const rata = nilaiLevel.length ? nilaiLevel.reduce((s, n) => s + n.nilai, 0) / nilaiLevel.length : null;
  const penyebut = hadir + alfa;
  return {
    murid: m,
    level: lv ?? null,
    modul: modulLevel.map((x) => ({ ...x, selesai: selesaiSet.has(x.id) })),
    modulSelesai: modulLevel.filter((x) => selesaiSet.has(x.id)).length,
    modulTotal: modulLevel.length,
    nilai,
    kehadiranBulanIni: penyebut ? Math.round((hadir / penyebut) * 100) : null,
    catatanTerbaru: catatan ?? null,
    syaratNaik: lv ? {
      nilaiMin: lv.nilaiMin, hadirMin: lv.hadirMin, rataNilai: rata === null ? null : Math.round(rata),
    } : null,
  };
}

// ---------- F4 Jadwal ----------

export async function jadwalMurid(db: DB, u: SessionUser, muridId: number) {
  await getMurid(db, u, muridId);
  return db.select({
    hari: jadwal.hari, jamMulai: jadwal.jamMulai, jamSelesai: jadwal.jamSelesai,
    kelas: kelas.nama, tutor: users.nama,
  }).from(kelasMurid)
    .innerJoin(kelas, eq(kelas.id, kelasMurid.kelasId))
    .innerJoin(jadwal, eq(jadwal.kelasId, kelas.id))
    .innerJoin(users, eq(users.id, kelas.tutorId))
    .where(eq(kelasMurid.muridId, muridId)).orderBy(asc(jadwal.hari), asc(jadwal.jamMulai));
}

export async function whatsappTutorUntukMurid(db: DB, u: SessionUser, muridId: number) {
  const m = await getMurid(db, u, muridId);
  const rows = await db.select({ nama: users.nama, wa: users.whatsapp, hp: users.hp }).from(kelasMurid)
    .innerJoin(kelas, eq(kelas.id, kelasMurid.kelasId))
    .innerJoin(users, eq(users.id, kelas.tutorId)).where(eq(kelasMurid.muridId, muridId));
  return rows.map((r) => {
    const nomor = normalisasiHp(r.wa ?? r.hp).replace(/^0/, "62");
    const teks = encodeURIComponent(`Halo ${r.nama}, saya orang tua ${m.nama}. `);
    return { tutor: r.nama, url: `https://wa.me/${nomor}?text=${teks}` };
  });
}

// ---------- F2 Input tutor ----------

export async function simpanAbsensi(
  db: DB, u: SessionUser, kelasId: number, tanggal: string,
  entri: { muridId: number; status: "hadir" | "izin" | "sakit" | "alfa" }[],
) {
  const k = await kelasKelolaan(db, u, kelasId);
  const anggota = new Set((await muridDiKelas(db, u, kelasId)).map((x) => x.id));
  for (const e of entri) {
    if (!anggota.has(e.muridId)) throw new AccessError("Murid bukan anggota kelas ini.");
    await db.insert(absensi).values({
      cabangId: u.cabangId, muridId: e.muridId, kelasId, tanggal, status: e.status, dicatatOleh: u.id,
    }).onConflictDoUpdate({
      target: [absensi.muridId, absensi.kelasId, absensi.tanggal],
      set: { status: e.status, dicatatOleh: u.id, updatedAt: new Date() },
    });
  }
  await audit(db, u, "simpan_absensi", "kelas", k.id, { tanggal, jumlah: entri.length });
}

export async function simpanNilai(
  db: DB, u: SessionUser, p: { muridId: number; judul: string; tanggal: string; nilai: number },
) {
  butuhPeran(u, "tutor", "admin");
  if (!Number.isInteger(p.nilai) || p.nilai < 0 || p.nilai > 100) throw new RuleError("Nilai harus 0-100.");
  const m = await getMurid(db, u, p.muridId);
  const [row] = await db.insert(tesNilai).values({
    cabangId: u.cabangId, muridId: m.id, levelId: m.levelId, judul: p.judul, tanggal: p.tanggal,
    nilai: p.nilai, dicatatOleh: u.id,
  }).returning({ id: tesNilai.id });
  await audit(db, u, "tambah_nilai", "tes_nilai", row.id, p);
}

export async function tandaiModulSelesai(db: DB, u: SessionUser, muridId: number, modulId: number) {
  butuhPeran(u, "tutor", "admin");
  const m = await getMurid(db, u, muridId);
  const [mod] = await db.select().from(modul).where(and(eq(modul.id, modulId), eq(modul.cabangId, u.cabangId)));
  if (!mod || mod.levelId !== m.levelId) throw new RuleError("Modul bukan bagian dari level murid.");
  await db.insert(kemajuanModul).values({
    cabangId: u.cabangId, muridId: m.id, modulId, tglSelesai: hariIni(),
  }).onConflictDoNothing();
  await audit(db, u, "modul_selesai", "murid", m.id, { modulId });
}

export async function tambahCatatan(db: DB, u: SessionUser, muridId: number, isi: string) {
  butuhPeran(u, "tutor", "admin");
  if (!isi.trim()) throw new RuleError("Catatan tidak boleh kosong.");
  const m = await getMurid(db, u, muridId);
  const [row] = await db.insert(catatanTutor).values({
    cabangId: u.cabangId, muridId: m.id, tutorId: u.id, tanggal: hariIni(), isi: isi.trim(),
  }).returning({ id: catatanTutor.id });
  await audit(db, u, "tambah_catatan", "catatan_tutor", row.id);
}

// ---------- F5 Izin / sakit ----------

export async function ajukanIzin(
  db: DB, u: SessionUser,
  p: { muridId: number; kelasId: number; tanggal: string; jenis: "izin" | "sakit"; alasan: string },
) {
  butuhPeran(u, "ortu");
  const m = await getMurid(db, u, p.muridId);
  const [anggota] = await db.select().from(kelasMurid)
    .where(and(eq(kelasMurid.kelasId, p.kelasId), eq(kelasMurid.muridId, m.id)));
  if (!anggota) throw new RuleError("Anak tidak terdaftar di kelas tersebut.");
  if (!p.alasan.trim()) throw new RuleError("Alasan wajib diisi.");
  if (p.tanggal < geser(hariIni(), -3)) throw new RuleError("Pengajuan maksimal 3 hari setelah kelas.");
  const [dup] = await db.select().from(pengajuanIzin).where(and(
    eq(pengajuanIzin.muridId, m.id), eq(pengajuanIzin.kelasId, p.kelasId), eq(pengajuanIzin.tanggal, p.tanggal),
    inArray(pengajuanIzin.status, ["menunggu", "disetujui"])));
  if (dup) throw new RuleError("Pengajuan untuk tanggal ini sudah ada.");
  const [row] = await db.insert(pengajuanIzin).values({
    cabangId: u.cabangId, muridId: m.id, kelasId: p.kelasId, tanggal: p.tanggal, jenis: p.jenis,
    alasan: p.alasan.trim(), diajukanOleh: u.id,
  }).returning({ id: pengajuanIzin.id });
  await audit(db, u, "ajukan_izin", "pengajuan_izin", row.id, p);
  return row.id;
}

export async function listIzin(db: DB, u: SessionUser, status?: "menunggu" | "disetujui" | "ditolak") {
  const cond: SQL[] = [eq(pengajuanIzin.cabangId, u.cabangId), inArray(pengajuanIzin.muridId,
    db.select({ id: murid.id }).from(murid).where(muridScope(db, u)))];
  if (status) cond.push(eq(pengajuanIzin.status, status));
  return db.select({
    id: pengajuanIzin.id, muridId: pengajuanIzin.muridId, murid: murid.nama, kelas: kelas.nama,
    tanggal: pengajuanIzin.tanggal, jenis: pengajuanIzin.jenis, alasan: pengajuanIzin.alasan,
    status: pengajuanIzin.status, createdAt: pengajuanIzin.createdAt,
  }).from(pengajuanIzin)
    .innerJoin(murid, eq(murid.id, pengajuanIzin.muridId))
    .innerJoin(kelas, eq(kelas.id, pengajuanIzin.kelasId))
    .where(and(...cond)).orderBy(desc(pengajuanIzin.createdAt));
}

/** Tutor kelas memutuskan; admin hanya bila tutor belum merespons dalam 24 jam. */
export async function putuskanIzin(db: DB, u: SessionUser, id: number, setuju: boolean) {
  butuhPeran(u, "tutor", "admin");
  const [p] = await db.select().from(pengajuanIzin)
    .where(and(eq(pengajuanIzin.id, id), eq(pengajuanIzin.cabangId, u.cabangId)));
  if (!p) throw new AccessError("Pengajuan tidak ditemukan.");
  if (p.status !== "menunggu") throw new RuleError("Pengajuan sudah diputuskan.");
  if (u.role === "tutor") {
    await kelasKelolaan(db, u, p.kelasId);
  } else if (Date.now() - p.createdAt.getTime() < 24 * 3600_000) {
    throw new RuleError("Admin bisa memutuskan setelah 24 jam tanpa respons tutor.");
  }
  await db.update(pengajuanIzin).set({
    status: setuju ? "disetujui" : "ditolak", diputuskanOleh: u.id, diputuskanAt: new Date(), updatedAt: new Date(),
  }).where(eq(pengajuanIzin.id, id));
  if (setuju) {
    await db.insert(absensi).values({
      cabangId: p.cabangId, muridId: p.muridId, kelasId: p.kelasId, tanggal: p.tanggal,
      status: p.jenis, dicatatOleh: u.id,
    }).onConflictDoUpdate({
      target: [absensi.muridId, absensi.kelasId, absensi.tanggal],
      set: { status: p.jenis, dicatatOleh: u.id, updatedAt: new Date() },
    });
  }
  await audit(db, u, setuju ? "setujui_izin" : "tolak_izin", "pengajuan_izin", id);
}

// ---------- F6 SPP ----------

export async function listTagihan(db: DB, u: SessionUser, muridId?: number) {
  const cond: SQL[] = [eq(tagihan.cabangId, u.cabangId)];
  if (u.role === "tutor") throw new AccessError("Tidak punya akses.");
  if (u.role === "ortu") cond.push(inArray(tagihan.muridId, db.select({ id: murid.id }).from(murid).where(muridScope(db, u))));
  if (muridId) cond.push(eq(tagihan.muridId, muridId));
  return db.select({
    id: tagihan.id, muridId: tagihan.muridId, murid: murid.nama, periode: tagihan.periode,
    jumlah: tagihan.jumlah, jatuhTempo: tagihan.jatuhTempo, status: tagihan.status,
  }).from(tagihan).innerJoin(murid, eq(murid.id, tagihan.muridId))
    .where(and(...cond)).orderBy(desc(tagihan.periode), asc(murid.nama));
}

/** Buat tagihan satu periode untuk semua murid aktif (atau daftar murid tertentu). */
export async function buatTagihan(
  db: DB, u: SessionUser, p: { periode: string; jumlah: number; jatuhTempo: string; muridIds?: number[] },
) {
  butuhPeran(u, "admin");
  if (!/^\d{4}-\d{2}$/.test(p.periode)) throw new RuleError("Periode harus format YYYY-MM.");
  if (!Number.isInteger(p.jumlah) || p.jumlah <= 0) throw new RuleError("Jumlah tagihan tidak valid.");
  const semua = await listMurid(db, u);
  const target = p.muridIds ? semua.filter((m) => p.muridIds!.includes(m.id)) : semua;
  let dibuat = 0;
  for (const m of target) {
    const r = await db.insert(tagihan).values({
      cabangId: u.cabangId, muridId: m.id, periode: p.periode, jumlah: p.jumlah, jatuhTempo: p.jatuhTempo,
    }).onConflictDoNothing().returning({ id: tagihan.id });
    dibuat += r.length;
  }
  await audit(db, u, "buat_tagihan", "tagihan", null, { ...p, dibuat });
  return dibuat;
}

async function tagihanUntuk(db: DB, u: SessionUser, id: number) {
  const [t] = await db.select().from(tagihan).where(and(eq(tagihan.id, id), eq(tagihan.cabangId, u.cabangId)));
  if (!t) throw new AccessError("Tagihan tidak ditemukan.");
  if (u.role === "ortu") await getMurid(db, u, t.muridId);
  return t;
}

/** Ortu mengunggah bukti bayar QRIS -> status "menunggu verifikasi". */
export async function unggahBukti(db: DB, u: SessionUser, tagihanId: number, namaFile: string) {
  butuhPeran(u, "ortu");
  const t = await tagihanUntuk(db, u, tagihanId);
  if (t.status === "lunas") throw new RuleError("Tagihan sudah lunas.");
  const [row] = await db.insert(pembayaran).values({
    cabangId: u.cabangId, tagihanId: t.id, metode: "qris", buktiFile: namaFile,
  }).returning({ id: pembayaran.id });
  await db.update(tagihan).set({ status: "menunggu", updatedAt: new Date() }).where(eq(tagihan.id, t.id));
  await audit(db, u, "unggah_bukti", "pembayaran", row.id);
}

export async function listPembayaranMenunggu(db: DB, u: SessionUser) {
  butuhPeran(u, "admin");
  return db.select({
    id: pembayaran.id, tagihanId: pembayaran.tagihanId, bukti: pembayaran.buktiFile, metode: pembayaran.metode,
    murid: murid.nama, periode: tagihan.periode, jumlah: tagihan.jumlah, createdAt: pembayaran.createdAt,
  }).from(pembayaran).innerJoin(tagihan, eq(tagihan.id, pembayaran.tagihanId))
    .innerJoin(murid, eq(murid.id, tagihan.muridId))
    .where(and(eq(pembayaran.cabangId, u.cabangId), eq(pembayaran.status, "menunggu")))
    .orderBy(asc(pembayaran.createdAt));
}

export async function verifikasiPembayaran(db: DB, u: SessionUser, pembayaranId: number, setuju: boolean, catatan?: string) {
  butuhPeran(u, "admin");
  const [p] = await db.select().from(pembayaran)
    .where(and(eq(pembayaran.id, pembayaranId), eq(pembayaran.cabangId, u.cabangId)));
  if (!p) throw new AccessError("Pembayaran tidak ditemukan.");
  if (p.status !== "menunggu") throw new RuleError("Pembayaran sudah diverifikasi.");
  await db.update(pembayaran).set({
    status: setuju ? "disetujui" : "ditolak", diverifikasiOleh: u.id, diverifikasiAt: new Date(),
    catatan: catatan ?? null, updatedAt: new Date(),
  }).where(eq(pembayaran.id, p.id));
  await db.update(tagihan).set({ status: setuju ? "lunas" : "belum", updatedAt: new Date() })
    .where(eq(tagihan.id, p.tagihanId));
  await audit(db, u, setuju ? "verifikasi_lunas" : "tolak_bukti", "pembayaran", p.id, { catatan });
}

/** Pembayaran tunai/transfer yang dicatat admin langsung sebagai lunas. */
export async function tandaiLunasManual(db: DB, u: SessionUser, tagihanId: number) {
  butuhPeran(u, "admin");
  const t = await tagihanUntuk(db, u, tagihanId);
  if (t.status === "lunas") throw new RuleError("Tagihan sudah lunas.");
  const [row] = await db.insert(pembayaran).values({
    cabangId: u.cabangId, tagihanId: t.id, metode: "tunai", status: "disetujui",
    diverifikasiOleh: u.id, diverifikasiAt: new Date(),
  }).returning({ id: pembayaran.id });
  await db.update(tagihan).set({ status: "lunas", updatedAt: new Date() }).where(eq(tagihan.id, t.id));
  await audit(db, u, "lunas_manual", "pembayaran", row.id);
}

/** Pemeriksaan hak baca file bukti bayar (dipakai route unduh file). */
export async function bolehLihatBukti(db: DB, u: SessionUser, namaFile: string) {
  const [p] = await db.select().from(pembayaran)
    .where(and(eq(pembayaran.buktiFile, namaFile), eq(pembayaran.cabangId, u.cabangId)));
  if (!p) return false;
  if (u.role === "admin") return true;
  if (u.role === "ortu") {
    const t = await tagihanUntuk(db, u, p.tagihanId).catch(() => null);
    return !!t;
  }
  return false;
}

// ---------- F7 Pengumuman ----------

export async function buatPengumuman(
  db: DB, u: SessionUser, p: { judul: string; isi: string; kelasId?: number | null },
) {
  butuhPeran(u, "tutor", "admin");
  if (!p.judul.trim() || !p.isi.trim()) throw new RuleError("Judul dan isi wajib diisi.");
  let kelasId = p.kelasId ?? null;
  if (u.role === "tutor" && !kelasId) throw new AccessError("Tutor hanya boleh mengumumkan ke kelasnya.");
  if (kelasId) await kelasKelolaan(db, u, kelasId);
  const [row] = await db.insert(pengumuman).values({
    cabangId: u.cabangId, judul: p.judul.trim(), isi: p.isi.trim(), kelasId, pembuatId: u.id,
  }).returning({ id: pengumuman.id });
  await audit(db, u, "buat_pengumuman", "pengumuman", row.id);
  return row.id;
}

export async function listPengumuman(db: DB, u: SessionUser) {
  const cond: SQL[] = [eq(pengumuman.cabangId, u.cabangId)];
  if (u.role === "ortu") {
    const kelasOrtu = (await listKelas(db, u)).map((k) => k.id);
    cond.push(kelasOrtu.length
      ? sql`(${pengumuman.kelasId} is null or ${inArray(pengumuman.kelasId, kelasOrtu)})`
      : sql`${pengumuman.kelasId} is null`);
  } else if (u.role === "tutor") {
    const mine = (await listKelas(db, u)).map((k) => k.id);
    cond.push(mine.length
      ? sql`(${pengumuman.kelasId} is null or ${inArray(pengumuman.kelasId, mine)})`
      : sql`${pengumuman.kelasId} is null`);
  }
  return db.select({
    id: pengumuman.id, judul: pengumuman.judul, isi: pengumuman.isi, kelasId: pengumuman.kelasId,
    pembuat: users.nama, createdAt: pengumuman.createdAt,
    dibaca: sql<boolean>`exists (select 1 from ${pengumumanDibaca} where ${pengumumanDibaca.pengumumanId} = ${pengumuman.id} and ${pengumumanDibaca.userId} = ${u.id})`,
  }).from(pengumuman).innerJoin(users, eq(users.id, pengumuman.pembuatId))
    .where(and(...cond)).orderBy(desc(pengumuman.createdAt));
}

export async function tandaiDibaca(db: DB, u: SessionUser, pengumumanId: number) {
  const visible = await listPengumuman(db, u);
  if (!visible.some((x) => x.id === pengumumanId)) throw new AccessError("Pengumuman tidak ditemukan.");
  await db.insert(pengumumanDibaca).values({ pengumumanId, userId: u.id }).onConflictDoNothing();
}

// ---------- Admin: akun ----------

export async function buatAkun(
  db: DB, u: SessionUser, p: { role: "ortu" | "tutor"; nama: string; hp: string; whatsapp?: string },
) {
  butuhPeran(u, "admin");
  const hp = normalisasiHp(p.hp);
  if (hp.length < 9) throw new RuleError("Nomor HP tidak valid.");
  const kode = kodeAcak();
  const [row] = await db.insert(users).values({
    cabangId: u.cabangId, role: p.role, nama: p.nama.trim(), hp, whatsapp: p.whatsapp ?? null,
    kodeAktivasi: kode, kodeBerlakuSampai: new Date(Date.now() + 7 * 24 * 3600_000),
  }).returning({ id: users.id });
  await audit(db, u, "buat_akun", "users", row.id, { role: p.role });
  return { id: row.id, kode };
}

/** Reset PIN: buat kode aktivasi baru (pengguna lalu membuat PIN baru). */
export async function resetAkun(db: DB, u: SessionUser, userId: number) {
  butuhPeran(u, "admin");
  const [t] = await db.select().from(users).where(and(eq(users.id, userId), eq(users.cabangId, u.cabangId)));
  if (!t) throw new AccessError("Akun tidak ditemukan.");
  const kode = kodeAcak();
  await db.update(users).set({
    kodeAktivasi: kode, kodeBerlakuSampai: new Date(Date.now() + 7 * 24 * 3600_000), pinHash: null,
    updatedAt: new Date(),
  }).where(eq(users.id, userId));
  await audit(db, u, "reset_akun", "users", userId);
  return kode;
}

export async function listAkun(db: DB, u: SessionUser) {
  butuhPeran(u, "admin");
  return db.select({
    id: users.id, role: users.role, nama: users.nama, hp: users.hp, aktif: users.aktif,
    sudahAktivasi: sql<boolean>`${users.pinHash} is not null`,
  }).from(users).where(eq(users.cabangId, u.cabangId)).orderBy(asc(users.role), asc(users.nama));
}

// ---------- Dasbor admin ----------

export async function dasbor(db: DB, u: SessionUser) {
  butuhPeran(u, "admin");
  const cab = u.cabangId;
  const [{ n: izin }] = await db.select({ n: sql<number>`count(*)::int` }).from(pengajuanIzin)
    .where(and(eq(pengajuanIzin.cabangId, cab), eq(pengajuanIzin.status, "menunggu")));
  const [{ n: bukti }] = await db.select({ n: sql<number>`count(*)::int` }).from(pembayaran)
    .where(and(eq(pembayaran.cabangId, cab), eq(pembayaran.status, "menunggu")));
  const [{ n: tunggakan }] = await db.select({ n: sql<number>`count(*)::int` }).from(tagihan)
    .where(and(eq(tagihan.cabangId, cab), eq(tagihan.status, "belum"), lte(tagihan.jatuhTempo, hariIni())));
  const [{ n: murids }] = await db.select({ n: sql<number>`count(*)::int` }).from(murid)
    .where(and(eq(murid.cabangId, cab), eq(murid.aktif, true)));
  return { izinMenunggu: izin, buktiMenunggu: bukti, tunggakan, jumlahMurid: murids };
}

// ---------- Admin: murid & impor ----------

export async function daftarLevel(db: DB, u: SessionUser) {
  return db.select().from(levels).where(eq(levels.cabangId, u.cabangId)).orderBy(asc(levels.urutan));
}

export async function buatMurid(
  db: DB, u: SessionUser,
  p: { nama: string; tglLahir?: string | null; ortuId: number; kelasId?: number | null; levelId?: number | null },
) {
  butuhPeran(u, "admin");
  if (!p.nama.trim()) throw new RuleError("Nama murid wajib diisi.");
  const [ortu] = await db.select().from(users).where(and(
    eq(users.id, p.ortuId), eq(users.cabangId, u.cabangId), eq(users.role, "ortu")));
  if (!ortu) throw new AccessError("Orang tua tidak ditemukan.");
  let levelId = p.levelId ?? null;
  if (p.kelasId) {
    const [k] = await db.select().from(kelas).where(and(eq(kelas.id, p.kelasId), eq(kelas.cabangId, u.cabangId)));
    if (!k) throw new AccessError("Kelas tidak ditemukan.");
    levelId ??= k.levelId;
  }
  const [row] = await db.insert(murid).values({
    cabangId: u.cabangId, nama: p.nama.trim(), tglLahir: p.tglLahir || null, ortuId: ortu.id, levelId,
  }).returning({ id: murid.id });
  if (p.kelasId) await db.insert(kelasMurid).values({ kelasId: p.kelasId, muridId: row.id });
  await audit(db, u, "buat_murid", "murid", row.id);
  return row.id;
}

export async function arsipkanMurid(db: DB, u: SessionUser, id: number) {
  butuhPeran(u, "admin");
  const m = await getMurid(db, u, id);
  await db.update(murid).set({ aktif: false, updatedAt: new Date() }).where(eq(murid.id, m.id));
  await audit(db, u, "arsip_murid", "murid", m.id);
}

/** Impor CSV: nama,ortu_nama,ortu_hp,kelas  (baris pertama = header). Membuat akun ortu bila belum ada. */
export async function imporMurid(db: DB, u: SessionUser, csv: string) {
  butuhPeran(u, "admin");
  const baris = csv.split(/\r?\n/).map((b) => b.trim()).filter(Boolean);
  const galat: string[] = [];
  const akunBaru: { nama: string; hp: string; kode: string }[] = [];
  let jumlah = 0;
  const semuaKelas = await db.select().from(kelas).where(eq(kelas.cabangId, u.cabangId));
  for (const [i, b] of baris.slice(1).entries()) {
    const [nama, ortuNama, ortuHpRaw, namaKelas] = b.split(",").map((x) => x.trim());
    const no = i + 2;
    if (!nama || !ortuNama || !ortuHpRaw) { galat.push(`Baris ${no}: nama, ortu_nama, dan ortu_hp wajib.`); continue; }
    const hp = normalisasiHp(ortuHpRaw);
    const k = namaKelas ? semuaKelas.find((x) => x.nama.toLowerCase().startsWith(namaKelas.toLowerCase())) : undefined;
    if (namaKelas && !k) { galat.push(`Baris ${no}: kelas "${namaKelas}" tidak ditemukan.`); continue; }
    let [ortu] = await db.select().from(users).where(eq(users.hp, hp));
    if (ortu && (ortu.cabangId !== u.cabangId || ortu.role !== "ortu")) {
      galat.push(`Baris ${no}: nomor ${hp} sudah dipakai akun lain.`); continue;
    }
    if (!ortu) {
      const a = await buatAkun(db, u, { role: "ortu", nama: ortuNama, hp });
      akunBaru.push({ nama: ortuNama, hp, kode: a.kode });
      [ortu] = await db.select().from(users).where(eq(users.id, a.id));
    }
    await buatMurid(db, u, { nama, ortuId: ortu.id, kelasId: k?.id ?? null });
    jumlah++;
  }
  await audit(db, u, "impor_murid", "murid", null, { jumlah, galat: galat.length });
  return { jumlah, akunBaru, galat };
}

export async function daftarOrtu(db: DB, u: SessionUser) {
  butuhPeran(u, "admin");
  return db.select({ id: users.id, nama: users.nama, hp: users.hp }).from(users)
    .where(and(eq(users.cabangId, u.cabangId), eq(users.role, "ortu"))).orderBy(asc(users.nama));
}

export async function infoCabang(db: DB, u: SessionUser) {
  const { cabang } = await import("@/db/schema");
  const [c] = await db.select().from(cabang).where(eq(cabang.id, u.cabangId));
  return c;
}
