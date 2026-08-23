import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const listings = pgTable(
  "listings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    canonicalUrl: text("canonical_url").notNull().unique(),
    originalUrl: text("original_url").notNull(),
    titleZh: text("title_zh").notNull(),
    titleEn: text("title_en").notNull(),
    descriptionZh: text("description_zh").notNull().default(""),
    descriptionEn: text("description_en").notNull().default(""),
    coverUrl: text("cover_url").notNull(),
    creatorName: text("creator_name").notNull(),
    creatorHandle: text("creator_handle").notNull(),
    category: text("category").notNull(),
    status: text("status").notNull().default("pending"),
    totalValidBoosts: integer("total_valid_boosts").notNull().default(0),
    totalRawBoosts: integer("total_raw_boosts").notNull().default(0),
    reachedAtCurrentBoostTotal: timestamp("reached_at_current_boost_total", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("listings_rank_idx").on(
      table.status,
      table.totalValidBoosts,
      table.reachedAtCurrentBoostTotal,
    ),
  ],
);

export const linkTargets = pgTable(
  "link_targets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id").references(() => listings.id, {
      onDelete: "cascade",
    }),
    kind: text("kind").notNull(),
    platform: text("platform").notNull().default("website"),
    labelZh: text("label_zh").notNull(),
    labelEn: text("label_en").notNull(),
    url: text("url").notNull(),
    canonicalUrl: text("canonical_url").notNull(),
    totalVisits: integer("total_visits").notNull().default(0),
    uniqueVisitors: integer("unique_visitors").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("link_targets_listing_idx").on(table.listingId),
    uniqueIndex("link_targets_listing_url_idx").on(
      table.listingId,
      table.canonicalUrl,
    ),
  ],
);

export const boostEvents = pgTable(
  "boost_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    interactionId: uuid("interaction_id").notNull(),
    visitorId: text("visitor_id").notNull(),
    sessionId: text("session_id").notNull(),
    ipHash: text("ip_hash").notNull(),
    status: text("status").notNull(),
    rejectReason: text("reject_reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("boost_events_interaction_idx").on(table.interactionId),
    index("boost_events_session_time_idx").on(table.sessionId, table.createdAt),
    index("boost_events_listing_time_idx").on(table.listingId, table.createdAt),
  ],
);

export const visitors = pgTable("visitors", {
  id: text("id").primaryKey(),
  firstSeenAt: timestamp("first_seen_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const visitorSessions = pgTable(
  "visitor_sessions",
  {
    id: text("id").primaryKey(),
    visitorId: text("visitor_id").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("visitor_sessions_last_seen_idx").on(table.lastSeenAt)],
);

export const pageViewEvents = pgTable(
  "page_view_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitorId: text("visitor_id").notNull(),
    sessionId: text("session_id").notNull(),
    path: text("path").notNull(),
    referrer: text("referrer"),
    locale: text("locale").notNull().default("zh"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("page_views_created_idx").on(table.createdAt)],
);

export const linkVisitEvents = pgTable(
  "link_visit_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    linkTargetId: uuid("link_target_id")
      .notNull()
      .references(() => linkTargets.id, { onDelete: "cascade" }),
    visitorId: text("visitor_id").notNull(),
    sessionId: text("session_id").notNull(),
    referrer: text("referrer"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("link_visits_target_time_idx").on(table.linkTargetId, table.createdAt),
    index("link_visits_visitor_idx").on(table.linkTargetId, table.visitorId),
  ],
);

export const siteCounters = pgTable("site_counters", {
  id: integer("id").primaryKey().default(1),
  totalPageViews: integer("total_page_views").notNull().default(0),
  totalVisitors: integer("total_visitors").notNull().default(0),
  totalOutboundVisits: integer("total_outbound_visits").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const relatedLinks = pgTable(
  "related_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    linkTargetId: uuid("link_target_id")
      .notNull()
      .references(() => linkTargets.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    imageUrl: text("image_url"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("related_links_listing_idx").on(table.listingId)],
);
