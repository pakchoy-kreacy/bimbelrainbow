CREATE TABLE "kas" (
	"id" serial PRIMARY KEY NOT NULL,
	"cabang_id" integer NOT NULL,
	"jenis" text NOT NULL,
	"kategori" text NOT NULL,
	"keterangan" text,
	"jumlah" integer NOT NULL,
	"tanggal" date NOT NULL,
	"dicatat_oleh" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "kas" ADD CONSTRAINT "kas_cabang_id_cabang_id_fk" FOREIGN KEY ("cabang_id") REFERENCES "public"."cabang"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kas" ADD CONSTRAINT "kas_dicatat_oleh_users_id_fk" FOREIGN KEY ("dicatat_oleh") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "kas_cabang_id_tanggal_index" ON "kas" USING btree ("cabang_id","tanggal");