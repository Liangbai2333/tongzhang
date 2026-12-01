ALTER TABLE "image_assets" DROP CONSTRAINT "ck_image_assets_kind";--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "avatar_image_id" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "fk_users_avatar" FOREIGN KEY ("avatar_image_id") REFERENCES "public"."image_assets"("id") ON DELETE restrict ON UPDATE restrict;--> statement-breakpoint
ALTER TABLE "image_assets" ADD CONSTRAINT "ck_image_assets_kind" CHECK (kind IN ('COVER','RECEIPT','AVATAR'));