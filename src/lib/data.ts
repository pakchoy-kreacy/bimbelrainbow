/**
 * Lapisan data + otorisasi terpusat (pengganti RLS).
 * Semua akses data aplikasi WAJIB lewat fungsi di sini; tiap fungsi menerima
 * `user` dari sesi dan membatasi query berdasarkan cabang, peran, dan relasi.
 */
import { and, asc, desc, eq, gte, inArray, lt, lte, sql, type SQL } from "drizzle-orm";
import type { DB } from "@/db";
import {
  absensi, catatanTutor, jadwal, jadwalKhusus, kelas, kelasMurid, kemajuanModul, levels, logAudit,
  modul, murid, pembayaran, pengajuanIzin, pengumuman, pengumumanDibaca, tagihan,
  tesNilai, users, kegiatan, galeriFoto, muridLevel, biodataMurid, kas,
} from "@/db/schema";
import { hashPin, normalisasiHp, normalNama, validPin, type SessionUser } from "./auth-core";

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
  if (!k) throw new AccessError("Sesi tidak ditemukan.");
  return k;
}

export async function muridDiKelas(db: DB, u: SessionUser, kelasId: number) {
  await kelasKelolaan(db, u, kelasId);
  return db.select({ id: murid.id, nama: murid.nama }).from(kelasMurid)
    .innerJoin(murid, eq(murid.id, kelasMurid.muridId))
    .where(and(eq(kelasMurid.kelasId, kelasId), eq(murid.aktif, true))).orderBy(asc(murid.nama));
}

/** Jumlah murid aktif tiap sesi yang dipegang pengguna: kelasId -> jumlah. */
export async function jumlahMuridKelas(db: DB, u: SessionUser) {
  butuhPeran(u, "tutor", "admin");
  const cond = [eq(kelas.cabangId, u.cabangId), eq(murid.aktif, true)];
  if (u.role === "tutor") cond.push(eq(kelas.tutorId, u.id));
  const r = await db.select({ id: kelas.id, n: sql<number>`count(*)::int` }).from(kelasMurid)
    .innerJoin(kelas, eq(kelas.id, kelasMurid.kelasId)).innerJoin(murid, eq(murid.id, kelasMurid.muridId))
    .where(and(...cond)).groupBy(kelas.id);
  return new Map(r.map((x) => [x.id, x.n]));
}

// ---------- F3 Perkembangan anak ----------

export type ProgresMapel = {
  mapel: string;
  level: typeof levels.$inferSelect;
  levelBerikut: typeof levels.$inferSelect | null;
  modul: (typeof modul.$inferSelect & { selesai: boolean })[];
  modulSelesai: number; modulTotal: number;
  rataNilai: number | null; jumlahTes: number;
  layakNaik: boolean;
};

/** Level aktif anak per mata pelajaran. */
export async function levelAnak(db: DB, muridIds: number[]) {
  if (!muridIds.length) return [];
  return db.select({ muridId: muridLevel.muridId, mapel: muridLevel.mapel, levelId: muridLevel.levelId })
    .from(muridLevel).where(inArray(muridLevel.muridId, muridIds));
}

/** Pasang/ganti level anak; mapel diambil dari level itu. */
async function aturLevelAnak(db: DB, cabangId: number, muridId: number, levelId: number) {
  const [lv] = await db.select().from(levels).where(and(eq(levels.id, levelId), eq(levels.cabangId, cabangId)));
  if (!lv) throw new AccessError("Level tidak ditemukan.");
  await db.insert(muridLevel).values({ muridId, mapel: lv.mapel, levelId })
    .onConflictDoUpdate({ target: [muridLevel.muridId, muridLevel.mapel], set: { levelId, updatedAt: new Date() } });
  await db.update(murid).set({ levelId, updatedAt: new Date() }).where(eq(murid.id, muridId));
  return lv;
}

const urutMapel = (m: string) => { const i = ["Baca", "Tulis", "Hitung"].indexOf(m); return i < 0 ? 9 : i; };

/** Progres banyak anak sekaligus: jumlah query tetap, berapa pun jumlah anaknya. */
export async function progresMurid(db: DB, u: SessionUser, muridIds: number[]) {
  if (!muridIds.length) return [];
  const bulan = hariIni().slice(0, 7);
  const [anak, lvAnak, semuaLevel, semuaModul, selesai, nilai, abs] = await Promise.all([
    db.select().from(murid).where(and(muridScope(db, u), inArray(murid.id, muridIds))).orderBy(asc(murid.nama)),
    levelAnak(db, muridIds),
    daftarLevel(db, u),
    db.select().from(modul).where(and(eq(modul.cabangId, u.cabangId), inArray(modul.levelId,
      db.select({ id: muridLevel.levelId }).from(muridLevel).where(inArray(muridLevel.muridId, muridIds))))).orderBy(asc(modul.urutan)),
    db.select({ muridId: kemajuanModul.muridId, modulId: kemajuanModul.modulId }).from(kemajuanModul).where(inArray(kemajuanModul.muridId, muridIds)),
    db.select({ id: tesNilai.id, muridId: tesNilai.muridId, judul: tesNilai.judul, tanggal: tesNilai.tanggal, nilai: tesNilai.nilai, levelId: tesNilai.levelId })
      .from(tesNilai).where(inArray(tesNilai.muridId, muridIds)).orderBy(desc(tesNilai.tanggal), desc(tesNilai.id)),
    db.select({ muridId: absensi.muridId, status: absensi.status }).from(absensi).where(and(
      inArray(absensi.muridId, muridIds), gte(absensi.tanggal, bulan + "-01"), lt(absensi.tanggal, awalBulanBerikut(bulan)))),
  ]);
  const namaLevel = new Map(semuaLevel.map((l) => [l.id, l.nama]));

  return anak.map((m) => {
    const selesaiSet = new Set(selesai.filter((x) => x.muridId === m.id).map((x) => x.modulId));
    const nilaiAnak = nilai.filter((n) => n.muridId === m.id);
    const absAnak = abs.filter((a) => a.muridId === m.id);
    const hadir = absAnak.filter((a) => a.status === "hadir").length;
    const alfa = absAnak.filter((a) => a.status === "alfa").length;
    const kehadiranBulanIni = hadir + alfa ? Math.round((hadir / (hadir + alfa)) * 100) : null;
    const mapel: ProgresMapel[] = lvAnak.filter((x) => x.muridId === m.id).map((x) => {
      const level = semuaLevel.find((l) => l.id === x.levelId)!;
      const urut = semuaLevel.filter((l) => l.mapel === level.mapel);
      const mods = semuaModul.filter((md) => md.levelId === level.id).map((md) => ({ ...md, selesai: selesaiSet.has(md.id) }));
      const nl = nilaiAnak.filter((n) => n.levelId === level.id);
      const rata = nl.length ? Math.round(nl.reduce((a, n) => a + n.nilai, 0) / nl.length) : null;
      const selesaiN = mods.filter((md) => md.selesai).length;
      return {
        mapel: level.mapel, level, levelBerikut: urut[urut.findIndex((l) => l.id === level.id) + 1] ?? null,
        modul: mods, modulSelesai: selesaiN, modulTotal: mods.length, rataNilai: rata, jumlahTes: nl.length,
        layakNaik: mods.length > 0 && selesaiN === mods.length && (rata ?? 0) >= level.nilaiMin && (kehadiranBulanIni ?? 0) >= level.hadirMin,
      };
    }).sort((a, b) => urutMapel(a.mapel) - urutMapel(b.mapel));
    return {
      murid: m, mapel, kehadiranBulanIni,
      nilai: nilaiAnak.map((n) => ({ ...n, level: n.levelId ? namaLevel.get(n.levelId) ?? null : null })),
    };
  });
}

/** Progres satu anak beserta catatan guru. */
export async function perkembangan(db: DB, u: SessionUser, muridId: number) {
  const [[p], catatan] = await Promise.all([
    progresMurid(db, u, [muridId]),
    db.select({ id: catatanTutor.id, tutorId: catatanTutor.tutorId, isi: catatanTutor.isi, tanggal: catatanTutor.tanggal, tutor: users.nama }).from(catatanTutor)
      .innerJoin(users, eq(users.id, catatanTutor.tutorId)).where(eq(catatanTutor.muridId, muridId))
      .orderBy(desc(catatanTutor.tanggal), desc(catatanTutor.id)).limit(20),
  ]);
  if (!p) throw new AccessError("Data murid tidak ditemukan.");
  return { ...p, catatan, catatanTerbaru: catatan[0] ?? null };
}

// ---------- F4 Jadwal ----------

/** Jadwal les seorang anak: jadwal khususnya bila ada, selain itu jadwal sesinya. */
export async function jadwalMurid(db: DB, u: SessionUser, muridId: number) {
  await getMurid(db, u, muridId);
  const [khusus, sesi, ikut] = await Promise.all([
    db.select({ hari: jadwalKhusus.hari, jamMulai: jadwalKhusus.jamMulai, jamSelesai: jadwalKhusus.jamSelesai }).from(jadwalKhusus)
      .where(eq(jadwalKhusus.muridId, muridId)).orderBy(asc(jadwalKhusus.hari), asc(jadwalKhusus.jamMulai)),
    db.select({
      hari: jadwal.hari, jamMulai: jadwal.jamMulai, jamSelesai: jadwal.jamSelesai,
      kelas: kelas.nama, tutor: users.nama,
    }).from(kelasMurid)
      .innerJoin(kelas, eq(kelas.id, kelasMurid.kelasId))
      .innerJoin(jadwal, eq(jadwal.kelasId, kelas.id))
      .innerJoin(users, eq(users.id, kelas.tutorId))
      .where(eq(kelasMurid.muridId, muridId)).orderBy(asc(jadwal.hari), asc(jadwal.jamMulai)),
    db.select({ kelas: kelas.nama, tutor: users.nama }).from(kelasMurid)
      .innerJoin(kelas, eq(kelas.id, kelasMurid.kelasId)).innerJoin(users, eq(users.id, kelas.tutorId))
      .where(eq(kelasMurid.muridId, muridId)).orderBy(asc(kelas.nama)),
  ]);
  if (!khusus.length) return { khusus: false, jadwal: sesi };
  const gabung = (x: string[]) => [...new Set(x)].join(", ");
  const ket = { kelas: gabung(ikut.map((x) => x.kelas)), tutor: gabung(ikut.map((x) => x.tutor)) };
  return { khusus: true, jadwal: khusus.map((j) => ({ ...j, ...ket })) };
}

/** Ganti seluruh jadwal khusus seorang anak. Daftar kosong = ikut jadwal sesi lagi. */
export async function aturJadwalMurid(db: DB, u: SessionUser, muridId: number, daftar: { hari: number; jamMulai: string; jamSelesai: string }[]) {
  butuhPeran(u, "admin");
  const m = await getMurid(db, u, muridId);
  daftar.forEach(cekJadwal);
  const lama = await db.select({ id: jadwalKhusus.id }).from(jadwalKhusus).where(eq(jadwalKhusus.muridId, m.id));
  // Yang baru disimpan dulu, baru yang lama dihapus: bila koneksi putus, jadwal anak tidak hilang.
  if (daftar.length) await db.insert(jadwalKhusus).values(daftar.map((j) => ({ muridId: m.id, hari: j.hari, jamMulai: j.jamMulai, jamSelesai: j.jamSelesai })));
  if (lama.length) await db.delete(jadwalKhusus).where(inArray(jadwalKhusus.id, lama.map((x) => x.id)));
  await audit(db, u, "atur_jadwal_murid", "murid", m.id, { daftar });
  return m.nama;
}

/** Semua sesi seorang anak, termasuk yang jadwalnya belum diisi admin. */
export async function sesiMurid(db: DB, u: SessionUser, muridId: number) {
  await getMurid(db, u, muridId);
  return db.select({
    id: kelas.id, nama: kelas.nama, tutor: users.nama,
    adaJadwal: sql<boolean>`exists (select 1 from ${jadwal} where ${jadwal.kelasId} = ${kelas.id})`,
  }).from(kelasMurid).innerJoin(kelas, eq(kelas.id, kelasMurid.kelasId)).innerJoin(users, eq(users.id, kelas.tutorId))
    .where(eq(kelasMurid.muridId, muridId)).orderBy(asc(kelas.nama));
}

export async function whatsappTutorUntukMurid(db: DB, u: SessionUser, muridId: number) {
  const m = await getMurid(db, u, muridId);
  const rows = await db.select({ nama: users.nama, wa: users.whatsapp, hp: users.hp }).from(kelasMurid)
    .innerJoin(kelas, eq(kelas.id, kelasMurid.kelasId))
    .innerJoin(users, eq(users.id, kelas.tutorId)).where(eq(kelasMurid.muridId, muridId));
  return rows.map((r) => {
    const raw = r.wa ?? r.hp;
    const teks = encodeURIComponent(`Halo ${r.nama}, saya orang tua ${m.nama}. `);
    const url = raw ? `https://wa.me/${normalisasiHp(raw).replace(/^0/, "62")}?text=${teks}` : null;
    return { tutor: r.nama, url };
  });
}

// ---------- F2 Input tutor ----------

export async function simpanAbsensi(
  db: DB, u: SessionUser, kelasId: number, tanggal: string,
  entri: { muridId: number; status: "hadir" | "izin" | "sakit" | "alfa" }[],
) {
  const anggota = new Set((await muridDiKelas(db, u, kelasId)).map((x) => x.id));
  if (entri.some((e) => !anggota.has(e.muridId))) throw new AccessError("Murid bukan anggota sesi ini.");
  // Satu perintah untuk semua murid: tersimpan semua atau tidak sama sekali.
  if (entri.length) {
    await db.insert(absensi).values(entri.map((e) => ({
      cabangId: u.cabangId, muridId: e.muridId, kelasId, tanggal, status: e.status, dicatatOleh: u.id,
    }))).onConflictDoUpdate({
      target: [absensi.muridId, absensi.kelasId, absensi.tanggal],
      set: { status: sql`excluded.status`, dicatatOleh: u.id, updatedAt: new Date() },
    });
  }
  await audit(db, u, "simpan_absensi", "kelas", kelasId, { tanggal, jumlah: entri.length });
}

export async function simpanNilai(
  db: DB, u: SessionUser, p: { muridId: number; judul: string; tanggal: string; nilai: number; levelId?: number | null },
) {
  butuhPeran(u, "tutor", "admin");
  if (!Number.isInteger(p.nilai) || p.nilai < 0 || p.nilai > 100) throw new RuleError("Nilai harus 0-100.");
  const m = await getMurid(db, u, p.muridId);
  const lv = await levelAnak(db, [m.id]);
  let levelId = p.levelId ?? null;
  if (levelId && !lv.some((x) => x.levelId === levelId)) throw new RuleError("Level itu bukan level anak saat ini.");
  if (!levelId && lv.length === 1) levelId = lv[0].levelId;
  const [row] = await db.insert(tesNilai).values({
    cabangId: u.cabangId, muridId: m.id, levelId, judul: p.judul, tanggal: p.tanggal, nilai: p.nilai, dicatatOleh: u.id,
  }).returning({ id: tesNilai.id });
  await audit(db, u, "tambah_nilai", "tes_nilai", row.id, p);
}

export async function tandaiModulSelesai(db: DB, u: SessionUser, muridId: number, modulId: number) {
  butuhPeran(u, "tutor", "admin");
  const m = await getMurid(db, u, muridId);
  const [mod] = await db.select().from(modul).where(and(eq(modul.id, modulId), eq(modul.cabangId, u.cabangId)));
  const lv = await levelAnak(db, [m.id]);
  if (!mod || !lv.some((x) => x.levelId === mod.levelId)) throw new RuleError("Modul bukan bagian dari level murid saat ini.");
  await db.insert(kemajuanModul).values({
    cabangId: u.cabangId, muridId: m.id, modulId, tglSelesai: hariIni(),
  }).onConflictDoNothing();
  await audit(db, u, "modul_selesai", "murid", m.id, { modulId });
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
  if (!anggota) throw new RuleError("Anak tidak terdaftar di sesi tersebut.");
  if (!p.alasan.trim()) throw new RuleError("Alasan wajib diisi.");
  if (p.tanggal < geser(hariIni(), -3)) throw new RuleError("Pengajuan maksimal 3 hari setelah tanggal les.");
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
    id: pengajuanIzin.id, tutorId: kelas.tutorId, muridId: pengajuanIzin.muridId, murid: murid.nama, kelas: kelas.nama,
    tanggal: pengajuanIzin.tanggal, jenis: pengajuanIzin.jenis, alasan: pengajuanIzin.alasan,
    status: pengajuanIzin.status, createdAt: pengajuanIzin.createdAt,
  }).from(pengajuanIzin)
    .innerJoin(murid, eq(murid.id, pengajuanIzin.muridId))
    .innerJoin(kelas, eq(kelas.id, pengajuanIzin.kelasId))
    .where(and(...cond)).orderBy(desc(pengajuanIzin.createdAt));
}

/** Admin boleh memutuskan bila sesinya ia pegang sendiri, atau gurunya belum merespons 24 jam. */
export const adminBolehPutuskan = (u: SessionUser, tutorId: number, dibuat: Date) =>
  tutorId === u.id || Date.now() - dibuat.getTime() >= 24 * 3600_000;

/** Tutor kelas memutuskan; admin hanya bila tutor belum merespons dalam 24 jam. */
export async function putuskanIzin(db: DB, u: SessionUser, id: number, setuju: boolean) {
  butuhPeran(u, "tutor", "admin");
  const [p] = await db.select().from(pengajuanIzin)
    .where(and(eq(pengajuanIzin.id, id), eq(pengajuanIzin.cabangId, u.cabangId)));
  if (!p) throw new AccessError("Pengajuan tidak ditemukan.");
  if (p.status !== "menunggu") throw new RuleError("Pengajuan sudah diputuskan.");
  if (u.role === "tutor") {
    await kelasKelolaan(db, u, p.kelasId);
  } else {
    const k = await kelasKelolaan(db, u, p.kelasId);
    if (!adminBolehPutuskan(u, k.tutorId, p.createdAt)) throw new RuleError("Admin bisa memutuskan setelah 24 jam tanpa respons guru.");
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
  return { muridId: p.muridId, jenis: p.jenis, tanggal: p.tanggal };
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
  const dibuat = target.length ? (await db.insert(tagihan).values(target.map((m) => ({
    cabangId: u.cabangId, muridId: m.id, periode: p.periode, jumlah: m.sppBulanan ?? p.jumlah, jatuhTempo: p.jatuhTempo,
  }))).onConflictDoNothing().returning({ id: tagihan.id })).length : 0;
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
  const [t] = await db.select({ muridId: tagihan.muridId, periode: tagihan.periode }).from(tagihan).where(eq(tagihan.id, p.tagihanId));
  return t;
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
    pembuat: users.nama, pembuatId: pengumuman.pembuatId, createdAt: pengumuman.createdAt,
    dibaca: sql<boolean>`exists (select 1 from ${pengumumanDibaca} where ${pengumumanDibaca.pengumumanId} = ${pengumuman.id} and ${pengumumanDibaca.userId} = ${u.id})`,
  }).from(pengumuman).innerJoin(users, eq(users.id, pengumuman.pembuatId))
    .where(and(...cond)).orderBy(desc(pengumuman.createdAt));
}

export async function tandaiDibaca(db: DB, u: SessionUser, pengumumanId: number) {
  const visible = await listPengumuman(db, u);
  if (!visible.some((x) => x.id === pengumumanId)) throw new AccessError("Pengumuman tidak ditemukan.");
  await db.insert(pengumumanDibaca).values({ pengumumanId, userId: u.id }).onConflictDoNothing();
}

// ---------- Admin: akun & PIN ----------

async function namaStafDipakai(db: DB, cabangId: number, nama: string) {
  const [x] = await db.select({ id: users.id }).from(users).where(and(
    eq(users.cabangId, cabangId), inArray(users.role, ["tutor", "admin"]),
    sql`lower(${users.nama}) = ${nama.toLowerCase()}`));
  return !!x;
}

/** Buat akun. PIN awal = 123456; pengguna wajib ganti PIN saat pertama masuk. */
export async function buatAkun(
  db: DB, u: SessionUser, p: { role: "ortu" | "tutor" | "admin"; nama: string; hp?: string | null; whatsapp?: string | null },
) {
  butuhPeran(u, "admin");
  const nama = normalNama(p.nama);
  if (!nama) throw new RuleError("Nama wajib diisi.");
  const hp = p.hp ? normalisasiHp(p.hp) : null;
  if (hp && hp.length < 9) throw new RuleError("Nomor HP tidak valid.");
  if (hp) {
    const [ada] = await db.select({ id: users.id }).from(users).where(eq(users.hp, hp));
    if (ada) throw new RuleError(`Nomor HP ${hp} sudah dipakai akun lain.`);
  }
  if (p.role !== "ortu" && (await namaStafDipakai(db, u.cabangId, nama))) {
    throw new RuleError(`Nama "${nama}" sudah dipakai guru/admin lain. Tambahkan inisial agar berbeda.`);
  }
  const [row] = await db.insert(users).values({
    cabangId: u.cabangId, role: p.role, nama, hp, whatsapp: p.whatsapp ? normalisasiHp(p.whatsapp) : null,
  }).returning({ id: users.id });
  await audit(db, u, "buat_akun", "users", row.id, { role: p.role });
  return { id: row.id };
}

/** Admin mengatur PIN seseorang. "bawaan" = kembalikan ke PIN awal 123456 (wajib ganti saat masuk). */
export async function aturPin(db: DB, u: SessionUser, userId: number, p: { pin: string | "bawaan" }) {
  butuhPeran(u, "admin");
  const [t] = await db.select().from(users).where(and(eq(users.id, userId), eq(users.cabangId, u.cabangId)));
  if (!t) throw new AccessError("Akun tidak ditemukan.");
  const set: Partial<typeof users.$inferInsert> = {
    updatedAt: new Date(), gagalLogin: 0, terkunciSampai: null, wajibGantiPin: true,
    sesiVersi: sql`${users.sesiVersi} + 1` as unknown as number, // semua HP yang sedang masuk ke akun ini otomatis keluar
  };
  if (p.pin === "bawaan") set.pinHash = null;
  else {
    if (!validPin(p.pin)) throw new RuleError("PIN harus 6 angka.");
    set.pinHash = await hashPin(p.pin);
  }
  await db.update(users).set(set).where(eq(users.id, userId));
  await audit(db, u, "atur_pin", "users", userId, { reset: p.pin === "bawaan" });
}

export async function listAkun(db: DB, u: SessionUser) {
  butuhPeran(u, "admin");
  return db.select({
    id: users.id, role: users.role, nama: users.nama, hp: sql<string | null>`coalesce(${users.hp}, ${users.whatsapp})`, aktif: users.aktif,
    pinBawaan: sql<boolean>`${users.pinHash} is null`,
    anak: sql<string | null>`(select string_agg(m.nama, ', ' order by m.nama) from murid m where m.ortu_id = "users"."id" and m.aktif)`,
  }).from(users).where(eq(users.cabangId, u.cabangId)).orderBy(asc(users.role), asc(users.nama));
}

// ---------- Dasbor admin ----------

export async function dasbor(db: DB, u: SessionUser) {
  butuhPeran(u, "admin");
  const cab = u.cabangId;
  const jml = async (q: Promise<{ n: number }[]>) => (await q)[0].n;
  const n = sql<number>`count(*)::int`;
  const hitung = (t: typeof users | typeof levels | typeof kelas | typeof tagihan | typeof modul, extra?: SQL) =>
    jml(db.select({ n }).from(t).where(and(eq(t.cabangId, cab), extra)));
  // Semua hitungan dijalankan bersamaan: satu putaran ke database, bukan sepuluh.
  const [izin, bukti, tunggakan, murids, guru, level, mdl, kls, jd, tgh] = await Promise.all([
    jml(db.select({ n }).from(pengajuanIzin).where(and(eq(pengajuanIzin.cabangId, cab), eq(pengajuanIzin.status, "menunggu")))),
    jml(db.select({ n }).from(pembayaran).where(and(eq(pembayaran.cabangId, cab), eq(pembayaran.status, "menunggu")))),
    jml(db.select({ n }).from(tagihan).where(and(eq(tagihan.cabangId, cab), eq(tagihan.status, "belum"), lte(tagihan.jatuhTempo, hariIni())))),
    jml(db.select({ n }).from(murid).where(and(eq(murid.cabangId, cab), eq(murid.aktif, true)))),
    hitung(users, eq(users.role, "tutor")), hitung(levels), hitung(modul), hitung(kelas),
    db.select({ id: jadwal.id }).from(jadwal).where(eq(jadwal.cabangId, cab)).limit(1),
    hitung(tagihan),
  ]);
  const persiapan = { guru, level, modul: mdl, kelas: kls, jadwal: jd.length, tagihan: tgh };
  return { izinMenunggu: izin, buktiMenunggu: bukti, tunggakan, jumlahMurid: murids, persiapan };
}

// ---------- Admin: murid & impor ----------

export async function daftarLevel(db: DB, u: SessionUser) {
  return db.select().from(levels).where(eq(levels.cabangId, u.cabangId)).orderBy(asc(levels.urutan));
}

/** Pasang kurikulum Bimba (Baca, Tulis, Hitung). Level yang namanya sudah ada dilewati. */
export async function pasangKurikulum(db: DB, u: SessionUser) {
  butuhPeran(u, "admin");
  const { KURIKULUM_BIMBA } = await import("./kurikulum");
  const ada = await daftarLevel(db, u);
  let urutan = (ada.at(-1)?.urutan ?? 0);
  let nLevel = 0, nModul = 0;
  for (const k of KURIKULUM_BIMBA) {
    if (ada.some((l) => l.nama.toLowerCase() === k.nama.toLowerCase())) continue;
    const [lv] = await db.insert(levels).values({ cabangId: u.cabangId, mapel: k.mapel, nama: k.nama, urutan: ++urutan }).returning({ id: levels.id });
    await db.insert(modul).values(k.modul.map((nama, i) => ({ cabangId: u.cabangId, levelId: lv.id, nama, urutan: i + 1 })));
    nLevel++; nModul += k.modul.length;
  }
  await audit(db, u, "pasang_kurikulum", "levels", null, { nLevel, nModul });
  return { nLevel, nModul };
}

async function namaAnakDipakai(db: DB, cabangId: number, nama: string) {
  const [x] = await db.select({ id: murid.id }).from(murid).where(and(
    eq(murid.cabangId, cabangId), eq(murid.aktif, true), sql`lower(${murid.nama}) = ${nama.toLowerCase()}`));
  return !!x;
}

export async function arsipkanMurid(db: DB, u: SessionUser, id: number) {
  butuhPeran(u, "admin");
  const m = await getMurid(db, u, id);
  await db.update(murid).set({ aktif: false, updatedAt: new Date() }).where(eq(murid.id, m.id));
  await audit(db, u, "arsip_murid", "murid", m.id);
}

export type BarisImpor = {
  namaAnak: string; namaOrtu?: string | null; hpOrtu?: string | null;
  kelas?: string | null; level?: string | null; tutor?: string | null; tglLahir?: string | null;
  levelBaca?: string | null; levelTulis?: string | null; levelHitung?: string | null;
};

/**
 * Impor baris (dari Excel). Membuat level, tutor, kelas, dan akun orang tua bila belum ada.
 * Akun baru memakai PIN awal 123456.
 */
export async function imporBaris(db: DB, u: SessionUser, rows: BarisImpor[]) {
  butuhPeran(u, "admin", "tutor");
  if (u.role === "tutor") return imporBarisGuru(db, u, rows);
  const galat: string[] = [];
  const dibuat = { murid: 0, tutor: 0, kelas: 0, level: 0 };
  const sama = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  for (const [i, r] of rows.entries()) {
    const no = i + 2; // baris 1 = judul kolom
    const namaAnak = normalNama(r.namaAnak ?? "");
    if (!namaAnak) { galat.push(`Baris ${no}: Nama Anak wajib diisi.`); continue; }
    if (await namaAnakDipakai(db, u.cabangId, namaAnak)) { galat.push(`Baris ${no}: anak "${namaAnak}" sudah ada, dilewati.`); continue; }
    try {
      // Level
      let levelId: number | null = null;
      if (r.level?.trim()) {
        const semua = await daftarLevel(db, u);
        let lv = semua.find((x) => sama(x.nama, r.level!.trim()));
        if (!lv) {
          [lv] = await db.insert(levels).values({
            cabangId: u.cabangId, nama: normalNama(r.level), urutan: (semua.at(-1)?.urutan ?? 0) + 1,
          }).returning();
          dibuat.level++;
        }
        levelId = lv.id;
      }
      // Kelas (+ tutor)
      let kelasId: number | null = null;
      if (r.kelas?.trim()) {
        const namaKelas = normalNama(r.kelas);
        const [k] = await db.select().from(kelas).where(and(
          eq(kelas.cabangId, u.cabangId), sql`lower(${kelas.nama}) = ${namaKelas.toLowerCase()}`));
        if (k) kelasId = k.id;
        else {
          const namaTutor = normalNama(r.tutor ?? "");
          if (!namaTutor) { galat.push(`Baris ${no}: sesi "${namaKelas}" baru, kolom Tutor wajib diisi.`); continue; }
          let [t] = await db.select().from(users).where(and(eq(users.cabangId, u.cabangId), eq(users.role, "tutor"),
            sql`lower(${users.nama}) = ${namaTutor.toLowerCase()}`));
          if (!t) {
            const a = await buatAkun(db, u, { role: "tutor", nama: namaTutor });
            [t] = await db.select().from(users).where(eq(users.id, a.id));
            dibuat.tutor++;
          }
          const [nk] = await db.insert(kelas).values({ cabangId: u.cabangId, nama: namaKelas, tutorId: t.id, levelId })
            .returning();
          kelasId = nk.id; dibuat.kelas++;
        }
      }
      // Level per mapel (kolom Level Baca / Level Tulis / Level Hitung): harus sudah ada di Kelas & level.
      const semuaLv = await daftarLevel(db, u);
      const levelIds: number[] = [];
      for (const [mp, nama] of [["Baca", r.levelBaca], ["Tulis", r.levelTulis], ["Hitung", r.levelHitung]] as const) {
        if (!nama?.trim()) continue;
        const cari = normalNama(nama).toLowerCase();
        const lv = semuaLv.find((l) => l.mapel === mp && (l.nama.toLowerCase() === cari || l.nama.toLowerCase() === `${mp} ${cari}`.toLowerCase()
          || l.nama.toLowerCase().endsWith(cari)));
        if (!lv) throw new RuleError(`level ${mp} "${nama}" tidak ditemukan. Pasang kurikulum dulu di Sesi & level.`);
        levelIds.push(lv.id);
      }
      // Satu anak = satu akun masuk (orang tua masuk dengan nama anak).
      await tambahAnak(db, u, { nama: namaAnak, kelasId, levelId, levelIds, tglLahir: r.tglLahir ?? null, hp: r.hpOrtu ?? null, namaOrtu: r.namaOrtu ?? null });
      dibuat.murid++;
    } catch (e) {
      if (e instanceof RuleError || e instanceof AccessError) galat.push(`Baris ${no}: ${e.message}`);
      else throw e;
    }
  }
  await audit(db, u, "impor_excel", "murid", null, { ...dibuat, galat: galat.length });
  return { dibuat, galat };
}

export async function infoCabang(db: DB, u: SessionUser) {
  const { cabang } = await import("@/db/schema");
  const [c] = await db.select().from(cabang).where(eq(cabang.id, u.cabangId));
  return c;
}

// ---------- Admin: level, modul, kelas, jadwal ----------

export async function strukturBelajar(db: DB, u: SessionUser) {
  butuhPeran(u, "admin");
  const [lv, mod, kls, jd, anggota, tutor] = await Promise.all([
    daftarLevel(db, u),
    db.select().from(modul).where(eq(modul.cabangId, u.cabangId)).orderBy(asc(modul.urutan)),
    db.select({
      id: kelas.id, nama: kelas.nama, tutorId: kelas.tutorId, levelId: kelas.levelId, tutor: users.nama,
      riwayat: sql<boolean>`(exists (select 1 from absensi x where x.kelas_id = "kelas"."id") or exists (select 1 from pengajuan_izin x where x.kelas_id = "kelas"."id")
        or exists (select 1 from kegiatan x where x.kelas_id = "kelas"."id") or exists (select 1 from pengumuman x where x.kelas_id = "kelas"."id"))`,
    }).from(kelas).innerJoin(users, eq(users.id, kelas.tutorId)).where(eq(kelas.cabangId, u.cabangId)).orderBy(asc(kelas.nama)),
    db.select().from(jadwal).where(eq(jadwal.cabangId, u.cabangId)).orderBy(asc(jadwal.hari), asc(jadwal.jamMulai)),
    db.select({ kelasId: kelasMurid.kelasId, muridId: murid.id, nama: murid.nama }).from(kelasMurid)
      .innerJoin(murid, eq(murid.id, kelasMurid.muridId))
      .where(and(eq(murid.cabangId, u.cabangId), eq(murid.aktif, true))).orderBy(asc(murid.nama)),
    db.select({ id: users.id, nama: users.nama }).from(users)
      .where(and(eq(users.cabangId, u.cabangId), inArray(users.role, ["tutor", "admin"]), eq(users.aktif, true))).orderBy(asc(users.nama)),
  ]);
  return {
    level: lv.map((l) => ({ ...l, modul: mod.filter((m) => m.levelId === l.id) })),
    kelas: kls.map((k) => ({
      ...k, jadwal: jd.filter((j) => j.kelasId === k.id), murid: anggota.filter((a) => a.kelasId === k.id),
    })),
    tutor,
  };
}

const angkaPersen = (n: number, label: string) => {
  if (!Number.isInteger(n) || n < 0 || n > 100) throw new RuleError(`${label} harus 0-100.`);
};

export async function buatLevel(db: DB, u: SessionUser, p: { nama: string; mapel?: string; nilaiMin?: number; hadirMin?: number }) {
  butuhPeran(u, "admin");
  const nama = normalNama(p.nama);
  if (!nama) throw new RuleError("Nama level wajib diisi.");
  const semua = await daftarLevel(db, u);
  if (semua.some((l) => l.nama.toLowerCase() === nama.toLowerCase())) throw new RuleError(`Level "${nama}" sudah ada.`);
  const nilaiMin = p.nilaiMin ?? 75, hadirMin = p.hadirMin ?? 80;
  angkaPersen(nilaiMin, "Nilai minimal"); angkaPersen(hadirMin, "Kehadiran minimal");
  const [row] = await db.insert(levels).values({
    cabangId: u.cabangId, mapel: normalNama(p.mapel ?? "") || "Umum", nama, urutan: (semua.at(-1)?.urutan ?? 0) + 1, nilaiMin, hadirMin,
  }).returning({ id: levels.id });
  await audit(db, u, "buat_level", "levels", row.id);
  return row.id;
}

export async function ubahSyaratLevel(db: DB, u: SessionUser, id: number, p: { nilaiMin: number; hadirMin: number }) {
  butuhPeran(u, "admin");
  angkaPersen(p.nilaiMin, "Nilai minimal"); angkaPersen(p.hadirMin, "Kehadiran minimal");
  const r = await db.update(levels).set({ nilaiMin: p.nilaiMin, hadirMin: p.hadirMin, updatedAt: new Date() })
    .where(and(eq(levels.id, id), eq(levels.cabangId, u.cabangId))).returning({ id: levels.id });
  if (!r.length) throw new AccessError("Level tidak ditemukan.");
  await audit(db, u, "ubah_syarat_level", "levels", id, p);
}

export async function buatModul(db: DB, u: SessionUser, levelId: number, namaRaw: string) {
  butuhPeran(u, "admin");
  const nama = normalNama(namaRaw);
  if (!nama) throw new RuleError("Nama modul wajib diisi.");
  const [lv] = await db.select().from(levels).where(and(eq(levels.id, levelId), eq(levels.cabangId, u.cabangId)));
  if (!lv) throw new AccessError("Level tidak ditemukan.");
  const ada = await db.select().from(modul).where(eq(modul.levelId, levelId)).orderBy(asc(modul.urutan));
  if (ada.some((m) => m.nama.toLowerCase() === nama.toLowerCase())) throw new RuleError(`Modul "${nama}" sudah ada di level ini.`);
  const [row] = await db.insert(modul).values({
    cabangId: u.cabangId, levelId, nama, urutan: (ada.at(-1)?.urutan ?? 0) + 1,
  }).returning({ id: modul.id });
  await audit(db, u, "buat_modul", "modul", row.id);
  return row.id;
}

export async function hapusModul(db: DB, u: SessionUser, id: number) {
  butuhPeran(u, "admin");
  const [m] = await db.select().from(modul).where(and(eq(modul.id, id), eq(modul.cabangId, u.cabangId)));
  if (!m) throw new AccessError("Modul tidak ditemukan.");
  const [dipakai] = await db.select({ id: kemajuanModul.id }).from(kemajuanModul).where(eq(kemajuanModul.modulId, id)).limit(1);
  if (dipakai) throw new RuleError("Modul sudah diselesaikan murid, tidak bisa dihapus.");
  await db.delete(modul).where(eq(modul.id, id));
  await audit(db, u, "hapus_modul", "modul", id);
}

async function tutorCabang(db: DB, u: SessionUser, tutorId: number) {
  // Admin boleh merangkap guru sebuah sesi.
  const [t] = await db.select().from(users).where(and(eq(users.id, tutorId), eq(users.cabangId, u.cabangId), inArray(users.role, ["tutor", "admin"])));
  if (!t) throw new AccessError("Guru tidak ditemukan.");
  return t;
}

async function levelCabang(db: DB, u: SessionUser, levelId: number | null) {
  if (!levelId) return null;
  const [l] = await db.select().from(levels).where(and(eq(levels.id, levelId), eq(levels.cabangId, u.cabangId)));
  if (!l) throw new AccessError("Level tidak ditemukan.");
  return l;
}

/** Nama sesi harus unik dan bukan nama murid (pernah terjadi: tiap anak dibuatkan sesi sendiri). */
async function cekNamaSesi(db: DB, u: SessionUser, nama: string, kecualiId = 0) {
  const [ada] = await db.select({ id: kelas.id }).from(kelas)
    .where(and(eq(kelas.cabangId, u.cabangId), sql`lower(${kelas.nama}) = ${nama.toLowerCase()}`, sql`${kelas.id} <> ${kecualiId}`));
  if (ada) throw new RuleError(`Sesi "${nama}" sudah ada.`);
  if (await namaAnakDipakai(db, u.cabangId, nama)) {
    throw new RuleError(`"${nama}" adalah nama murid. Buka sesinya, lalu pilih ${nama} di Tambah murid.`);
  }
}

export async function buatKelas(db: DB, u: SessionUser, p: { nama: string; tutorId: number; levelId?: number | null }) {
  butuhPeran(u, "admin");
  const nama = normalNama(p.nama);
  if (!nama) throw new RuleError("Nama sesi wajib diisi.");
  await tutorCabang(db, u, p.tutorId);
  await levelCabang(db, u, p.levelId ?? null);
  await cekNamaSesi(db, u, nama);
  const [row] = await db.insert(kelas).values({ cabangId: u.cabangId, nama, tutorId: p.tutorId, levelId: p.levelId ?? null })
    .returning({ id: kelas.id });
  await audit(db, u, "buat_kelas", "kelas", row.id);
  return row.id;
}

export async function ubahKelas(db: DB, u: SessionUser, id: number, p: { nama?: string; tutorId: number; levelId: number | null }) {
  butuhPeran(u, "admin");
  const k = await kelasKelolaan(db, u, id);
  await tutorCabang(db, u, p.tutorId);
  await levelCabang(db, u, p.levelId);
  const nama = p.nama === undefined ? k.nama : normalNama(p.nama);
  if (!nama) throw new RuleError("Nama sesi wajib diisi.");
  if (nama !== k.nama) await cekNamaSesi(db, u, nama, id);
  await db.update(kelas).set({ nama, tutorId: p.tutorId, levelId: p.levelId, updatedAt: new Date() }).where(eq(kelas.id, id));
  await audit(db, u, "ubah_kelas", "kelas", id, p);
}

/** Hapus sesi yang belum punya riwayat. Murid di dalamnya tidak ikut terhapus, hanya keluar dari sesi. */
export async function hapusKelas(db: DB, u: SessionUser, id: number) {
  butuhPeran(u, "admin");
  const k = await kelasKelolaan(db, u, id);
  for (const [t, isi] of [[absensi, "catatan absen"], [pengajuanIzin, "pengajuan izin"], [kegiatan, "kegiatan"], [pengumuman, "pengumuman"]] as const) {
    const [ada] = await db.select({ id: t.id }).from(t).where(eq(t.kelasId, id)).limit(1);
    if (ada) throw new RuleError(`${k.nama} sudah punya ${isi}, jadi tidak bisa dihapus. Ketuk pensil untuk mengganti nama atau gurunya.`);
  }
  await db.delete(kelasMurid).where(eq(kelasMurid.kelasId, id));
  await db.delete(jadwal).where(eq(jadwal.kelasId, id));
  await db.delete(kelas).where(eq(kelas.id, id));
  await audit(db, u, "hapus_kelas", "kelas", id, { nama: k.nama });
  return k.nama;
}

const JAM = /^([01]\d|2[0-3]):[0-5]\d$/;

function cekJadwal(p: { hari: number; jamMulai: string; jamSelesai: string }) {
  if (!Number.isInteger(p.hari) || p.hari < 1 || p.hari > 7) throw new RuleError("Pilih hari.");
  if (!JAM.test(p.jamMulai) || !JAM.test(p.jamSelesai)) throw new RuleError("Jam harus format JJ:MM.");
  if (p.jamSelesai <= p.jamMulai) throw new RuleError("Jam selesai harus setelah jam mulai.");
}

export async function buatJadwal(db: DB, u: SessionUser, p: { kelasId: number; hari: number; jamMulai: string; jamSelesai: string }) {
  butuhPeran(u, "admin");
  await kelasKelolaan(db, u, p.kelasId);
  cekJadwal(p);
  const [row] = await db.insert(jadwal).values({ cabangId: u.cabangId, ...p }).returning({ id: jadwal.id });
  await audit(db, u, "buat_jadwal", "jadwal", row.id, p);
  return row.id;
}

export async function ubahJadwal(db: DB, u: SessionUser, id: number, p: { hari: number; jamMulai: string; jamSelesai: string }) {
  butuhPeran(u, "admin");
  cekJadwal(p);
  const r = await db.update(jadwal).set({ hari: p.hari, jamMulai: p.jamMulai, jamSelesai: p.jamSelesai, updatedAt: new Date() })
    .where(and(eq(jadwal.id, id), eq(jadwal.cabangId, u.cabangId))).returning({ id: jadwal.id });
  if (!r.length) throw new AccessError("Jadwal tidak ditemukan.");
  await audit(db, u, "ubah_jadwal", "jadwal", id, p);
}

export async function hapusJadwal(db: DB, u: SessionUser, id: number) {
  butuhPeran(u, "admin");
  const r = await db.delete(jadwal).where(and(eq(jadwal.id, id), eq(jadwal.cabangId, u.cabangId))).returning({ id: jadwal.id });
  if (!r.length) throw new AccessError("Jadwal tidak ditemukan.");
  await audit(db, u, "hapus_jadwal", "jadwal", id);
}

/** Masukkan murid ke kelas. Bila kelas punya level dan murid belum punya level, level murid ikut diisi. */
export async function masukkanKeKelas(db: DB, u: SessionUser, kelasId: number, muridId: number) {
  butuhPeran(u, "admin");
  const k = await kelasKelolaan(db, u, kelasId);
  const m = await getMurid(db, u, muridId);
  await db.insert(kelasMurid).values({ kelasId, muridId: m.id }).onConflictDoNothing();
  if (k.levelId) {
    const [lk] = await db.select().from(levels).where(eq(levels.id, k.levelId));
    const ada = (await levelAnak(db, [m.id])).some((x) => x.mapel === lk?.mapel);
    if (lk && !ada) await aturLevelAnak(db, u.cabangId, m.id, k.levelId);
  }
  await audit(db, u, "masuk_kelas", "kelas", kelasId, { muridId });
}

export async function keluarkanDariKelas(db: DB, u: SessionUser, kelasId: number, muridId: number) {
  butuhPeran(u, "admin");
  await kelasKelolaan(db, u, kelasId);
  await getMurid(db, u, muridId);
  await db.delete(kelasMurid).where(and(eq(kelasMurid.kelasId, kelasId), eq(kelasMurid.muridId, muridId)));
  await audit(db, u, "keluar_kelas", "kelas", kelasId, { muridId });
}

/** Naikkan level murid (keputusan tutor/admin). */
/** Naikkan / atur level murid untuk satu mapel (mapel mengikuti level yang dipilih). */
export async function naikLevel(db: DB, u: SessionUser, muridId: number, levelId: number) {
  butuhPeran(u, "tutor", "admin");
  const m = await getMurid(db, u, muridId);
  const lv = await aturLevelAnak(db, u.cabangId, m.id, levelId);
  await audit(db, u, "naik_level", "murid", m.id, { mapel: lv.mapel, ke: levelId });
}

// ---------- Admin: pengaturan bimbel ----------

export async function simpanProfilBimbel(db: DB, u: SessionUser, p: {
  nama: string; alamat?: string | null; whatsapp?: string | null;
  bankNama?: string | null; bankNorek?: string | null; bankAtasNama?: string | null;
}) {
  butuhPeran(u, "admin");
  const nama = normalNama(p.nama);
  if (!nama) throw new RuleError("Nama bimbel wajib diisi.");
  const { cabang } = await import("@/db/schema");
  await db.update(cabang).set({
    nama, alamat: p.alamat?.trim() || null, whatsapp: p.whatsapp ? normalisasiHp(p.whatsapp) : null,
    bankNama: p.bankNama?.trim() || null, bankNorek: p.bankNorek?.replace(/[^\d]/g, "") || null, bankAtasNama: p.bankAtasNama?.trim() || null,
    updatedAt: new Date(),
  }).where(eq(cabang.id, u.cabangId));
  await audit(db, u, "ubah_profil_bimbel", "cabang", u.cabangId);
}

export async function simpanQris(db: DB, u: SessionUser, kunciFile: string) {
  butuhPeran(u, "admin");
  const { cabang } = await import("@/db/schema");
  await db.update(cabang).set({ qrisUrl: kunciFile, updatedAt: new Date() }).where(eq(cabang.id, u.cabangId));
  await audit(db, u, "ganti_qris", "cabang", u.cabangId);
}

/** Tambah anak beserta akun masuknya (orang tua masuk dengan nama anak, PIN awal 123456). */
export async function tambahAnak(
  db: DB, u: SessionUser,
  p: { nama: string; kelasId?: number | null; levelId?: number | null; levelIds?: number[]; tglLahir?: string | null; hp?: string | null; namaOrtu?: string | null },
) {
  butuhPeran(u, "admin", "tutor");
  const nama = normalNama(p.nama);
  if (!nama) throw new RuleError("Nama anak wajib diisi.");
  if (u.role === "tutor") {
    if (!p.kelasId) throw new RuleError("Pilih kelas.");
    await kelasKelolaan(db, u, p.kelasId);
  }
  if (await namaAnakDipakai(db, u.cabangId, nama)) {
    throw new RuleError(`Nama anak "${nama}" sudah ada. Tambahkan inisial, mis. "${nama} R.", karena nama dipakai untuk masuk.`);
  }
  let hp = p.hp ? normalisasiHp(String(p.hp)) : null;
  if (hp) {
    const [dipakai] = await db.select({ id: users.id }).from(users).where(eq(users.hp, hp));
    if (dipakai) hp = null; // nomor sama (mis. kakak-adik) cukup disimpan di akun pertama
  }
  const [akun] = await db.insert(users).values({
    cabangId: u.cabangId, role: "ortu", nama: normalNama(p.namaOrtu ?? "") || `Orang tua ${nama}`, hp,
  }).returning({ id: users.id });
  let levelId = p.levelId ?? null;
  if (p.kelasId && !levelId) {
    const [k] = await db.select().from(kelas).where(and(eq(kelas.id, p.kelasId), eq(kelas.cabangId, u.cabangId)));
    if (!k) throw new AccessError("Sesi tidak ditemukan.");
    levelId = k.levelId;
  }
  const [row] = await db.insert(murid).values({
    cabangId: u.cabangId, nama, tglLahir: p.tglLahir || null, ortuId: akun.id, levelId,
  }).returning({ id: murid.id });
  if (p.kelasId) await db.insert(kelasMurid).values({ kelasId: p.kelasId, muridId: row.id });
  for (const lid of [levelId, ...(p.levelIds ?? [])]) if (lid) await aturLevelAnak(db, u.cabangId, row.id, lid);
  await audit(db, u, "tambah_anak", "murid", row.id);
  return row.id;
}

/** Impor oleh guru: hanya ke kelasnya sendiri, tanpa membuat kelas/level/guru baru. */
async function imporBarisGuru(db: DB, u: SessionUser, rows: BarisImpor[]) {
  const kelasSaya = await db.select().from(kelas).where(and(eq(kelas.cabangId, u.cabangId), eq(kelas.tutorId, u.id)));
  const galat: string[] = [];
  const dibuat = { murid: 0, tutor: 0, kelas: 0, level: 0 };
  for (const [i, r] of rows.entries()) {
    const no = i + 2;
    const namaAnak = normalNama(r.namaAnak ?? "");
    if (!namaAnak) { galat.push(`Baris ${no}: Nama Anak wajib diisi.`); continue; }
    const k = r.kelas?.trim()
      ? kelasSaya.find((x) => x.nama.toLowerCase() === normalNama(r.kelas!).toLowerCase())
      : kelasSaya.length === 1 ? kelasSaya[0] : undefined;
    if (!k) { galat.push(`Baris ${no}: isi kolom Sesi dengan nama sesi Anda.`); continue; }
    try {
      await tambahAnak(db, u, { nama: namaAnak, kelasId: k.id, tglLahir: r.tglLahir ?? null, hp: r.hpOrtu ?? null });
      dibuat.murid++;
    } catch (e) {
      if (e instanceof RuleError || e instanceof AccessError) galat.push(`Baris ${no}: ${e.message}`);
      else throw e;
    }
  }
  await audit(db, u, "impor_excel_guru", "murid", null, { ...dibuat, galat: galat.length });
  return { dibuat, galat };
}

/** Daftar kelas + nama anak untuk dropdown halaman masuk (permintaan pemilik). */
export async function daftarMasukAnak(db: DB) {
  const rows = await db.select({ id: murid.id, anak: murid.nama, kelas: kelas.nama }).from(murid)
    .leftJoin(kelasMurid, eq(kelasMurid.muridId, murid.id))
    .leftJoin(kelas, eq(kelas.id, kelasMurid.kelasId))
    .where(eq(murid.aktif, true));
  const peta = new Map<string, { id: number; nama: string }[]>();
  for (const r of rows) {
    const k = r.kelas ?? "Belum ada sesi";
    if (!peta.has(k)) peta.set(k, []);
    peta.get(k)!.push({ id: r.id, nama: r.anak });
  }
  return [...peta.entries()].sort(([a], [b]) => a.localeCompare(b))
    .map(([k, s]) => ({ kelas: k, anak: s.sort((a, b) => a.nama.localeCompare(b.nama)) }));
}

// ---------- Notifikasi (lonceng) ----------

export type Notif = { judul: string; isi: string; href: string; ikon: string; waktu: Date | null; baru: boolean };

/** Kotak notifikasi dihitung dari data yang ada: hal yang menunggu tindakan atau kabar baru. */
export async function notifikasi(db: DB, u: SessionUser): Promise<Notif[]> {
  const staf = u.role === "admin" || u.role === "tutor";
  const seminggu = new Date(Date.now() - 7 * 864e5), tigaHari = new Date(Date.now() - 3 * 864e5);
  // Semua query dijalankan bersamaan agar hemat waktu (satu putaran ke database).
  const [izinTunggu, bukti, izinOrtu, tagihanOrtu, kegiatanOrtu, info] = await Promise.all([
    staf ? listIzin(db, u, "menunggu") : Promise.resolve([]),
    u.role === "admin" ? listPembayaranMenunggu(db, u) : Promise.resolve([]),
    u.role === "ortu" ? listIzin(db, u) : Promise.resolve([]),
    u.role === "ortu" ? listTagihan(db, u) : Promise.resolve([]),
    u.role === "ortu" ? listKegiatan(db, u) : Promise.resolve([]),
    listPengumuman(db, u),
  ]);
  const out: Notif[] = [];
  for (const r of izinTunggu) out.push({ judul: `Pengajuan ${r.jenis}: ${r.murid}`, isi: `${r.kelas} · ${r.alasan}`, href: "/persetujuan", ikon: "sakit", waktu: r.createdAt, baru: true });
  for (const p of bukti) out.push({ judul: `Bukti bayar SPP: ${p.murid}`, isi: `Periode ${p.periode}, cek lalu tandai lunas`, href: "/admin/verifikasi", ikon: "uang", waktu: p.createdAt, baru: true });
  for (const r of izinOrtu.filter((x) => x.status !== "menunggu" && x.createdAt > seminggu)) {
    out.push({ judul: `Izin ${r.murid} ${r.status}`, isi: `${r.jenis} ${r.tanggal}`, href: `/izin?anak=${r.muridId}`, ikon: r.status === "disetujui" ? "centang" : "sakit", waktu: r.createdAt, baru: true });
  }
  for (const t of tagihanOrtu.filter((x) => x.status === "belum")) {
    out.push({ judul: `SPP ${t.murid} belum dibayar`, isi: `Periode ${t.periode}, jatuh tempo ${t.jatuhTempo}`, href: `/spp?anak=${t.muridId}`, ikon: "uang", waktu: null, baru: true });
  }
  for (const k of kegiatanOrtu.filter((x) => x.createdAt > tigaHari && x.tanggal >= hariIni())) {
    out.push({ judul: `${k.jenis === "acara" ? "Acara" : "Kegiatan"}: ${k.judul}`, isi: `${k.tanggal}${k.jam ? ` pukul ${k.jam}` : ""}${k.kelas ? ` · ${k.kelas}` : ""}`, href: "/activity", ikon: "palet", waktu: k.createdAt, baru: true });
  }
  for (const p of info.filter((x) => !x.dibaca)) out.push({ judul: p.judul, isi: p.isi, href: "/pengumuman", ikon: "toa", waktu: p.createdAt, baru: true });
  return out.sort((a, b) => (b.waktu?.getTime() ?? 0) - (a.waktu?.getTime() ?? 0));
}

// ---------- Rekap (guru: kelasnya; admin: semua + SPP) ----------

export type BarisRekap = {
  muridId: number; murid: string; kelas: string;
  mapel: { mapel: string; level: string; selesai: number; total: number }[];
  rataNilai: number | null; jumlahTes: number;
  hadir: number; izin: number; sakit: number; alfa: number; persenHadir: number | null;
  spp?: "belum" | "menunggu" | "lunas" | null;
};

const awalBulanBerikut = (bulan: string) => {
  const [th, bl] = bulan.split("-").map(Number);
  return bl === 12 ? `${th + 1}-01-01` : `${th}-${String(bl + 1).padStart(2, "0")}-01`;
};

/** Rekap perkembangan & kehadiran per murid untuk satu bulan (YYYY-MM). */
export async function rekap(db: DB, u: SessionUser, p: { bulan: string; kelasId?: number | null }) {
  butuhPeran(u, "tutor", "admin");
  if (!/^\d{4}-\d{2}$/.test(p.bulan)) throw new RuleError("Bulan tidak valid.");
  const kelasBoleh = await listKelas(db, u);
  const kelasDipilih = p.kelasId ? kelasBoleh.filter((k) => k.id === p.kelasId) : kelasBoleh;
  if (p.kelasId && !kelasDipilih.length) throw new AccessError("Sesi tidak ditemukan.");
  const ids = kelasDipilih.map((k) => k.id);
  if (!ids.length) return { baris: [] as BarisRekap[], kelas: kelasBoleh, spp: null };
  const anggota = await db.select({ muridId: murid.id, murid: murid.nama, kelasId: kelasMurid.kelasId })
    .from(kelasMurid).innerJoin(murid, eq(murid.id, kelasMurid.muridId))
    .where(and(inArray(kelasMurid.kelasId, ids), eq(murid.aktif, true))).orderBy(asc(murid.nama));
  const muridIds = [...new Set(anggota.map((a) => a.muridId))];
  const awal = `${p.bulan}-01`, akhir = awalBulanBerikut(p.bulan);
  const [lv, mods, selesai, nilai, abs, tg, lvAnak] = muridIds.length ? await Promise.all([
    daftarLevel(db, u),
    db.select().from(modul).where(eq(modul.cabangId, u.cabangId)),
    db.select({ muridId: kemajuanModul.muridId, modulId: kemajuanModul.modulId }).from(kemajuanModul).where(inArray(kemajuanModul.muridId, muridIds)),
    db.select({ muridId: tesNilai.muridId, nilai: tesNilai.nilai }).from(tesNilai)
      .where(and(inArray(tesNilai.muridId, muridIds), gte(tesNilai.tanggal, awal), lt(tesNilai.tanggal, akhir))),
    db.select({ muridId: absensi.muridId, kelasId: absensi.kelasId, status: absensi.status }).from(absensi)
      .where(and(inArray(absensi.muridId, muridIds), inArray(absensi.kelasId, ids), gte(absensi.tanggal, awal), lt(absensi.tanggal, akhir))),
    u.role === "admin"
      ? db.select({ muridId: tagihan.muridId, status: tagihan.status, jumlah: tagihan.jumlah }).from(tagihan)
        .where(and(eq(tagihan.cabangId, u.cabangId), eq(tagihan.periode, p.bulan)))
      : Promise.resolve([] as { muridId: number; status: "belum" | "menunggu" | "lunas"; jumlah: number }[]),
    levelAnak(db, muridIds),
  ]) : [[], [], [], [], [], [], []];
  const namaKelas = new Map(kelasBoleh.map((k) => [k.id, k.nama]));
  const namaLevel = new Map(lv.map((l) => [l.id, l.nama]));
  const baris: BarisRekap[] = anggota.map((a) => {
    const sel = new Set(selesai.filter((x) => x.muridId === a.muridId).map((x) => x.modulId));
    const mapelAnak = lvAnak.filter((x) => x.muridId === a.muridId).map((x) => {
      const modLv = mods.filter((m) => m.levelId === x.levelId);
      return { mapel: x.mapel, level: namaLevel.get(x.levelId) ?? "", selesai: modLv.filter((m) => sel.has(m.id)).length, total: modLv.length };
    }).sort((p1, p2) => urutMapel(p1.mapel) - urutMapel(p2.mapel));
    const nl = nilai.filter((x) => x.muridId === a.muridId).map((x) => x.nilai);
    const ab = abs.filter((x) => x.muridId === a.muridId && x.kelasId === a.kelasId);
    const n = (s: string) => ab.filter((x) => x.status === s).length;
    const hadir = n("hadir"), alfa = n("alfa");
    return {
      muridId: a.muridId, murid: a.murid, kelas: namaKelas.get(a.kelasId) ?? "", mapel: mapelAnak,
      rataNilai: nl.length ? Math.round(nl.reduce((x, y) => x + y, 0) / nl.length) : null, jumlahTes: nl.length,
      hadir, izin: n("izin"), sakit: n("sakit"), alfa, persenHadir: hadir + alfa ? Math.round((hadir / (hadir + alfa)) * 100) : null,
      spp: u.role === "admin" ? (tg.find((t) => t.muridId === a.muridId)?.status ?? null) : undefined,
    };
  });
  const spp = u.role === "admin" ? {
    jumlahTagihan: tg.length,
    lunas: tg.filter((t) => t.status === "lunas").length,
    menunggu: tg.filter((t) => t.status === "menunggu").length,
    belum: tg.filter((t) => t.status === "belum").length,
    nominalLunas: tg.filter((t) => t.status === "lunas").reduce((x, t) => x + t.jumlah, 0),
    nominalBelum: tg.filter((t) => t.status !== "lunas").reduce((x, t) => x + t.jumlah, 0),
  } : null;
  return { baris, kelas: kelasBoleh, spp };
}

// ---------- Activity Time (kegiatan) ----------

/** Kelas yang boleh dilihat pengguna (null = kegiatan umum, selalu terlihat). */
async function kelasTerlihat(db: DB, u: SessionUser) {
  return (await listKelas(db, u)).map((k) => k.id);
}

export async function listKegiatan(db: DB, u: SessionUser) {
  const cond: SQL[] = [eq(kegiatan.cabangId, u.cabangId)];
  if (u.role !== "admin") {
    const ids = await kelasTerlihat(db, u);
    cond.push(ids.length ? sql`(${kegiatan.kelasId} is null or ${inArray(kegiatan.kelasId, ids)})` : sql`${kegiatan.kelasId} is null`);
  }
  return db.select({
    id: kegiatan.id, judul: kegiatan.judul, jenis: kegiatan.jenis, tanggal: kegiatan.tanggal, jam: kegiatan.jam,
    deskripsi: kegiatan.deskripsi, kelasId: kegiatan.kelasId, kelas: kelas.nama, pembuat: users.nama, pembuatId: kegiatan.pembuatId,
    createdAt: kegiatan.createdAt,
    jumlahFoto: sql<number>`(select count(*)::int from ${galeriFoto} where ${galeriFoto.kegiatanId} = ${kegiatan.id})`,
  }).from(kegiatan).innerJoin(users, eq(users.id, kegiatan.pembuatId)).leftJoin(kelas, eq(kelas.id, kegiatan.kelasId))
    .where(and(...cond)).orderBy(desc(kegiatan.tanggal), desc(kegiatan.id));
}

export async function buatKegiatan(
  db: DB, u: SessionUser,
  p: { judul: string; jenis: "harian" | "acara"; tanggal: string; jam?: string | null; deskripsi?: string | null; kelasId?: number | null },
) {
  butuhPeran(u, "tutor", "admin");
  const judul = normalNama(p.judul);
  if (!judul) throw new RuleError("Judul kegiatan wajib diisi.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.tanggal)) throw new RuleError("Pilih tanggal kegiatan.");
  if (p.jam && !/^([01]\d|2[0-3]):[0-5]\d$/.test(p.jam)) throw new RuleError("Jam harus format JJ:MM.");
  if (u.role === "tutor" && !p.kelasId) throw new AccessError("Guru membuat kegiatan untuk kelasnya sendiri.");
  if (p.kelasId) await kelasKelolaan(db, u, p.kelasId);
  const [row] = await db.insert(kegiatan).values({
    cabangId: u.cabangId, judul, jenis: p.jenis, tanggal: p.tanggal, jam: p.jam || null,
    deskripsi: p.deskripsi?.trim() || null, kelasId: p.kelasId ?? null, pembuatId: u.id,
  }).returning({ id: kegiatan.id });
  await audit(db, u, "buat_kegiatan", "kegiatan", row.id);
  return row.id;
}

export async function hapusKegiatan(db: DB, u: SessionUser, id: number) {
  butuhPeran(u, "tutor", "admin");
  const [k] = await db.select().from(kegiatan).where(and(eq(kegiatan.id, id), eq(kegiatan.cabangId, u.cabangId)));
  if (!k) throw new AccessError("Kegiatan tidak ditemukan.");
  if (u.role === "tutor" && k.pembuatId !== u.id) throw new AccessError("Hanya pembuat atau admin yang bisa menghapus.");
  await db.update(galeriFoto).set({ kegiatanId: null }).where(eq(galeriFoto.kegiatanId, id));
  await db.delete(kegiatan).where(eq(kegiatan.id, id));
  await audit(db, u, "hapus_kegiatan", "kegiatan", id);
}

// ---------- Galeri kegiatan ----------

/** Semua orang tua di cabang boleh melihat galeri (sesuai brief klien); hanya pengguna yang sudah masuk. */
export async function listFoto(db: DB, u: SessionUser, kegiatanId?: number | null) {
  const cond: SQL[] = [eq(galeriFoto.cabangId, u.cabangId)];
  if (kegiatanId) cond.push(eq(galeriFoto.kegiatanId, kegiatanId));
  return db.select({
    id: galeriFoto.id, jenis: galeriFoto.jenis, keterangan: galeriFoto.keterangan, kegiatanId: galeriFoto.kegiatanId, kegiatan: kegiatan.judul,
    pembuatId: galeriFoto.pembuatId, pembuat: users.nama, createdAt: galeriFoto.createdAt,
  }).from(galeriFoto).innerJoin(users, eq(users.id, galeriFoto.pembuatId)).leftJoin(kegiatan, eq(kegiatan.id, galeriFoto.kegiatanId))
    .where(and(...cond)).orderBy(desc(galeriFoto.createdAt), desc(galeriFoto.id));
}

export async function simpanFoto(db: DB, u: SessionUser, p: { fileKey: string; keterangan?: string | null; kegiatanId?: number | null; jenis?: "foto" | "video" }) {
  butuhPeran(u, "tutor", "admin");
  if (p.kegiatanId) {
    const [k] = await db.select().from(kegiatan).where(and(eq(kegiatan.id, p.kegiatanId), eq(kegiatan.cabangId, u.cabangId)));
    if (!k) throw new AccessError("Kegiatan tidak ditemukan.");
  }
  const [row] = await db.insert(galeriFoto).values({
    cabangId: u.cabangId, fileKey: p.fileKey, jenis: p.jenis ?? "foto", keterangan: p.keterangan?.trim() || null, kegiatanId: p.kegiatanId ?? null, pembuatId: u.id,
  }).returning({ id: galeriFoto.id });
  await audit(db, u, "unggah_foto", "galeri_foto", row.id);
  return row.id;
}

export async function hapusFoto(db: DB, u: SessionUser, id: number) {
  butuhPeran(u, "tutor", "admin");
  const [f] = await db.select().from(galeriFoto).where(and(eq(galeriFoto.id, id), eq(galeriFoto.cabangId, u.cabangId)));
  if (!f) throw new AccessError("Foto tidak ditemukan.");
  if (u.role === "tutor" && f.pembuatId !== u.id) throw new AccessError("Hanya pengunggah atau admin yang bisa menghapus.");
  await db.delete(galeriFoto).where(eq(galeriFoto.id, id));
  await audit(db, u, "hapus_foto", "galeri_foto", id);
  return f.fileKey;
}

/** Kunci file foto bila pengguna boleh melihatnya (pengguna yang sudah masuk di cabang yang sama). */
export async function fileFoto(db: DB, u: SessionUser, id: number) {
  const [f] = await db.select({ key: galeriFoto.fileKey, jenis: galeriFoto.jenis }).from(galeriFoto)
    .where(and(eq(galeriFoto.id, id), eq(galeriFoto.cabangId, u.cabangId)));
  return f ?? null;
}

/** Buat Sesi 1 sampai Sesi 5 sekaligus (yang sudah ada dilewati). */
export async function buatSesiStandar(db: DB, u: SessionUser, tutorId: number) {
  butuhPeran(u, "admin");
  let n = 0;
  for (let i = 1; i <= 5; i++) {
    const [ada] = await db.select({ id: kelas.id }).from(kelas)
      .where(and(eq(kelas.cabangId, u.cabangId), sql`lower(${kelas.nama}) = ${`sesi ${i}`}`));
    if (ada) continue;
    await buatKelas(db, u, { nama: `Sesi ${i}`, tutorId });
    n++;
  }
  return n;
}

// ---------- Biodata anak (sesuai akta) ----------

export type IsiBiodata = {
  namaLengkap: string; tempatLahir: string; tglLahir: string; jenisKelamin: string;
  agama?: string | null; anakKe?: number | null; noAkta?: string | null;
  namaAyah?: string | null; namaIbu?: string | null; pekerjaanAyah?: string | null; pekerjaanIbu?: string | null;
  hpAyah?: string | null; hpIbu?: string | null; alamat?: string | null; sekolah?: string | null;
};

/** Biodata hanya untuk orang tua anak itu dan admin (bukan guru). */
function bolehBiodata(u: SessionUser) {
  if (u.role === "tutor") throw new AccessError("Biodata hanya untuk orang tua dan admin.");
}

export async function getBiodata(db: DB, u: SessionUser, muridId: number) {
  bolehBiodata(u);
  const m = await getMurid(db, u, muridId);
  const [b] = await db.select().from(biodataMurid).where(eq(biodataMurid.muridId, m.id));
  // Orang tua masuk tanpa PIN, jadi isi biodata (akta, alamat, HP) hanya dibuka untuk admin.
  return { murid: m, terisi: !!b, biodata: u.role === "admin" ? b ?? null : null };
}

export async function simpanBiodata(db: DB, u: SessionUser, muridId: number, p: IsiBiodata) {
  bolehBiodata(u);
  const m = await getMurid(db, u, muridId);
  if (u.role === "ortu") {
    const [ada] = await db.select({ id: biodataMurid.muridId }).from(biodataMurid).where(eq(biodataMurid.muridId, m.id));
    if (ada) throw new RuleError("Biodata sudah terisi. Hubungi admin bimbel bila ada yang perlu diubah.");
  }
  const teks = (v?: string | null) => (v ? normalNama(v) : null);
  const namaLengkap = teks(p.namaLengkap), tempatLahir = teks(p.tempatLahir);
  if (!namaLengkap || !tempatLahir) throw new RuleError("Nama lengkap dan tempat lahir wajib diisi sesuai akta.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.tglLahir) || p.tglLahir > hariIni()) throw new RuleError("Isi tanggal lahir yang benar.");
  if (p.jenisKelamin !== "L" && p.jenisKelamin !== "P") throw new RuleError("Pilih jenis kelamin.");
  if (p.anakKe != null && (!Number.isInteger(p.anakKe) || p.anakKe < 1 || p.anakKe > 20)) throw new RuleError("Anak ke- tidak valid.");
  const nilai = {
    namaLengkap, tempatLahir, tglLahir: p.tglLahir, jenisKelamin: p.jenisKelamin, agama: teks(p.agama), anakKe: p.anakKe ?? null,
    noAkta: teks(p.noAkta), namaAyah: teks(p.namaAyah), namaIbu: teks(p.namaIbu), pekerjaanAyah: teks(p.pekerjaanAyah),
    pekerjaanIbu: teks(p.pekerjaanIbu), hpAyah: p.hpAyah ? normalisasiHp(p.hpAyah) : null, hpIbu: p.hpIbu ? normalisasiHp(p.hpIbu) : null,
    alamat: p.alamat?.trim() || null, diisiOleh: u.id, updatedAt: new Date(),
  };
  await db.insert(biodataMurid).values({ muridId: m.id, ...nilai })
    .onConflictDoUpdate({ target: biodataMurid.muridId, set: nilai });
  await db.update(murid).set({ tglLahir: p.tglLahir, updatedAt: new Date() }).where(eq(murid.id, m.id));
  await audit(db, u, "simpan_biodata", "murid", m.id);
}

/** Rekap biodata semua murid aktif (admin). */
export async function rekapBiodata(db: DB, u: SessionUser) {
  butuhPeran(u, "admin");
  return db.select({
    muridId: murid.id, panggilan: murid.nama, sesi: sql<string | null>`(select string_agg(${kelas.nama}, ', ') from ${kelasMurid} join ${kelas} on ${kelas.id} = ${kelasMurid.kelasId} where ${kelasMurid.muridId} = ${murid.id})`,
    b: biodataMurid,
  }).from(murid).leftJoin(biodataMurid, eq(biodataMurid.muridId, murid.id))
    .where(and(eq(murid.cabangId, u.cabangId), eq(murid.aktif, true))).orderBy(asc(murid.nama));
}

// ---------- SPP per siswa ----------

/** Atur SPP bulanan khusus seorang anak (null = pakai nominal umum). */
export async function aturSppMurid(db: DB, u: SessionUser, muridId: number, jumlah: number | null) {
  butuhPeran(u, "admin");
  if (jumlah !== null && (!Number.isInteger(jumlah) || jumlah <= 0 || jumlah > 100_000_000)) throw new RuleError("Nominal SPP tidak valid.");
  const m = await getMurid(db, u, muridId);
  await db.update(murid).set({ sppBulanan: jumlah, updatedAt: new Date() }).where(eq(murid.id, m.id));
  await audit(db, u, "atur_spp_murid", "murid", m.id, { jumlah });
}

/** Ubah nominal satu tagihan yang belum lunas. */
export async function ubahNominalTagihan(db: DB, u: SessionUser, tagihanId: number, jumlah: number) {
  butuhPeran(u, "admin");
  if (!Number.isInteger(jumlah) || jumlah <= 0) throw new RuleError("Nominal tidak valid.");
  const t = await tagihanUntuk(db, u, tagihanId);
  await db.update(tagihan).set({ jumlah, updatedAt: new Date() }).where(eq(tagihan.id, t.id));
  await audit(db, u, "ubah_nominal_tagihan", "tagihan", t.id, { dari: t.jumlah, ke: jumlah });
}

/** Hapus tagihan yang belum dibayar (mis. salah buat). */
export async function hapusTagihan(db: DB, u: SessionUser, tagihanId: number) {
  butuhPeran(u, "admin");
  const t = await tagihanUntuk(db, u, tagihanId);
  if (t.status !== "belum") throw new RuleError(t.status === "lunas" ? "Tagihan ini sudah lunas. Batalkan lunas dulu, baru bisa dihapus." : "Ada bukti bayar yang menunggu. Cek buktinya dulu sebelum menghapus.");
  await db.delete(pembayaran).where(eq(pembayaran.tagihanId, t.id));
  await db.delete(tagihan).where(eq(tagihan.id, t.id));
  await audit(db, u, "hapus_tagihan", "tagihan", t.id);
}

// ---------- Level & modul: ubah, hapus, urutkan ----------

export async function ubahLevel(db: DB, u: SessionUser, id: number, p: { nama: string; mapel: string }) {
  butuhPeran(u, "admin");
  const nama = normalNama(p.nama), mapel = normalNama(p.mapel);
  if (!nama || !mapel) throw new RuleError("Nama level dan mata pelajaran wajib diisi.");
  const [lv] = await db.select().from(levels).where(and(eq(levels.id, id), eq(levels.cabangId, u.cabangId)));
  if (!lv) throw new AccessError("Level tidak ditemukan.");
  const semua = await daftarLevel(db, u);
  if (semua.some((l) => l.id !== id && l.nama.toLowerCase() === nama.toLowerCase())) throw new RuleError(`Level "${nama}" sudah ada.`);
  if (mapel !== lv.mapel) {
    // Anak yang sudah punya level di mapel tujuan akan bentrok.
    const anak = await db.select({ muridId: muridLevel.muridId }).from(muridLevel).where(eq(muridLevel.levelId, id));
    if (anak.length) {
      const bentrok = await db.select({ id: muridLevel.id }).from(muridLevel)
        .where(and(eq(muridLevel.mapel, mapel), inArray(muridLevel.muridId, anak.map((a) => a.muridId)))).limit(1);
      if (bentrok.length) throw new RuleError(`Ada murid di level ini yang sudah punya level ${mapel}. Pindahkan dulu.`);
      await db.update(muridLevel).set({ mapel, updatedAt: new Date() }).where(eq(muridLevel.levelId, id));
    }
  }
  await db.update(levels).set({ nama, mapel, updatedAt: new Date() }).where(eq(levels.id, id));
  await audit(db, u, "ubah_level", "levels", id, p);
}

export async function hapusLevel(db: DB, u: SessionUser, id: number) {
  butuhPeran(u, "admin");
  const [lv] = await db.select().from(levels).where(and(eq(levels.id, id), eq(levels.cabangId, u.cabangId)));
  if (!lv) throw new AccessError("Level tidak ditemukan.");
  const [dipakai] = await db.select({ id: muridLevel.id }).from(muridLevel).where(eq(muridLevel.levelId, id)).limit(1);
  if (dipakai) throw new RuleError("Masih ada murid di level ini. Pindahkan murid ke level lain dulu.");
  const mods = await db.select({ id: modul.id }).from(modul).where(eq(modul.levelId, id));
  if (mods.length) {
    const [selesai] = await db.select({ id: kemajuanModul.id }).from(kemajuanModul).where(inArray(kemajuanModul.modulId, mods.map((m) => m.id))).limit(1);
    if (selesai) throw new RuleError("Modul level ini sudah pernah diselesaikan murid, jadi tidak bisa dihapus.");
  }
  await db.update(kelas).set({ levelId: null }).where(eq(kelas.levelId, id));
  await db.update(murid).set({ levelId: null }).where(eq(murid.levelId, id));
  await db.update(tesNilai).set({ levelId: null }).where(eq(tesNilai.levelId, id));
  await db.delete(modul).where(eq(modul.levelId, id));
  await db.delete(levels).where(eq(levels.id, id));
  await audit(db, u, "hapus_level", "levels", id, { nama: lv.nama });
}

export async function ubahModul(db: DB, u: SessionUser, id: number, namaRaw: string) {
  butuhPeran(u, "admin");
  const nama = normalNama(namaRaw);
  if (!nama) throw new RuleError("Nama modul wajib diisi.");
  const r = await db.update(modul).set({ nama, updatedAt: new Date() })
    .where(and(eq(modul.id, id), eq(modul.cabangId, u.cabangId))).returning({ id: modul.id });
  if (!r.length) throw new AccessError("Modul tidak ditemukan.");
  await audit(db, u, "ubah_modul", "modul", id, { nama });
}

/** Geser modul naik/turun satu posisi dalam levelnya. */
export async function geserModul(db: DB, u: SessionUser, id: number, arah: "naik" | "turun") {
  butuhPeran(u, "admin");
  const [m] = await db.select().from(modul).where(and(eq(modul.id, id), eq(modul.cabangId, u.cabangId)));
  if (!m) throw new AccessError("Modul tidak ditemukan.");
  const semua = await db.select().from(modul).where(eq(modul.levelId, m.levelId)).orderBy(asc(modul.urutan), asc(modul.id));
  const i = semua.findIndex((x) => x.id === id), j = arah === "naik" ? i - 1 : i + 1;
  if (j < 0 || j >= semua.length) return;
  [semua[i], semua[j]] = [semua[j], semua[i]];
  for (const [k, x] of semua.entries()) if (x.urutan !== k + 1) await db.update(modul).set({ urutan: k + 1 }).where(eq(modul.id, x.id));
}

// ---------- Catatan pertemuan (Baca, Tulis, Hitung, Catatan) ----------

/** Semua level + modul cabang untuk pilihan silabus (guru & admin). */
export async function silabus(db: DB, u: SessionUser) {
  butuhPeran(u, "tutor", "admin");
  const [lv, mods] = await Promise.all([
    daftarLevel(db, u),
    db.select().from(modul).where(eq(modul.cabangId, u.cabangId)).orderBy(asc(modul.urutan), asc(modul.id)),
  ]);
  return lv.map((l) => ({ ...l, modul: mods.filter((m) => m.levelId === l.id) }));
}

/**
 * Simpan pertemuan: modul yang dipelajari per mapel ditandai selesai, level anak ikut
 * menyesuaikan modul yang dipilih (tidak perlu atur level dulu), lalu catatan untuk orang tua.
 */
export async function catatPertemuan(db: DB, u: SessionUser, p: { muridId: number; modulIds: number[]; catatan?: string | null }) {
  butuhPeran(u, "tutor", "admin");
  const m = await getMurid(db, u, p.muridId);
  const ids = [...new Set(p.modulIds.filter((x) => x > 0))];
  if (!ids.length && !p.catatan?.trim()) throw new RuleError("Pilih modul atau tulis catatan.");
  if (ids.length) {
    const mods = await db.select({ id: modul.id, levelId: modul.levelId, mapel: levels.mapel }).from(modul)
      .innerJoin(levels, eq(levels.id, modul.levelId)).where(and(inArray(modul.id, ids), eq(modul.cabangId, u.cabangId)));
    if (mods.length !== ids.length) throw new AccessError("Modul tidak ditemukan.");
    if (new Set(mods.map((x) => x.mapel)).size !== mods.length) throw new RuleError("Pilih satu modul per mata pelajaran.");
    const sekarang = await levelAnak(db, [m.id]);
    for (const x of mods) {
      if (!sekarang.some((s) => s.mapel === x.mapel && s.levelId === x.levelId)) await aturLevelAnak(db, u.cabangId, m.id, x.levelId);
      await db.insert(kemajuanModul).values({ cabangId: u.cabangId, muridId: m.id, modulId: x.id, tglSelesai: hariIni() }).onConflictDoNothing();
    }
  }
  if (p.catatan?.trim()) {
    await db.insert(catatanTutor).values({ cabangId: u.cabangId, muridId: m.id, tutorId: u.id, tanggal: hariIni(), isi: p.catatan.trim() });
  }
  await audit(db, u, "catat_pertemuan", "murid", m.id, { modul: ids });
}

// ---------- Kwitansi digital ----------

/** Data kwitansi untuk tagihan yang sudah lunas (ortu: anaknya sendiri; admin: semua). */
export async function dataKwitansi(db: DB, u: SessionUser, tagihanId: number) {
  if (u.role === "tutor") throw new AccessError("Tidak punya akses.");
  const t = await tagihanUntuk(db, u, tagihanId);
  if (t.status !== "lunas") throw new RuleError("Kwitansi tersedia setelah pembayaran lunas.");
  const [m] = await db.select({ nama: murid.nama }).from(murid).where(eq(murid.id, t.muridId));
  const [p] = await db.select({ metode: pembayaran.metode, tgl: pembayaran.diverifikasiAt, oleh: users.nama })
    .from(pembayaran).leftJoin(users, eq(users.id, pembayaran.diverifikasiOleh))
    .where(and(eq(pembayaran.tagihanId, t.id), eq(pembayaran.status, "disetujui")))
    .orderBy(desc(pembayaran.diverifikasiAt)).limit(1);
  const cab = await infoCabang(db, u);
  return {
    nomor: `RK/${t.periode.replace("-", "/")}/${String(t.id).padStart(4, "0")}`,
    murid: m?.nama ?? "-", periode: t.periode, jumlah: t.jumlah,
    tunai: p?.metode === "tunai", tanggal: p?.tgl ?? t.updatedAt, penerima: p?.oleh ?? null,
    bimbel: cab?.nama ?? "Rainbow Kids", alamat: cab?.alamat ?? null,
  };
}

/** Pasang foto profil anak (ortu untuk anaknya, admin untuk semua). Mengembalikan kunci foto lama. */
export async function simpanFotoAnak(db: DB, u: SessionUser, muridId: number, kunci: string) {
  butuhPeran(u, "ortu", "admin");
  const m = await getMurid(db, u, muridId);
  await db.update(murid).set({ fotoFile: kunci, updatedAt: new Date() }).where(eq(murid.id, m.id));
  await audit(db, u, "foto_anak", "murid", m.id);
  return m.fotoFile;
}

/** Ganti nama akun guru/admin (nama dipakai saat masuk dan di semua halaman). */
export async function ubahNamaAkun(db: DB, u: SessionUser, userId: number, namaBaru: string, hpBaru?: string) {
  butuhPeran(u, "admin");
  const nama = normalNama(namaBaru);
  if (!nama) throw new RuleError("Nama wajib diisi.");
  const [a] = await db.select().from(users).where(and(eq(users.id, userId), eq(users.cabangId, u.cabangId)));
  if (!a) throw new AccessError("Akun tidak ditemukan.");
  if (a.role === "ortu") throw new RuleError("Nama akun anak diubah lewat Data murid.");
  const [sama] = await db.select({ id: users.id }).from(users)
    .where(and(eq(users.cabangId, u.cabangId), sql`lower(${users.nama}) = lower(${nama})`, sql`${users.id} <> ${a.id}`));
  if (sama) throw new RuleError(`Nama "${nama}" sudah dipakai akun lain.`);
  const set: Partial<typeof users.$inferInsert> = { nama, updatedAt: new Date() };
  if (hpBaru !== undefined) {
    const hp = normalisasiHp(hpBaru) || null;
    if (hp && hp.length < 9) throw new RuleError("Nomor HP tidak valid.");
    if (hp) {
      const [dipakai] = await db.select({ id: users.id }).from(users).where(and(eq(users.hp, hp), sql`${users.id} <> ${a.id}`));
      if (dipakai) throw new RuleError(`Nomor HP ${hp} sudah dipakai akun lain.`);
    }
    set.hp = hp; set.whatsapp = hp;
  }
  await db.update(users).set(set).where(eq(users.id, a.id));
  await audit(db, u, "ubah_nama_akun", "users", a.id, { dari: a.nama, ke: nama });
}

/** Batalkan status lunas (salah tandai/salah nominal): tagihan kembali "belum bayar". */
export async function batalLunas(db: DB, u: SessionUser, tagihanId: number) {
  butuhPeran(u, "admin");
  const t = await tagihanUntuk(db, u, tagihanId);
  if (t.status !== "lunas") throw new RuleError("Tagihan ini belum lunas.");
  await db.update(pembayaran).set({ status: "ditolak", catatan: "Lunas dibatalkan admin", updatedAt: new Date() })
    .where(and(eq(pembayaran.tagihanId, t.id), eq(pembayaran.status, "disetujui")));
  await db.update(tagihan).set({ status: "belum", updatedAt: new Date() }).where(eq(tagihan.id, t.id));
  await audit(db, u, "batal_lunas", "tagihan", t.id);
}

/** Hapus permanen murid yang tercatat dobel (belum punya absen, nilai, modul, izin, catatan, atau pembayaran). */
export async function hapusMurid(db: DB, u: SessionUser, id: number) {
  butuhPeran(u, "admin");
  const m = await getMurid(db, u, id);
  const ada = async (t: typeof absensi | typeof tesNilai | typeof kemajuanModul | typeof pengajuanIzin | typeof catatanTutor) =>
    (await db.select({ n: sql<number>`count(*)` }).from(t).where(eq(t.muridId, m.id)))[0].n > 0;
  for (const t of [absensi, tesNilai, kemajuanModul, pengajuanIzin, catatanTutor]) {
    if (await ada(t)) throw new RuleError(`${m.nama} sudah punya data belajar. Pakai Arsipkan saja agar riwayatnya aman.`);
  }
  const tg = await db.select({ id: tagihan.id, status: tagihan.status }).from(tagihan).where(eq(tagihan.muridId, m.id));
  if (tg.some((t) => t.status !== "belum")) throw new RuleError(`${m.nama} sudah punya pembayaran SPP. Pakai Arsipkan saja.`);
  if (tg.length) {
    await db.delete(pembayaran).where(inArray(pembayaran.tagihanId, tg.map((t) => t.id)));
    await db.delete(tagihan).where(eq(tagihan.muridId, m.id));
  }
  await db.delete(kelasMurid).where(eq(kelasMurid.muridId, m.id));
  await db.delete(murid).where(eq(murid.id, m.id));
  const [lain] = await db.select({ id: murid.id }).from(murid).where(eq(murid.ortuId, m.ortuId)).limit(1);
  if (!lain) await db.update(users).set({ aktif: false, updatedAt: new Date() }).where(eq(users.id, m.ortuId));
  await audit(db, u, "hapus_murid", "murid", m.id, { nama: m.nama });
  return { nama: m.nama, fotoFile: m.fotoFile };
}

/**
 * Gabungkan murid dobel ke murid asli: semua riwayat dipindah ke murid asli, lalu murid dobel dihapus.
 * Bila keduanya punya data yang sama (mis. absen di tanggal yang sama), data murid asli yang dipakai.
 */
export async function gabungMurid(db: DB, u: SessionUser, dariId: number, keId: number) {
  butuhPeran(u, "admin");
  if (dariId === keId) throw new RuleError("Pilih murid lain sebagai tujuan.");
  const dari = await getMurid(db, u, dariId);
  const ke = await getMurid(db, u, keId);
  const pindah = async (tabel: string, kunci: string[]) => {
    const bentrok = kunci[0] === "*"
      ? sql.raw(` and not exists (select 1 from ${tabel} x where x.murid_id = ${ke.id})`)
      : kunci.length
      ? sql.raw(` and not exists (select 1 from ${tabel} x where x.murid_id = ${ke.id} and ${kunci.map((k) => `x.${k} = ${tabel}.${k}`).join(" and ")})`)
      : sql.raw("");
    await db.execute(sql`update ${sql.raw(tabel)} set murid_id = ${ke.id} where murid_id = ${dari.id}${bentrok}`);
    await db.execute(sql`delete from ${sql.raw(tabel)} where murid_id = ${dari.id}`);
  };
  await pindah("absensi", ["kelas_id", "tanggal"]);
  await pindah("kemajuan_modul", ["modul_id"]);
  await pindah("tes_nilai", []);
  await pindah("pengajuan_izin", []);
  await pindah("catatan_tutor", []);
  await pindah("kelas_murid", ["kelas_id"]);
  await pindah("murid_level", ["mapel"]);
  await pindah("biodata_murid", ["*"]);
  await pindah("jadwal_murid", ["*"]);
  // Tagihan: pindahkan yang periodenya belum ada di murid asli; sisanya dihapus beserta pembayarannya.
  await db.execute(sql`update tagihan set murid_id = ${ke.id} where murid_id = ${dari.id}
    and not exists (select 1 from tagihan x where x.murid_id = ${ke.id} and x.periode = tagihan.periode)`);
  await db.execute(sql`delete from pembayaran where tagihan_id in (select id from tagihan where murid_id = ${dari.id})`);
  await db.execute(sql`delete from tagihan where murid_id = ${dari.id}`);
  if (!ke.fotoFile && dari.fotoFile) await db.update(murid).set({ fotoFile: dari.fotoFile }).where(eq(murid.id, ke.id));
  await db.delete(murid).where(eq(murid.id, dari.id));
  const [lain] = await db.select({ id: murid.id }).from(murid).where(eq(murid.ortuId, dari.ortuId)).limit(1);
  if (!lain) await db.update(users).set({ aktif: false, updatedAt: new Date() }).where(eq(users.id, dari.ortuId));
  await audit(db, u, "gabung_murid", "murid", ke.id, { dari: dari.nama, dariId: dari.id });
  return { dari: dari.nama, ke: ke.nama, fotoFile: ke.fotoFile ? dari.fotoFile : null };
}

// ---------- Koreksi data (ubah / hapus) ----------

/** Nonaktifkan atau aktifkan lagi akun guru/admin. Riwayat yang pernah ia catat tetap tersimpan. */
export async function aturAktifAkun(db: DB, u: SessionUser, userId: number, aktif: boolean) {
  butuhPeran(u, "admin");
  const [a] = await db.select().from(users).where(and(eq(users.id, userId), eq(users.cabangId, u.cabangId)));
  if (!a) throw new AccessError("Akun tidak ditemukan.");
  if (a.role === "ortu") throw new RuleError("Akun anak diatur lewat menu Murid.");
  if (!aktif) {
    if (a.id === u.id) throw new RuleError("Akun yang sedang dipakai tidak bisa dihapus.");
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(kelas).where(eq(kelas.tutorId, a.id));
    if (n) throw new RuleError(`${a.nama} masih memegang ${n} sesi. Ganti gurunya di menu Sesi dulu.`);
  }
  await db.update(users).set({ aktif, sesiVersi: sql`${users.sesiVersi} + 1` as unknown as number, updatedAt: new Date() }).where(eq(users.id, a.id));
  await audit(db, u, aktif ? "aktifkan_akun" : "nonaktifkan_akun", "users", a.id, { nama: a.nama });
  return a.nama;
}

/** Ganti nama murid. Nama ini dipakai orang tua untuk masuk. */
export async function ubahNamaMurid(db: DB, u: SessionUser, id: number, namaBaru: string) {
  butuhPeran(u, "admin");
  const m = await getMurid(db, u, id);
  const nama = normalNama(namaBaru);
  if (!nama) throw new RuleError("Nama murid wajib diisi.");
  if (nama.toLowerCase() !== m.nama.toLowerCase() && (await namaAnakDipakai(db, u.cabangId, nama))) {
    throw new RuleError(`Nama "${nama}" sudah dipakai murid lain. Tambahkan inisial agar berbeda.`);
  }
  await db.update(murid).set({ nama, updatedAt: new Date() }).where(eq(murid.id, m.id));
  await db.update(users).set({ nama: `Orang tua ${nama}`, updatedAt: new Date() })
    .where(and(eq(users.id, m.ortuId), eq(users.nama, `Orang tua ${m.nama}`)));
  await audit(db, u, "ubah_nama_murid", "murid", m.id, { dari: m.nama, ke: nama });
  return nama;
}

export async function listMuridArsip(db: DB, u: SessionUser) {
  butuhPeran(u, "admin");
  return db.select({ id: murid.id, nama: murid.nama }).from(murid)
    .where(and(eq(murid.cabangId, u.cabangId), eq(murid.aktif, false))).orderBy(asc(murid.nama));
}

export async function pulihkanMurid(db: DB, u: SessionUser, id: number) {
  butuhPeran(u, "admin");
  const m = await getMurid(db, u, id);
  if (m.aktif) throw new RuleError(`${m.nama} masih aktif.`);
  if (await namaAnakDipakai(db, u.cabangId, m.nama)) throw new RuleError(`Sudah ada murid aktif bernama ${m.nama}. Ganti nama yang aktif dulu.`);
  await db.update(murid).set({ aktif: true, updatedAt: new Date() }).where(eq(murid.id, m.id));
  await db.update(users).set({ aktif: true, updatedAt: new Date() }).where(eq(users.id, m.ortuId));
  await audit(db, u, "pulihkan_murid", "murid", m.id);
  return m.nama;
}

/** Absensi yang sudah tersimpan di satu tanggal: muridId -> status. */
export async function absensiTanggal(db: DB, u: SessionUser, kelasId: number, tanggal: string) {
  await kelasKelolaan(db, u, kelasId);
  const r = await db.select({ muridId: absensi.muridId, status: absensi.status }).from(absensi)
    .where(and(eq(absensi.kelasId, kelasId), eq(absensi.tanggal, tanggal)));
  return new Map(r.map((x) => [x.muridId, x.status]));
}

export async function hapusAbsensi(db: DB, u: SessionUser, kelasId: number, tanggal: string) {
  await kelasKelolaan(db, u, kelasId);
  const r = await db.delete(absensi).where(and(eq(absensi.kelasId, kelasId), eq(absensi.tanggal, tanggal))).returning({ id: absensi.id });
  if (!r.length) throw new RuleError("Belum ada absensi di tanggal ini.");
  await audit(db, u, "hapus_absensi", "kelas", kelasId, { tanggal, jumlah: r.length });
}

async function nilaiKelolaan(db: DB, u: SessionUser, id: number) {
  butuhPeran(u, "tutor", "admin");
  const [n] = await db.select().from(tesNilai).where(and(eq(tesNilai.id, id), eq(tesNilai.cabangId, u.cabangId)));
  if (!n) throw new AccessError("Nilai tidak ditemukan.");
  await getMurid(db, u, n.muridId);
  return n;
}

export async function ubahNilai(db: DB, u: SessionUser, id: number, p: { judul: string; nilai: number }) {
  const n = await nilaiKelolaan(db, u, id);
  if (!Number.isInteger(p.nilai) || p.nilai < 0 || p.nilai > 100) throw new RuleError("Nilai harus 0-100.");
  await db.update(tesNilai).set({ judul: p.judul.trim() || n.judul, nilai: p.nilai, updatedAt: new Date() }).where(eq(tesNilai.id, id));
  await audit(db, u, "ubah_nilai", "tes_nilai", id, { dari: n.nilai, ke: p.nilai });
}

export async function hapusNilai(db: DB, u: SessionUser, id: number) {
  const n = await nilaiKelolaan(db, u, id);
  await db.delete(tesNilai).where(eq(tesNilai.id, id));
  await audit(db, u, "hapus_nilai", "tes_nilai", id, { muridId: n.muridId, judul: n.judul, nilai: n.nilai });
}

async function catatanKelolaan(db: DB, u: SessionUser, id: number) {
  butuhPeran(u, "tutor", "admin");
  const [c] = await db.select().from(catatanTutor).where(and(eq(catatanTutor.id, id), eq(catatanTutor.cabangId, u.cabangId)));
  if (!c) throw new AccessError("Catatan tidak ditemukan.");
  if (u.role === "tutor" && c.tutorId !== u.id) throw new AccessError("Hanya penulis atau admin yang bisa mengubah catatan ini.");
  return c;
}

export async function ubahCatatan(db: DB, u: SessionUser, id: number, isi: string) {
  await catatanKelolaan(db, u, id);
  if (!isi.trim()) throw new RuleError("Catatan tidak boleh kosong.");
  await db.update(catatanTutor).set({ isi: isi.trim(), updatedAt: new Date() }).where(eq(catatanTutor.id, id));
  await audit(db, u, "ubah_catatan", "catatan_tutor", id);
}

export async function hapusCatatan(db: DB, u: SessionUser, id: number) {
  const c = await catatanKelolaan(db, u, id);
  await db.delete(catatanTutor).where(eq(catatanTutor.id, id));
  await audit(db, u, "hapus_catatan", "catatan_tutor", id, { muridId: c.muridId, isi: c.isi });
}

/** Batalkan tanda selesai sebuah modul (salah pilih). */
export async function batalModul(db: DB, u: SessionUser, muridId: number, modulId: number) {
  butuhPeran(u, "tutor", "admin");
  const m = await getMurid(db, u, muridId);
  await db.delete(kemajuanModul).where(and(eq(kemajuanModul.muridId, m.id), eq(kemajuanModul.modulId, modulId)));
  await audit(db, u, "batal_modul", "murid", m.id, { modulId });
}

async function pengumumanKelolaan(db: DB, u: SessionUser, id: number) {
  butuhPeran(u, "tutor", "admin");
  const [p] = await db.select().from(pengumuman).where(and(eq(pengumuman.id, id), eq(pengumuman.cabangId, u.cabangId)));
  if (!p) throw new AccessError("Pengumuman tidak ditemukan.");
  if (u.role === "tutor" && p.pembuatId !== u.id) throw new AccessError("Hanya pembuat atau admin yang bisa mengubah pengumuman ini.");
  return p;
}

export async function ubahPengumuman(db: DB, u: SessionUser, id: number, p: { judul: string; isi: string }) {
  await pengumumanKelolaan(db, u, id);
  if (!p.judul.trim() || !p.isi.trim()) throw new RuleError("Judul dan isi wajib diisi.");
  await db.update(pengumuman).set({ judul: p.judul.trim(), isi: p.isi.trim(), updatedAt: new Date() }).where(eq(pengumuman.id, id));
  await audit(db, u, "ubah_pengumuman", "pengumuman", id);
}

export async function hapusPengumuman(db: DB, u: SessionUser, id: number) {
  const p = await pengumumanKelolaan(db, u, id);
  await db.delete(pengumumanDibaca).where(eq(pengumumanDibaca.pengumumanId, id));
  await db.delete(pengumuman).where(eq(pengumuman.id, id));
  await audit(db, u, "hapus_pengumuman", "pengumuman", id, { judul: p.judul });
}

export async function ubahKegiatan(db: DB, u: SessionUser, id: number, p: { judul: string; tanggal: string; jam: string | null; deskripsi: string | null }) {
  butuhPeran(u, "tutor", "admin");
  const [k] = await db.select().from(kegiatan).where(and(eq(kegiatan.id, id), eq(kegiatan.cabangId, u.cabangId)));
  if (!k) throw new AccessError("Kegiatan tidak ditemukan.");
  if (u.role === "tutor" && k.pembuatId !== u.id) throw new AccessError("Hanya pembuat atau admin yang bisa mengubah.");
  const judul = normalNama(p.judul);
  if (!judul) throw new RuleError("Judul kegiatan wajib diisi.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.tanggal)) throw new RuleError("Pilih tanggal kegiatan.");
  if (p.jam && !JAM.test(p.jam)) throw new RuleError("Jam harus format JJ:MM.");
  await db.update(kegiatan).set({ judul, tanggal: p.tanggal, jam: p.jam, deskripsi: p.deskripsi, updatedAt: new Date() }).where(eq(kegiatan.id, id));
  await audit(db, u, "ubah_kegiatan", "kegiatan", id);
}

export async function ubahKeteranganFoto(db: DB, u: SessionUser, id: number, keterangan: string) {
  butuhPeran(u, "tutor", "admin");
  const [f] = await db.select().from(galeriFoto).where(and(eq(galeriFoto.id, id), eq(galeriFoto.cabangId, u.cabangId)));
  if (!f) throw new AccessError("Foto tidak ditemukan.");
  if (u.role === "tutor" && f.pembuatId !== u.id) throw new AccessError("Hanya pengunggah atau admin yang bisa mengubah.");
  await db.update(galeriFoto).set({ keterangan: keterangan.trim() || null }).where(eq(galeriFoto.id, id));
  await audit(db, u, "ubah_foto", "galeri_foto", id);
}

/** Orang tua membatalkan pengajuan yang belum diputuskan guru. */
export async function batalIzin(db: DB, u: SessionUser, id: number) {
  butuhPeran(u, "ortu");
  const [p] = await db.select().from(pengajuanIzin).where(and(eq(pengajuanIzin.id, id), eq(pengajuanIzin.cabangId, u.cabangId)));
  if (!p) throw new AccessError("Pengajuan tidak ditemukan.");
  await getMurid(db, u, p.muridId);
  const r = await db.delete(pengajuanIzin).where(and(eq(pengajuanIzin.id, id), eq(pengajuanIzin.status, "menunggu"))).returning({ id: pengajuanIzin.id });
  if (!r.length) throw new RuleError("Pengajuan sudah diputuskan guru, tidak bisa dibatalkan.");
  await audit(db, u, "batal_izin", "pengajuan_izin", id);
}

// ---------- Pembukuan ----------

export const KATEGORI_KAS = {
  keluar: ["Gaji guru", "Sewa tempat", "Listrik, air, internet", "Buku dan alat belajar", "Perlengkapan", "Konsumsi", "Acara", "Lain-lain"],
  masuk: ["Pendaftaran", "Penjualan buku", "Seragam", "Donasi", "Lain-lain"],
} as const;
export type JenisKas = keyof typeof KATEGORI_KAS;
type IsiKas = { jenis: string; kategori: string; keterangan?: string; jumlah: number; tanggal: string };

/** Pembukuan satu bulan (YYYY-MM). SPP masuk di bulan pembayarannya disetujui, bukan bulan tagihannya. */
export async function pembukuan(db: DB, u: SessionUser, bulan: string) {
  butuhPeran(u, "admin");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(bulan)) throw new RuleError("Bulan tidak valid.");
  const awal = `${bulan}-01`, akhir = awalBulanBerikut(bulan);
  const wib = (t: string) => new Date(`${t}T00:00:00+07:00`);
  const [catatan, bayar] = await Promise.all([
    db.select({ id: kas.id, jenis: kas.jenis, kategori: kas.kategori, keterangan: kas.keterangan, jumlah: kas.jumlah, tanggal: kas.tanggal })
      .from(kas).where(and(eq(kas.cabangId, u.cabangId), gte(kas.tanggal, awal), lt(kas.tanggal, akhir))).orderBy(desc(kas.tanggal), desc(kas.id)),
    db.select({ tagihanId: tagihan.id, murid: murid.nama, periode: tagihan.periode, jumlah: tagihan.jumlah, pada: pembayaran.diverifikasiAt })
      .from(pembayaran).innerJoin(tagihan, eq(tagihan.id, pembayaran.tagihanId)).innerJoin(murid, eq(murid.id, tagihan.muridId))
      .where(and(eq(pembayaran.cabangId, u.cabangId), eq(pembayaran.status, "disetujui"), eq(tagihan.status, "lunas"),
        gte(pembayaran.diverifikasiAt, wib(awal)), lt(pembayaran.diverifikasiAt, wib(akhir)),
        // Satu tagihan dihitung sekali walau ada dua pembayaran yang disetujui.
        sql`not exists (select 1 from pembayaran p2 where p2.tagihan_id = ${pembayaran.tagihanId} and p2.status = 'disetujui' and p2.id < ${pembayaran.id})`))
      .orderBy(asc(pembayaran.diverifikasiAt)),
  ]);
  const jumlah = (x: { jumlah: number }[]) => x.reduce((n, r) => n + r.jumlah, 0);
  const spp = bayar.map((b) => ({ ...b, tanggal: b.pada!.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }) }));
  const totalSpp = jumlah(spp), masukLain = jumlah(catatan.filter((c) => c.jenis === "masuk")), keluar = jumlah(catatan.filter((c) => c.jenis === "keluar"));
  return { catatan, spp, totalSpp, masukLain, masuk: totalSpp + masukLain, keluar, sisa: totalSpp + masukLain - keluar };
}

function cekKas(p: IsiKas) {
  if (p.jenis !== "masuk" && p.jenis !== "keluar") throw new RuleError("Pilih jenis catatan dulu.");
  if (!(KATEGORI_KAS[p.jenis] as readonly string[]).includes(p.kategori)) throw new RuleError("Pilih jenis catatan dulu.");
  if (!Number.isInteger(p.jumlah) || p.jumlah <= 0 || p.jumlah > 2_000_000_000) throw new RuleError("Isi nominal dengan angka, misalnya 150000.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.tanggal) || Number.isNaN(Date.parse(p.tanggal))) throw new RuleError("Tanggal tidak valid.");
  return { jenis: p.jenis, kategori: p.kategori, keterangan: p.keterangan?.trim().slice(0, 200) || null, jumlah: p.jumlah, tanggal: p.tanggal };
}

export async function catatKas(db: DB, u: SessionUser, p: IsiKas) {
  butuhPeran(u, "admin");
  const isi = cekKas(p);
  const [r] = await db.insert(kas).values({ ...isi, cabangId: u.cabangId, dicatatOleh: u.id }).returning({ id: kas.id });
  await audit(db, u, "catat_kas", "kas", r.id, isi);
  return r.id;
}

export async function ubahKas(db: DB, u: SessionUser, id: number, p: IsiKas) {
  butuhPeran(u, "admin");
  const isi = cekKas(p);
  const r = await db.update(kas).set({ ...isi, updatedAt: new Date() }).where(and(eq(kas.id, id), eq(kas.cabangId, u.cabangId))).returning({ id: kas.id });
  if (!r.length) throw new AccessError("Catatan tidak ditemukan.");
  await audit(db, u, "ubah_kas", "kas", id, isi);
}

export async function hapusKas(db: DB, u: SessionUser, id: number) {
  butuhPeran(u, "admin");
  const [r] = await db.delete(kas).where(and(eq(kas.id, id), eq(kas.cabangId, u.cabangId))).returning();
  if (!r) throw new AccessError("Catatan tidak ditemukan.");
  await audit(db, u, "hapus_kas", "kas", id, r);
}
