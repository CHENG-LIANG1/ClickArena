import { and, eq, sql } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { db } from "@/db/client";
import { linkTargets, linkVisitEvents, siteCounters } from "@/db/schema";
import { getRequestIdentity, setIdentityCookies } from "@/lib/request-identity";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ linkTargetId: string }> },
) {
  const { linkTargetId } = await context.params;
  if (!z.string().uuid().safeParse(linkTargetId).success) {
    return NextResponse.json({ error: "link_not_found" }, { status: 404 });
  }

  const identity = getRequestIdentity(request);
  const target = await db.transaction(async (tx) => {
    const [link] = await tx
      .select()
      .from(linkTargets)
      .where(and(eq(linkTargets.id, linkTargetId), eq(linkTargets.isActive, true)))
      .limit(1);
    if (!link) return null;

    const [existing] = await tx
      .select({ id: linkVisitEvents.id })
      .from(linkVisitEvents)
      .where(
        and(
          eq(linkVisitEvents.linkTargetId, linkTargetId),
          eq(linkVisitEvents.visitorId, identity.visitorId),
        ),
      )
      .limit(1);
    await tx.insert(linkVisitEvents).values({
      linkTargetId,
      visitorId: identity.visitorId,
      sessionId: identity.sessionId,
      referrer: request.headers.get("referer"),
    });
    await tx
      .update(linkTargets)
      .set({
        totalVisits: sql`${linkTargets.totalVisits} + 1`,
        uniqueVisitors: existing
          ? linkTargets.uniqueVisitors
          : sql`${linkTargets.uniqueVisitors} + 1`,
      })
      .where(eq(linkTargets.id, linkTargetId));
    await tx
      .update(siteCounters)
      .set({
        totalOutboundVisits: sql`${siteCounters.totalOutboundVisits} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(siteCounters.id, 1));
    return link;
  });

  if (!target) {
    return NextResponse.json({ error: "link_not_found" }, { status: 404 });
  }

  const response = new NextResponse(null, {
    status: 302,
    headers: { Location: target.url, "Cache-Control": "no-store" },
  });
  setIdentityCookies(response, identity);
  return response;
}
