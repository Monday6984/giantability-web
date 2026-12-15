import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "contributor_applications" ADD COLUMN "author_profile_id" integer;
  ALTER TABLE "contributor_applications" ADD COLUMN "photo_id" integer;
  ALTER TABLE "contributor_applications" ADD CONSTRAINT "contributor_applications_author_profile_id_authors_id_fk" FOREIGN KEY ("author_profile_id") REFERENCES "public"."authors"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "contributor_applications" ADD CONSTRAINT "contributor_applications_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "contributor_applications_author_profile_idx" ON "contributor_applications" USING btree ("author_profile_id");
  CREATE INDEX "contributor_applications_photo_idx" ON "contributor_applications" USING btree ("photo_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "contributor_applications" DROP CONSTRAINT "contributor_applications_author_profile_id_authors_id_fk";
  
  ALTER TABLE "contributor_applications" DROP CONSTRAINT "contributor_applications_photo_id_media_id_fk";
  
  DROP INDEX "contributor_applications_author_profile_idx";
  DROP INDEX "contributor_applications_photo_idx";
  ALTER TABLE "contributor_applications" DROP COLUMN "author_profile_id";
  ALTER TABLE "contributor_applications" DROP COLUMN "photo_id";`)
}
