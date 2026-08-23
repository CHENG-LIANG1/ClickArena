import { eq, sql } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { db } from "@/db/client";
import {
  pageViewEvents,
  siteCounters,
  visitors,
  visitorSessions,
} from "@/db/schema";
import { getPublicStats } from "@/lib/arena-data";
import {
  getRequestIdentity,
  isSameOrigin,
  setIdentityCookies,
} from "@/lib/request-identity";

const schema = z.object({
  path: z.string().startsWith("/").max(500),
  referrer: z.string().max(2048).optional().nullable(),
  locale: z.enum(["zh", "en"]),
});

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "origin_not_allowed" }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_event" }, { status: 400 });
  }

  const identity = getRequestIdentity(request);
  await db.transaction(async (tx) => {
    const insertedVisitors = await tx
      .insert(visitors)
      .values({ id: identity.visitorId })
      .onConflictDoUpdate({
        target: visitors.id,
        set: { lastSeenAt: new Date() },
      })
      .returning({ id: visitors.id, firstSeenAt: visitors.firstSeenAt });
    await tx
      .insert(visitorSessions)
      .values({ id: identity.sessionId, visitorId: identity.visitorId })
      .onConflictDoUpdate({
        target: visitorSessions.id,
        set: { lastSeenAt: new Date() },
      });
    await tx.insert(pageViewEvents).values({
      visitorId: identity.visitorId,
      sessionId: identity.sessionId,
      path: parsed.data.path,
      referrer: parsed.data.referrer || null,
      locale: parsed.data.locale,
    });
    await tx
      .update(siteCounters)
      .set({
        totalPageViews: sql`${siteCounters.totalPageViews} + 1`,
        totalVisitors: identity.isNewVisitor
          ? sql`${siteCounters.totalVisitors} + 1`
          : siteCounters.totalVisitors,
        updatedAt: new Date(),
      })
      .where(eq(siteCounters.id, 1));
    void insertedVisitors;
  });

  const response = NextResponse.json({ stats: await getPublicStats() });
  setIdentityCookies(response, identity);
  return response;
}
