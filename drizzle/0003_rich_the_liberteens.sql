CREATE TYPE "public"."jenis_kegiatan" AS ENUM('harian', 'acara');--> statement-breakpoint
CREATE TABLE "galeri_foto" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"kegiatan_id" integer,
	"file_key" text NOT NULL,
	"keterangan" text,
	"pembuat_id" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kegiatan" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"judul" text NOT NULL,
	"jenis" "jenis_kegiatan" NOT NULL,
	"tanggal" date NOT NULL,
	"jam" text,
	"deskripsi" text,
	"kelas_id" integer,
	"pembuat_id" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "push_langganan" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "push_langganan_endpoint_unique" UNIQUE("endpoint")
);
--> statement-breakpoint
ALTER TABLE "galeri_foto" ADD CONSTRAINT "galeri_foto_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "galeri_foto" ADD CONSTRAINT "galeri_foto_kegiatan_id_kegiatan_id_fk" FOREIGN KEY ("kegiatan_id") REFERENCES "public"."kegiatan"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "galeri_foto" ADD CONSTRAINT "galeri_foto_pembuat_id_users_id_fk" FOREIGN KEY ("pembuat_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kegiatan" ADD CONSTRAINT "kegiatan_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kegiatan" ADD CONSTRAINT "kegiatan_kelas_id_kelas_id_fk" FOREIGN KEY ("kelas_id") REFERENCES "public"."kelas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kegiatan" ADD CONSTRAINT "kegiatan_pembuat_id_users_id_fk" FOREIGN KEY ("pembuat_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "push_langganan" ADD CONSTRAINT "push_langganan_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;