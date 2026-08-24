import "server-only";

import { and, asc, count, desc, eq, gte, sql } from "drizzle-orm";

import { db } from "@/db/client";
import {
  linkTargets,
  listings,
  siteCounters,
  visitorSessions,
} from "@/db/schema";
import { identifySupportedLink } from "./url";
import type { ArenaListing, LinkPlatform, PublicStats } from "./types";

export async function getLeaderboard(): Promise<ArenaListing[]> {
  const rows = await db
    .select({
      id: listings.id,
      slug: listings.slug,
      titleZh: listings.titleZh,
      titleEn: listings.titleEn,
      canonicalUrl: listings.canonicalUrl,
      descriptionZh: listings.descriptionZh,
      descriptionEn: listings.descriptionEn,
      coverUrl: listings.coverUrl,
      creatorName: listings.creatorName,
      creatorHandle: listings.creatorHandle,
      category: listings.category,
      status: listings.status,
      totalValidBoosts: listings.totalValidBoosts,
      approvedAt: listings.approvedAt,
      primaryLinkTargetId: linkTargets.id,
      primaryPlatform: linkTargets.platform,
      totalVisits: linkTargets.totalVisits,
      uniqueVisitors: linkTargets.uniqueVisitors,
    })
    .from(listings)
    .leftJoin(
      linkTargets,
      and(eq(linkTargets.listingId, listings.id), eq(linkTargets.kind, "primary")),
    )
    .where(eq(listings.status, "approved"))
    .orderBy(
      desc(listings.totalValidBoosts),
      asc(listings.reachedAtCurrentBoostTotal),
      asc(listings.approvedAt),
    )
    .limit(50);

  return rows.map(({ canonicalUrl, ...row }) => ({
    ...row,
    status: row.status as ArenaListing["status"],
    primaryPlatform: row.primaryPlatform as LinkPlatform | null,
    primaryLinkType: row.primaryLinkTargetId
      ? identifySupportedLink(new URL(canonicalUrl)).type
      : null,
    approvedAt: row.approvedAt?.toISOString() ?? null,
    totalVisits: row.totalVisits ?? 0,
    uniqueVisitors: row.uniqueVisitors ?? 0,
  }));
}

export async function getPublicStats(): Promise<PublicStats> {
  const [counter] = await db.select().from(siteCounters).where(eq(siteCounters.id, 1));
  const [onlineResult] = await db
    .select({ value: count() })
    .from(visitorSessions)
    .where(gte(visitorSessions.lastSeenAt, new Date(Date.now() - 5 * 60 * 1000)));
  const [boostResult] = await db
    .select({ value: sql<number>`coalesce(sum(${listings.totalValidBoosts}), 0)::int` })
    .from(listings)
    .where(eq(listings.status, "approved"));

  return {
    online: onlineResult?.value ?? 0,
    visitors: counter?.totalVisitors ?? 0,
    pageViews: counter?.totalPageViews ?? 0,
    boosts: boostResult?.value ?? 0,
    outboundVisits: counter?.totalOutboundVisits ?? 0,
  };
}
