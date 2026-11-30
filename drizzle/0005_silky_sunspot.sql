CREATE TABLE "murid_level" (
	"id" serial PRIMARY KEY NOT NULL,
	"murid_id" integer NOT NULL,
	"mapel" text NOT NULL,
	"level_id" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "murid_level_murid_id_mapel_unique" UNIQUE("murid_id","mapel")
);
--> statement-breakpoint
ALTER TABLE "cabang" ADD COLUMN "bank_nama" text;--> statement-breakpoint
ALTER TABLE "cabang" ADD COLUMN "bank_norek" text;--> statement-breakpoint
ALTER TABLE "cabang" ADD COLUMN "bank_atas_nama" text;--> statement-breakpoint
ALTER TABLE "levels" ADD COLUMN "mapel" text DEFAULT 'Umum' NOT NULL;--> statement-breakpoint
ALTER TABLE "murid_level" ADD CONSTRAINT "murid_level_murid_id_murid_id_fk" FOREIGN KEY ("murid_id") REFERENCES "public"."murid"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "murid_level" ADD CONSTRAINT "murid_level_level_id_levels_id_fk" FOREIGN KEY ("level_id") REFERENCES "public"."levels"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Pindahkan level lama (satu per anak) ke tabel level per mapel.
INSERT INTO "murid_level" ("murid_id", "mapel", "level_id")
SELECT m."id", l."mapel", m."level_id" FROM "murid" m JOIN "levels" l ON l."id" = m."level_id"
ON CONFLICT DO NOTHING;
