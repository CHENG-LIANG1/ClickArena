CREATE TABLE "boost_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"interaction_id" uuid NOT NULL,
	"visitor_id" text NOT NULL,
	"session_id" text NOT NULL,
	"ip_hash" text NOT NULL,
	"status" text NOT NULL,
	"reject_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "link_targets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid,
	"kind" text NOT NULL,
	"platform" text DEFAULT 'website' NOT NULL,
	"label_zh" text NOT NULL,
	"label_en" text NOT NULL,
	"url" text NOT NULL,
	"canonical_url" text NOT NULL,
	"total_visits" integer DEFAULT 0 NOT NULL,
	"unique_visitors" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "link_visit_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"link_target_id" uuid NOT NULL,
	"visitor_id" text NOT NULL,
	"session_id" text NOT NULL,
	"referrer" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "listings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"canonical_url" text NOT NULL,
	"original_url" text NOT NULL,
	"title_zh" text NOT NULL,
	"title_en" text NOT NULL,
	"description_zh" text DEFAULT '' NOT NULL,
	"description_en" text DEFAULT '' NOT NULL,
	"cover_url" text NOT NULL,
	"creator_name" text NOT NULL,
	"creator_handle" text NOT NULL,
	"category" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"total_valid_boosts" integer DEFAULT 0 NOT NULL,
	"total_raw_boosts" integer DEFAULT 0 NOT NULL,
	"reached_at_current_boost_total" timestamp with time zone DEFAULT now() NOT NULL,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "listings_slug_unique" UNIQUE("slug"),
	CONSTRAINT "listings_canonical_url_unique" UNIQUE("canonical_url")
);
--> statement-breakpoint
CREATE TABLE "page_view_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visitor_id" text NOT NULL,
	"session_id" text NOT NULL,
	"path" text NOT NULL,
	"referrer" text,
	"locale" text DEFAULT 'zh' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "related_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"link_target_id" uuid NOT NULL,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"image_url" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_counters" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"total_page_views" integer DEFAULT 0 NOT NULL,
	"total_visitors" integer DEFAULT 0 NOT NULL,
	"total_outbound_visits" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "visitor_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"visitor_id" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "visitors" (
	"id" text PRIMARY KEY NOT NULL,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "boost_events" ADD CONSTRAINT "boost_events_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "link_targets" ADD CONSTRAINT "link_targets_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "link_visit_events" ADD CONSTRAINT "link_visit_events_link_target_id_link_targets_id_fk" FOREIGN KEY ("link_target_id") REFERENCES "public"."link_targets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "related_links" ADD CONSTRAINT "related_links_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "related_links" ADD CONSTRAINT "related_links_link_target_id_link_targets_id_fk" FOREIGN KEY ("link_target_id") REFERENCES "public"."link_targets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "boost_events_interaction_idx" ON "boost_events" USING btree ("interaction_id");--> statement-breakpoint
CREATE INDEX "boost_events_session_time_idx" ON "boost_events" USING btree ("session_id","created_at");--> statement-breakpoint
CREATE INDEX "boost_events_listing_time_idx" ON "boost_events" USING btree ("listing_id","created_at");--> statement-breakpoint
CREATE INDEX "link_targets_listing_idx" ON "link_targets" USING btree ("listing_id");--> statement-breakpoint
CREATE UNIQUE INDEX "link_targets_listing_url_idx" ON "link_targets" USING btree ("listing_id","canonical_url");--> statement-breakpoint
CREATE INDEX "link_visits_target_time_idx" ON "link_visit_events" USING btree ("link_target_id","created_at");--> statement-breakpoint
CREATE INDEX "link_visits_visitor_idx" ON "link_visit_events" USING btree ("link_target_id","visitor_id");--> statement-breakpoint
CREATE INDEX "listings_rank_idx" ON "listings" USING btree ("status","total_valid_boosts","reached_at_current_boost_total");--> statement-breakpoint
CREATE INDEX "page_views_created_idx" ON "page_view_events" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "related_links_listing_idx" ON "related_links" USING btree ("listing_id");--> statement-breakpoint
CREATE INDEX "visitor_sessions_last_seen_idx" ON "visitor_sessions" USING btree ("last_seen_at");--> statement-breakpoint
ALTER TABLE "boost_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "link_targets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "link_visit_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "listings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "page_view_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "related_links" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "site_counters" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "visitor_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "visitors" ENABLE ROW LEVEL SECURITY;
