CREATE TYPE "public"."absensi_status" AS ENUM('hadir', 'izin', 'sakit', 'alfa');--> statement-breakpoint
CREATE TYPE "public"."bayar_status" AS ENUM('menunggu', 'disetujui', 'ditolak');--> statement-breakpoint
CREATE TYPE "public"."izin_jenis" AS ENUM('izin', 'sakit');--> statement-breakpoint
CREATE TYPE "public"."izin_status" AS ENUM('menunggu', 'disetujui', 'ditolak');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('ortu', 'tutor', 'admin');--> statement-breakpoint
CREATE TYPE "public"."tagihan_status" AS ENUM('belum', 'menunggu', 'lunas');--> statement-breakpoint
CREATE TABLE "absensi" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"murid_id" integer NOT NULL,
	"kelas_id" integer NOT NULL,
	"tanggal" date NOT NULL,
	"status" "absensi_status" NOT NULL,
	"dicatat_oleh" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "absensi_murid_id_kelas_id_tanggal_unique" UNIQUE("murid_id","kelas_id","tanggal")
);
--> statement-breakpoint
CREATE TABLE "cabang" (
	"id" serial PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"alamat" text,
	"whatsapp" text,
	"qris_url" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catatan_tutor" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"murid_id" integer NOT NULL,
	"tutor_id" integer NOT NULL,
	"tanggal" date NOT NULL,
	"isi" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jadwal" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"kelas_id" integer NOT NULL,
	"hari" integer NOT NULL,
	"jam_mulai" text NOT NULL,
	"jam_selesai" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kelas" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"nama" text NOT NULL,
	"tutor_id" integer NOT NULL,
	"level_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kelas_murid" (
	"id" serial PRIMARY KEY NOT NULL,
	"kelas_id" integer NOT NULL,
	"murid_id" integer NOT NULL,
	CONSTRAINT "kelas_murid_kelas_id_murid_id_unique" UNIQUE("kelas_id","murid_id")
);
--> statement-breakpoint
CREATE TABLE "kemajuan_modul" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"murid_id" integer NOT NULL,
	"modul_id" integer NOT NULL,
	"tgl_selesai" date NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "kemajuan_modul_murid_id_modul_id_unique" UNIQUE("murid_id","modul_id")
);
--> statement-breakpoint
CREATE TABLE "levels" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"nama" text NOT NULL,
	"urutan" integer NOT NULL,
	"nilai_min" integer DEFAULT 75 NOT NULL,
	"hadir_min" integer DEFAULT 80 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "log_audit" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"user_id" integer,
	"aksi" text NOT NULL,
	"entitas" text NOT NULL,
	"entitas_id" integer,
	"detail" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "modul" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"level_id" integer NOT NULL,
	"nama" text NOT NULL,
	"urutan" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "murid" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"nama" text NOT NULL,
	"tgl_lahir" date,
	"ortu_id" integer NOT NULL,
	"level_id" integer,
	"aktif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pembayaran" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"tagihan_id" integer NOT NULL,
	"metode" text NOT NULL,
	"bukti_file" text,
	"status" "bayar_status" DEFAULT 'menunggu' NOT NULL,
	"catatan" text,
	"diverifikasi_oleh" integer,
	"diverifikasi_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pengajuan_izin" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"murid_id" integer NOT NULL,
	"kelas_id" integer NOT NULL,
	"tanggal" date NOT NULL,
	"jenis" "izin_jenis" NOT NULL,
	"alasan" text NOT NULL,
	"status" "izin_status" DEFAULT 'menunggu' NOT NULL,
	"diajukan_oleh" integer NOT NULL,
	"diputuskan_oleh" integer,
	"diputuskan_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pengumuman" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"judul" text NOT NULL,
	"isi" text NOT NULL,
	"kelas_id" integer,
	"pembuat_id" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pengumuman_dibaca" (
	"id" serial PRIMARY KEY NOT NULL,
	"pengumuman_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	CONSTRAINT "pengumuman_dibaca_pengumuman_id_user_id_unique" UNIQUE("pengumuman_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "tagihan" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"murid_id" integer NOT NULL,
	"periode" text NOT NULL,
	"jumlah" integer NOT NULL,
	"jatuh_tempo" date NOT NULL,
	"status" "tagihan_status" DEFAULT 'belum' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "tagihan_murid_id_periode_unique" UNIQUE("murid_id","periode")
);
--> statement-breakpoint
CREATE TABLE "tes_nilai" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"murid_id" integer NOT NULL,
	"level_id" integer,
	"judul" text NOT NULL,
	"tanggal" date NOT NULL,
	"nilai" integer NOT NULL,
	"dicatat_oleh" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"role" "role" NOT NULL,
	"nama" text NOT NULL,
	"hp" text NOT NULL,
	"whatsapp" text,
	"pin_hash" text,
	"kode_aktivasi" text,
	"kode_berlaku_sampai" timestamp,
	"gagal_login" integer DEFAULT 0 NOT NULL,
	"terkunci_sampai" timestamp,
	"aktif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_hp_unique" UNIQUE("hp")
);
--> statement-breakpoint
ALTER TABLE "absensi" ADD CONSTRAINT "absensi_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "absensi" ADD CONSTRAINT "absensi_murid_id_murid_id_fk" FOREIGN KEY ("murid_id") REFERENCES "public"."murid"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "absensi" ADD CONSTRAINT "absensi_kelas_id_kelas_id_fk" FOREIGN KEY ("kelas_id") REFERENCES "public"."kelas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "absensi" ADD CONSTRAINT "absensi_dicatat_oleh_users_id_fk" FOREIGN KEY ("dicatat_oleh") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catatan_tutor" ADD CONSTRAINT "catatan_tutor_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catatan_tutor" ADD CONSTRAINT "catatan_tutor_murid_id_murid_id_fk" FOREIGN KEY ("murid_id") REFERENCES "public"."murid"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catatan_tutor" ADD CONSTRAINT "catatan_tutor_tutor_id_users_id_fk" FOREIGN KEY ("tutor_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jadwal" ADD CONSTRAINT "jadwal_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jadwal" ADD CONSTRAINT "jadwal_kelas_id_kelas_id_fk" FOREIGN KEY ("kelas_id") REFERENCES "public"."kelas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kelas" ADD CONSTRAINT "kelas_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kelas" ADD CONSTRAINT "kelas_tutor_id_users_id_fk" FOREIGN KEY ("tutor_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kelas" ADD CONSTRAINT "kelas_level_id_levels_id_fk" FOREIGN KEY ("level_id") REFERENCES "public"."levels"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kelas_murid" ADD CONSTRAINT "kelas_murid_kelas_id_kelas_id_fk" FOREIGN KEY ("kelas_id") REFERENCES "public"."kelas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kelas_murid" ADD CONSTRAINT "kelas_murid_murid_id_murid_id_fk" FOREIGN KEY ("murid_id") REFERENCES "public"."murid"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kemajuan_modul" ADD CONSTRAINT "kemajuan_modul_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kemajuan_modul" ADD CONSTRAINT "kemajuan_modul_murid_id_murid_id_fk" FOREIGN KEY ("murid_id") REFERENCES "public"."murid"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kemajuan_modul" ADD CONSTRAINT "kemajuan_modul_modul_id_modul_id_fk" FOREIGN KEY ("modul_id") REFERENCES "public"."modul"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "levels" ADD CONSTRAINT "levels_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "log_audit" ADD CONSTRAINT "log_audit_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "log_audit" ADD CONSTRAINT "log_audit_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modul" ADD CONSTRAINT "modul_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modul" ADD CONSTRAINT "modul_level_id_levels_id_fk" FOREIGN KEY ("level_id") REFERENCES "public"."levels"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "murid" ADD CONSTRAINT "murid_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "murid" ADD CONSTRAINT "murid_ortu_id_users_id_fk" FOREIGN KEY ("ortu_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "murid" ADD CONSTRAINT "murid_level_id_levels_id_fk" FOREIGN KEY ("level_id") REFERENCES "public"."levels"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pembayaran" ADD CONSTRAINT "pembayaran_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pembayaran" ADD CONSTRAINT "pembayaran_tagihan_id_tagihan_id_fk" FOREIGN KEY ("tagihan_id") REFERENCES "public"."tagihan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pembayaran" ADD CONSTRAINT "pembayaran_diverifikasi_oleh_users_id_fk" FOREIGN KEY ("diverifikasi_oleh") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengajuan_izin" ADD CONSTRAINT "pengajuan_izin_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengajuan_izin" ADD CONSTRAINT "pengajuan_izin_murid_id_murid_id_fk" FOREIGN KEY ("murid_id") REFERENCES "public"."murid"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengajuan_izin" ADD CONSTRAINT "pengajuan_izin_kelas_id_kelas_id_fk" FOREIGN KEY ("kelas_id") REFERENCES "public"."kelas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengajuan_izin" ADD CONSTRAINT "pengajuan_izin_diajukan_oleh_users_id_fk" FOREIGN KEY ("diajukan_oleh") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengajuan_izin" ADD CONSTRAINT "pengajuan_izin_diputuskan_oleh_users_id_fk" FOREIGN KEY ("diputuskan_oleh") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengumuman" ADD CONSTRAINT "pengumuman_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengumuman" ADD CONSTRAINT "pengumuman_kelas_id_kelas_id_fk" FOREIGN KEY ("kelas_id") REFERENCES "public"."kelas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengumuman" ADD CONSTRAINT "pengumuman_pembuat_id_users_id_fk" FOREIGN KEY ("pembuat_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengumuman_dibaca" ADD CONSTRAINT "pengumuman_dibaca_pengumuman_id_pengumuman_id_fk" FOREIGN KEY ("pengumuman_id") REFERENCES "public"."pengumuman"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengumuman_dibaca" ADD CONSTRAINT "pengumuman_dibaca_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tagihan" ADD CONSTRAINT "tagihan_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tagihan" ADD CONSTRAINT "tagihan_murid_id_murid_id_fk" FOREIGN KEY ("murid_id") REFERENCES "public"."murid"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tes_nilai" ADD CONSTRAINT "tes_nilai_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tes_nilai" ADD CONSTRAINT "tes_nilai_murid_id_murid_id_fk" FOREIGN KEY ("murid_id") REFERENCES "public"."murid"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tes_nilai" ADD CONSTRAINT "tes_nilai_level_id_levels_id_fk" FOREIGN KEY ("level_id") REFERENCES "public"."levels"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tes_nilai" ADD CONSTRAINT "tes_nilai_dicatat_oleh_users_id_fk" FOREIGN KEY ("dicatat_oleh") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;