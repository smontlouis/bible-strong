CREATE TABLE "book_introductions" (
	"publication_id" integer NOT NULL,
	"book" integer NOT NULL,
	"language" text NOT NULL,
	"document" jsonb NOT NULL,
	CONSTRAINT "book_introductions_primary" PRIMARY KEY("publication_id","book","language")
);
--> statement-breakpoint
ALTER TABLE "book_introductions" ADD CONSTRAINT "book_introductions_publication_id_resource_publications_id_fk" FOREIGN KEY ("publication_id") REFERENCES "public"."resource_publications"("id") ON DELETE cascade ON UPDATE no action;