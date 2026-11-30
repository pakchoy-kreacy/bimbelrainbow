CREATE TABLE "biodata_murid" (
	"id" serial PRIMARY KEY NOT NULL,
	"murid_id" integer NOT NULL,
	"nama_lengkap" text NOT NULL,
	"tempat_lahir" text NOT NULL,
	"tgl_lahir" date NOT NULL,
	"jenis_kelamin" text NOT NULL,
	"agama" text,
	"anak_ke" integer,
	"no_akta" text,
	"nama_ayah" text,
	"nama_ibu" text,
	"pekerjaan_ayah" text,
	"pekerjaan_ibu" text,
	"hp_ayah" text,
	"hp_ibu" text,
	"alamat" text,
	"sekolah" text,
	"diisi_oleh" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "biodata_murid_murid_id_unique" UNIQUE("murid_id")
);
--> statement-breakpoint
ALTER TABLE "biodata_murid" ADD CONSTRAINT "biodata_murid_murid_id_murid_id_fk" FOREIGN KEY ("murid_id") REFERENCES "public"."murid"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "biodata_murid" ADD CONSTRAINT "biodata_murid_diisi_oleh_users_id_fk" FOREIGN KEY ("diisi_oleh") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;