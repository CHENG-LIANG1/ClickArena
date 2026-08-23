import { type NextRequest, NextResponse } from "next/server";

import { db } from "@/db/client";
import { visitorSessions } from "@/db/schema";
import {
  getRequestIdentity,
  isSameOrigin,
  setIdentityCookies,
} from "@/lib/request-identity";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "origin_not_allowed" }, { status: 403 });
  }
  const identity = getRequestIdentity(request);
  await db
    .insert(visitorSessions)
    .values({ id: identity.sessionId, visitorId: identity.visitorId })
    .onConflictDoUpdate({
      target: visitorSessions.id,
      set: { lastSeenAt: new Date() },
    });

  const response = new NextResponse(null, { status: 204 });
  setIdentityCookies(response, identity);
  return response;
}
