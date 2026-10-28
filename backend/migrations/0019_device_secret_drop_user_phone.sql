-- P2: device install secret + drop unused users.phone auth column.
ALTER TABLE "devices" ADD COLUMN IF NOT EXISTS "install_secret_hash" text;

DROP INDEX IF EXISTS "users_phone_idx";
ALTER TABLE "users" DROP COLUMN IF EXISTS "phone";
