CREATE TABLE "jadwal_murid" (
	"id" serial PRIMARY KEY NOT NULL,
	"murid_id" integer NOT NULL,
	"hari" integer NOT NULL,
	"jam_mulai" text NOT NULL,
	"jam_selesai" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "jadwal_murid" ADD CONSTRAINT "jadwal_murid_murid_id_murid_id_fk" FOREIGN KEY ("murid_id") REFERENCES "public"."murid"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "jadwal_murid_murid_id_index" ON "jadwal_murid" USING btree ("murid_id");