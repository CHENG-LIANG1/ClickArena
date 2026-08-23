import { and, count, eq, gte, sql } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { db } from "@/db/client";
import { boostEvents, listings } from "@/db/schema";
import { getLeaderboard } from "@/lib/arena-data";
import {
  getRequestIdentity,
  isSameOrigin,
  setIdentityCookies,
} from "@/lib/request-identity";

const schema = z.object({
  interactionIds: z.array(z.string().uuid()).min(1).max(20),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ listingId: string }> },
) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "origin_not_allowed" }, { status: 403 });
  }

  const { listingId } = await context.params;
  const listingIdResult = z.string().uuid().safeParse(listingId);
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!listingIdResult.success || !body.success) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const identity = getRequestIdentity(request);
  const result = await db.transaction(async (tx) => {
    const [listing] = await tx
      .select({ id: listings.id })
      .from(listings)
      .where(and(eq(listings.id, listingId), eq(listings.status, "approved")))
      .limit(1);
    if (!listing) return null;

    const [recent] = await tx
      .select({ value: count() })
      .from(boostEvents)
      .where(
        and(
          eq(boostEvents.sessionId, identity.sessionId),
          eq(boostEvents.status, "accepted"),
          gte(boostEvents.createdAt, new Date(Date.now() - 1000)),
        ),
      );
    const allowance = Math.max(0, 20 - (recent?.value ?? 0));
    const acceptedIds = body.data.interactionIds.slice(0, allowance);
    const rejectedIds = body.data.interactionIds.slice(allowance);
    const values = [
      ...acceptedIds.map((interactionId) => ({
        listingId,
        interactionId,
        visitorId: identity.visitorId,
        sessionId: identity.sessionId,
        ipHash: identity.ipHash,
        status: "accepted",
        rejectReason: null,
      })),
      ...rejectedIds.map((interactionId) => ({
        listingId,
        interactionId,
        visitorId: identity.visitorId,
        sessionId: identity.sessionId,
        ipHash: identity.ipHash,
        status: "rejected",
        rejectReason: "soft_rate_limit",
      })),
    ];

    const inserted = await tx
      .insert(boostEvents)
      .values(values)
      .onConflictDoNothing({ target: boostEvents.interactionId })
      .returning({ status: boostEvents.status });
    const acceptedCount = inserted.filter((event) => event.status === "accepted").length;
    const rawCount = inserted.length;

    const [updated] = await tx
      .update(listings)
      .set({
        totalRawBoosts: sql`${listings.totalRawBoosts} + ${rawCount}`,
        totalValidBoosts: sql`${listings.totalValidBoosts} + ${acceptedCount}`,
        reachedAtCurrentBoostTotal: acceptedCount > 0 ? new Date() : undefined,
        updatedAt: new Date(),
      })
      .where(eq(listings.id, listingId))
      .returning({ total: listings.totalValidBoosts });

    return {
      total: updated.total,
      acceptedCount,
      rejectedCount: inserted.filter((event) => event.status === "rejected").length,
    };
  });

  if (!result) {
    return NextResponse.json({ error: "listing_not_found" }, { status: 404 });
  }

  const leaderboard = await getLeaderboard();
  const rank = leaderboard.findIndex((listing) => listing.id === listingId) + 1;
  const response = NextResponse.json({ ...result, rank });
  setIdentityCookies(response, identity);
  return response;
}
