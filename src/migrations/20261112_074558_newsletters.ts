import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_newsletters_status" AS ENUM('draft', 'sending', 'sent');
  CREATE TABLE "newsletters_blocks_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" jsonb NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "newsletters_blocks_image" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer NOT NULL,
  	"caption" varchar,
  	"link" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "newsletters_blocks_button" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"link" varchar NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "newsletters_blocks_posts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar DEFAULT 'Latest from Giantability',
  	"count" numeric DEFAULT 3,
  	"block_name" varchar
  );
  
  CREATE TABLE "newsletters_blocks_divider" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"note" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "newsletters" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"subject" varchar NOT NULL,
  	"preheader" varchar,
  	"status" "enum_newsletters_status" DEFAULT 'draft',
  	"recipients" numeric,
  	"sent_count" numeric DEFAULT 0,
  	"started_at" timestamp(3) with time zone,
  	"finished_at" timestamp(3) with time zone,
  	"sent_by" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "newsletters_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"posts_id" integer
  );
  
  CREATE TABLE "mail_quota" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"log" jsonb,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "subscribers" ADD COLUMN "last_newsletter_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "newsletters_id" integer;
  ALTER TABLE "newsletters_blocks_text" ADD CONSTRAINT "newsletters_blocks_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."newsletters"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "newsletters_blocks_image" ADD CONSTRAINT "newsletters_blocks_image_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "newsletters_blocks_image" ADD CONSTRAINT "newsletters_blocks_image_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."newsletters"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "newsletters_blocks_button" ADD CONSTRAINT "newsletters_blocks_button_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."newsletters"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "newsletters_blocks_posts" ADD CONSTRAINT "newsletters_blocks_posts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."newsletters"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "newsletters_blocks_divider" ADD CONSTRAINT "newsletters_blocks_divider_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."newsletters"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "newsletters_rels" ADD CONSTRAINT "newsletters_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."newsletters"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "newsletters_rels" ADD CONSTRAINT "newsletters_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "newsletters_blocks_text_order_idx" ON "newsletters_blocks_text" USING btree ("_order");
  CREATE INDEX "newsletters_blocks_text_parent_id_idx" ON "newsletters_blocks_text" USING btree ("_parent_id");
  CREATE INDEX "newsletters_blocks_text_path_idx" ON "newsletters_blocks_text" USING btree ("_path");
  CREATE INDEX "newsletters_blocks_image_order_idx" ON "newsletters_blocks_image" USING btree ("_order");
  CREATE INDEX "newsletters_blocks_image_parent_id_idx" ON "newsletters_blocks_image" USING btree ("_parent_id");
  CREATE INDEX "newsletters_blocks_image_path_idx" ON "newsletters_blocks_image" USING btree ("_path");
  CREATE INDEX "newsletters_blocks_image_image_idx" ON "newsletters_blocks_image" USING btree ("image_id");
  CREATE INDEX "newsletters_blocks_button_order_idx" ON "newsletters_blocks_button" USING btree ("_order");
  CREATE INDEX "newsletters_blocks_button_parent_id_idx" ON "newsletters_blocks_button" USING btree ("_parent_id");
  CREATE INDEX "newsletters_blocks_button_path_idx" ON "newsletters_blocks_button" USING btree ("_path");
  CREATE INDEX "newsletters_blocks_posts_order_idx" ON "newsletters_blocks_posts" USING btree ("_order");
  CREATE INDEX "newsletters_blocks_posts_parent_id_idx" ON "newsletters_blocks_posts" USING btree ("_parent_id");
  CREATE INDEX "newsletters_blocks_posts_path_idx" ON "newsletters_blocks_posts" USING btree ("_path");
  CREATE INDEX "newsletters_blocks_divider_order_idx" ON "newsletters_blocks_divider" USING btree ("_order");
  CREATE INDEX "newsletters_blocks_divider_parent_id_idx" ON "newsletters_blocks_divider" USING btree ("_parent_id");
  CREATE INDEX "newsletters_blocks_divider_path_idx" ON "newsletters_blocks_divider" USING btree ("_path");
  CREATE INDEX "newsletters_updated_at_idx" ON "newsletters" USING btree ("updated_at");
  CREATE INDEX "newsletters_created_at_idx" ON "newsletters" USING btree ("created_at");
  CREATE INDEX "newsletters_rels_order_idx" ON "newsletters_rels" USING btree ("order");
  CREATE INDEX "newsletters_rels_parent_idx" ON "newsletters_rels" USING btree ("parent_id");
  CREATE INDEX "newsletters_rels_path_idx" ON "newsletters_rels" USING btree ("path");
  CREATE INDEX "newsletters_rels_posts_id_idx" ON "newsletters_rels" USING btree ("posts_id");
  ALTER TABLE "subscribers" ADD CONSTRAINT "subscribers_last_newsletter_id_newsletters_id_fk" FOREIGN KEY ("last_newsletter_id") REFERENCES "public"."newsletters"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_newsletters_fk" FOREIGN KEY ("newsletters_id") REFERENCES "public"."newsletters"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "subscribers_last_newsletter_idx" ON "subscribers" USING btree ("last_newsletter_id");
  CREATE INDEX "payload_locked_documents_rels_newsletters_id_idx" ON "payload_locked_documents_rels" USING btree ("newsletters_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "newsletters_blocks_text" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "newsletters_blocks_image" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "newsletters_blocks_button" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "newsletters_blocks_posts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "newsletters_blocks_divider" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "newsletters" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "newsletters_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "mail_quota" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "newsletters_blocks_text" CASCADE;
  DROP TABLE "newsletters_blocks_image" CASCADE;
  DROP TABLE "newsletters_blocks_button" CASCADE;
  DROP TABLE "newsletters_blocks_posts" CASCADE;
  DROP TABLE "newsletters_blocks_divider" CASCADE;
  DROP TABLE "newsletters" CASCADE;
  DROP TABLE "newsletters_rels" CASCADE;
  DROP TABLE "mail_quota" CASCADE;
  ALTER TABLE "subscribers" DROP CONSTRAINT "subscribers_last_newsletter_id_newsletters_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_newsletters_fk";
  
  DROP INDEX "subscribers_last_newsletter_idx";
  DROP INDEX "payload_locked_documents_rels_newsletters_id_idx";
  ALTER TABLE "subscribers" DROP COLUMN "last_newsletter_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "newsletters_id";
  DROP TYPE "public"."enum_newsletters_status";`)
}
