import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_contributor_applications_status" AS ENUM('new', 'contacted', 'accepted', 'declined');
  CREATE TYPE "public"."enum_contributor_applications_gender" AS ENUM('female', 'male', 'other');
  CREATE TYPE "public"."enum_contributor_applications_position" AS ENUM('reporter', 'contributor', 'marketer');
  CREATE TABLE "contributor_applications" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"status" "enum_contributor_applications_status" DEFAULT 'new' NOT NULL,
  	"full_name" varchar,
  	"first_name" varchar NOT NULL,
  	"last_name" varchar NOT NULL,
  	"gender" "enum_contributor_applications_gender" NOT NULL,
  	"position" "enum_contributor_applications_position" NOT NULL,
  	"email" varchar NOT NULL,
  	"phone" varchar NOT NULL,
  	"notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "contributor_applications_id" integer;
  CREATE INDEX "contributor_applications_updated_at_idx" ON "contributor_applications" USING btree ("updated_at");
  CREATE INDEX "contributor_applications_created_at_idx" ON "contributor_applications" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_contributor_applications_fk" FOREIGN KEY ("contributor_applications_id") REFERENCES "public"."contributor_applications"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_contributor_applications_i_idx" ON "payload_locked_documents_rels" USING btree ("contributor_applications_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "contributor_applications" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "contributor_applications" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_contributor_applications_fk";
  
  DROP INDEX "payload_locked_documents_rels_contributor_applications_i_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "contributor_applications_id";
  DROP TYPE "public"."enum_contributor_applications_status";
  DROP TYPE "public"."enum_contributor_applications_gender";
  DROP TYPE "public"."enum_contributor_applications_position";`)
}
