import { createHash, randomUUID } from "node:crypto";

import type { NextRequest, NextResponse } from "next/server";

const VISITOR_COOKIE = "arena_vid";
const SESSION_COOKIE = "arena_sid";

export function getRequestIdentity(request: NextRequest) {
  const visitorId = request.cookies.get(VISITOR_COOKIE)?.value ?? randomUUID();
  const sessionId = request.cookies.get(SESSION_COOKIE)?.value ?? randomUUID();
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip") || "local";
  const salt = process.env.VISITOR_HASH_SALT || "development-only";
  const ipHash = createHash("sha256")
    .update(`${salt}:${new Date().toISOString().slice(0, 10)}:${ip}`)
    .digest("hex");

  return {
    visitorId,
    sessionId,
    ipHash,
    isNewVisitor: !request.cookies.has(VISITOR_COOKIE),
    isNewSession: !request.cookies.has(SESSION_COOKIE),
  };
}

export function setIdentityCookies(
  response: NextResponse,
  identity: ReturnType<typeof getRequestIdentity>,
) {
  const secure = process.env.NODE_ENV === "production";
  response.cookies.set(VISITOR_COOKIE, identity.visitorId, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  response.cookies.set(SESSION_COOKIE, identity.sessionId, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 30,
  });
}

export function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const originUrl = new URL(origin);
    const requestHost =
      request.headers.get("x-forwarded-host") || request.headers.get("host") || request.nextUrl.host;
    const requestProtocol =
      request.headers.get("x-forwarded-proto") || request.nextUrl.protocol.replace(":", "");
    return originUrl.host === requestHost && originUrl.protocol === `${requestProtocol}:`;
  } catch {
    return false;
  }
}
