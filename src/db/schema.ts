import {
  pgTable, pgEnum, serial, integer, text, boolean, date, timestamp, jsonb, unique, index
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["ortu", "tutor", "admin"]);
export const absensiStatus = pgEnum("absensi_status", ["hadir", "izin", "sakit", "alfa"]);
export const izinJenis = pgEnum("izin_jenis", ["izin", "sakit"]);
export const izinStatus = pgEnum("izin_status", ["menunggu", "disetujui", "ditolak"]);
export const tagihanStatus = pgEnum("tagihan_status", ["belum", "menunggu", "lunas"]);
export const bayarStatus = pgEnum("bayar_status", ["menunggu", "disetujui", "ditolak"]);

const stamps = {
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
};

export const cabang = pgTable("cabang", {
  id: serial("id").primaryKey(),
  nama: text("nama").notNull(),
  alamat: text("alamat"),
  whatsapp: text("whatsapp"),
  /** Kunci berkas gambar QRIS di penyimpanan (bukan URL publik). */
  qrisUrl: text("qris_url"),
  /** Rekening transfer SPP (diisi admin di Pengaturan). */
  bankNama: text("bank_nama"),
  bankNorek: text("bank_norek"),
  bankAtasNama: text("bank_atas_nama"),
  /** PIN cadangan pemilik untuk masuk "mode cek" ke akun ortu/guru; null = 67890. */
  pinCadanganHash: text("pin_cadangan_hash"),
  ...stamps,
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  role: roleEnum("role").notNull(),
  nama: text("nama").notNull(),
  hp: text("hp").unique(),
  whatsapp: text("whatsapp"),
  /** null = masih PIN bawaan (123456). */
  pinHash: text("pin_hash"),
  /** PIN cadangan; null = cadangan bawaan (67890). Diatur admin. */
  pinCadanganHash: text("pin_cadangan_hash"),
  wajibGantiPin: boolean("wajib_ganti_pin").default(true).notNull(),
  /** Naik setiap PIN direset/diganti admin: semua sesi lama di HP lain otomatis keluar. */
  sesiVersi: integer("sesi_versi").default(0).notNull(),
  kodeAktivasi: text("kode_aktivasi"),
  kodeBerlakuSampai: timestamp("kode_berlaku_sampai"),
  gagalLogin: integer("gagal_login").default(0).notNull(),
  terkunciSampai: timestamp("terkunci_sampai"),
  aktif: boolean("aktif").default(true).notNull(),
  ...stamps,
});

export const levels = pgTable("levels", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  /** Mata pelajaran: Baca, Tulis, Hitung (atau lainnya). Setiap mapel punya urutan level sendiri. */
  mapel: text("mapel").default("Umum").notNull(),
  nama: text("nama").notNull(),
  urutan: integer("urutan").notNull(),
  nilaiMin: integer("nilai_min").default(75).notNull(),
  hadirMin: integer("hadir_min").default(80).notNull(),
  ...stamps,
});

export const modul = pgTable("modul", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  levelId: integer("level_id").notNull().references(() => levels.id),
  nama: text("nama").notNull(),
  urutan: integer("urutan").notNull(),
  ...stamps,
});

export const kelas = pgTable("kelas", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  nama: text("nama").notNull(),
  tutorId: integer("tutor_id").notNull().references(() => users.id),
  levelId: integer("level_id").references(() => levels.id),
  ...stamps,
});

export const murid = pgTable("murid", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  nama: text("nama").notNull(),
  tglLahir: date("tgl_lahir"),
  ortuId: integer("ortu_id").notNull().references(() => users.id),
  levelId: integer("level_id").references(() => levels.id),
  /** SPP bulanan khusus anak ini (rupiah); null = pakai nominal umum saat buat tagihan. */
  sppBulanan: integer("spp_bulanan"),
  /** Kunci file foto profil anak di penyimpanan (null = belum ada foto). */
  fotoFile: text("foto_file"),
  aktif: boolean("aktif").default(true).notNull(),
  ...stamps,
});

export const kelasMurid = pgTable("kelas_murid", {
  id: serial("id").primaryKey(),
  kelasId: integer("kelas_id").notNull().references(() => kelas.id),
  muridId: integer("murid_id").notNull().references(() => murid.id),
}, (t) => [unique().on(t.kelasId, t.muridId)]);

export const jadwal = pgTable("jadwal", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  kelasId: integer("kelas_id").notNull().references(() => kelas.id),
  hari: integer("hari").notNull(), // 1=Senin ... 7=Minggu
  jamMulai: text("jam_mulai").notNull(),
  jamSelesai: text("jam_selesai").notNull(),
  ...stamps,
});

/** Jadwal khusus seorang anak. Bila ada isinya, jadwal sesi tidak dipakai untuk anak itu. */
export const jadwalKhusus = pgTable("jadwal_murid", {
  id: serial("id").primaryKey(),
  muridId: integer("murid_id").notNull().references(() => murid.id, { onDelete: "cascade" }),
  hari: integer("hari").notNull(), // 1=Senin ... 7=Minggu
  jamMulai: text("jam_mulai").notNull(),
  jamSelesai: text("jam_selesai").notNull(),
  ...stamps,
}, (t) => [index().on(t.muridId)]);

export const kemajuanModul = pgTable("kemajuan_modul", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  muridId: integer("murid_id").notNull().references(() => murid.id),
  modulId: integer("modul_id").notNull().references(() => modul.id),
  tglSelesai: date("tgl_selesai").notNull(),
  ...stamps,
}, (t) => [unique().on(t.muridId, t.modulId)]);

export const tesNilai = pgTable("tes_nilai", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  muridId: integer("murid_id").notNull().references(() => murid.id),
  levelId: integer("level_id").references(() => levels.id),
  judul: text("judul").notNull(),
  tanggal: date("tanggal").notNull(),
  nilai: integer("nilai").notNull(),
  dicatatOleh: integer("dicatat_oleh").notNull().references(() => users.id),
  ...stamps,
});

export const absensi = pgTable("absensi", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  muridId: integer("murid_id").notNull().references(() => murid.id),
  kelasId: integer("kelas_id").notNull().references(() => kelas.id),
  tanggal: date("tanggal").notNull(),
  status: absensiStatus("status").notNull(),
  dicatatOleh: integer("dicatat_oleh").notNull().references(() => users.id),
  ...stamps,
}, (t) => [unique().on(t.muridId, t.kelasId, t.tanggal)]);

export const pengajuanIzin = pgTable("pengajuan_izin", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  muridId: integer("murid_id").notNull().references(() => murid.id),
  kelasId: integer("kelas_id").notNull().references(() => kelas.id),
  tanggal: date("tanggal").notNull(),
  jenis: izinJenis("jenis").notNull(),
  alasan: text("alasan").notNull(),
  status: izinStatus("status").default("menunggu").notNull(),
  diajukanOleh: integer("diajukan_oleh").notNull().references(() => users.id),
  diputuskanOleh: integer("diputuskan_oleh").references(() => users.id),
  diputuskanAt: timestamp("diputuskan_at"),
  ...stamps,
});

export const catatanTutor = pgTable("catatan_tutor", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  muridId: integer("murid_id").notNull().references(() => murid.id),
  tutorId: integer("tutor_id").notNull().references(() => users.id),
  tanggal: date("tanggal").notNull(),
  isi: text("isi").notNull(),
  ...stamps,
});

export const tagihan = pgTable("tagihan", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  muridId: integer("murid_id").notNull().references(() => murid.id),
  periode: text("periode").notNull(), // YYYY-MM
  jumlah: integer("jumlah").notNull(),
  jatuhTempo: date("jatuh_tempo").notNull(),
  status: tagihanStatus("status").default("belum").notNull(),
  ...stamps,
}, (t) => [unique().on(t.muridId, t.periode)]);

export const pembayaran = pgTable("pembayaran", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  tagihanId: integer("tagihan_id").notNull().references(() => tagihan.id),
  metode: text("metode").notNull(), // qris | tunai
  buktiFile: text("bukti_file"),
  status: bayarStatus("status").default("menunggu").notNull(),
  catatan: text("catatan"),
  diverifikasiOleh: integer("diverifikasi_oleh").references(() => users.id),
  diverifikasiAt: timestamp("diverifikasi_at"),
  ...stamps,
});

/** Pembukuan: uang keluar dan pemasukan di luar SPP. SPP lunas dihitung dari tabel pembayaran, tidak dicatat ulang di sini. */
export const kas = pgTable("kas", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  jenis: text("jenis").notNull(), // masuk | keluar
  kategori: text("kategori").notNull(),
  keterangan: text("keterangan"),
  jumlah: integer("jumlah").notNull(),
  tanggal: date("tanggal").notNull(),
  dicatatOleh: integer("dicatat_oleh").notNull().references(() => users.id),
  ...stamps,
}, (t) => [index().on(t.cabangId, t.tanggal)]);

export const pengumuman = pgTable("pengumuman", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  judul: text("judul").notNull(),
  isi: text("isi").notNull(),
  kelasId: integer("kelas_id").references(() => kelas.id), // null = semua ortu
  pembuatId: integer("pembuat_id").notNull().references(() => users.id),
  ...stamps,
});

export const pengumumanDibaca = pgTable("pengumuman_dibaca", {
  id: serial("id").primaryKey(),
  pengumumanId: integer("pengumuman_id").notNull().references(() => pengumuman.id),
  userId: integer("user_id").notNull().references(() => users.id),
}, (t) => [unique().on(t.pengumumanId, t.userId)]);

export const logAudit = pgTable("log_audit", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  userId: integer("user_id").references(() => users.id),
  aksi: text("aksi").notNull(),
  entitas: text("entitas").notNull(),
  entitasId: integer("entitas_id"),
  detail: jsonb("detail"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const jenisKegiatan = pgEnum("jenis_kegiatan", ["harian", "acara"]);

/** Activity Time: kegiatan harian dan acara bimbel. kelasId null = untuk semua kelas. */
export const kegiatan = pgTable("kegiatan", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  judul: text("judul").notNull(),
  jenis: jenisKegiatan("jenis").notNull(),
  tanggal: date("tanggal").notNull(),
  jam: text("jam"),
  deskripsi: text("deskripsi"),
  kelasId: integer("kelas_id").references(() => kelas.id),
  pembuatId: integer("pembuat_id").notNull().references(() => users.id),
  ...stamps,
});

/** Galeri kegiatan: foto disimpan privat, hanya bisa dilihat pengguna yang sudah masuk. */
export const galeriFoto = pgTable("galeri_foto", {
  id: serial("id").primaryKey(),
  cabangId: integer("cabang_id").notNull().references(() => cabang.id),
  kegiatanId: integer("kegiatan_id").references(() => kegiatan.id, { onDelete: "set null" }),
  fileKey: text("file_key").notNull(),
  /** foto | video */
  jenis: text("jenis").default("foto").notNull(),
  keterangan: text("keterangan"),
  pembuatId: integer("pembuat_id").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Langganan notifikasi push (Web Push) per perangkat. */
export const pushLangganan = pgTable("push_langganan", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Level anak per mata pelajaran (satu level aktif untuk tiap mapel). */
export const muridLevel = pgTable("murid_level", {
  id: serial("id").primaryKey(),
  muridId: integer("murid_id").notNull().references(() => murid.id, { onDelete: "cascade" }),
  mapel: text("mapel").notNull(),
  levelId: integer("level_id").notNull().references(() => levels.id),
  ...stamps,
}, (t) => [unique().on(t.muridId, t.mapel)]);

/** Biodata anak sesuai akta kelahiran, diisi orang tua; dilihat & direkap admin. */
export const biodataMurid = pgTable("biodata_murid", {
  id: serial("id").primaryKey(),
  muridId: integer("murid_id").notNull().unique().references(() => murid.id, { onDelete: "cascade" }),
  namaLengkap: text("nama_lengkap").notNull(),
  tempatLahir: text("tempat_lahir").notNull(),
  tglLahir: date("tgl_lahir").notNull(),
  jenisKelamin: text("jenis_kelamin").notNull(), // L | P
  agama: text("agama"),
  anakKe: integer("anak_ke"),
  noAkta: text("no_akta"),
  namaAyah: text("nama_ayah"),
  namaIbu: text("nama_ibu"),
  pekerjaanAyah: text("pekerjaan_ayah"),
  pekerjaanIbu: text("pekerjaan_ibu"),
  hpAyah: text("hp_ayah"),
  hpIbu: text("hp_ibu"),
  alamat: text("alamat"),
  sekolah: text("sekolah"),
  diisiOleh: integer("diisi_oleh").references(() => users.id),
  ...stamps,
});
