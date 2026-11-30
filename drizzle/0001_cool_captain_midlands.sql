ALTER TABLE "users" ALTER COLUMN "hp" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "pin_cadangan_hash" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "wajib_ganti_pin" boolean DEFAULT true NOT NULL;