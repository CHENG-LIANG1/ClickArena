import { type NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db/client";
import { listings } from "@/db/schema";
import {
  canonicalizePublicUrl,
  createLinkPreview,
  normalizePublicUrl,
} from "@/lib/link-preview";
import { isSameOrigin } from "@/lib/request-identity";

const schema = z.object({ url: z.string().url().max(2048) });

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "origin_not_allowed" }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_url" }, { status: 400 });
  }

  try {
    const canonicalUrl = canonicalizePublicUrl(
      normalizePublicUrl(parsed.data.url),
    ).toString();
    const [existing] = await db
      .select({ status: listings.status })
      .from(listings)
      .where(eq(listings.canonicalUrl, canonicalUrl))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: "already_submitted", existingStatus: existing.status },
        { status: 409 },
      );
    }

    const preview = await createLinkPreview(parsed.data.url);
    return NextResponse.json({ preview });
  } catch (error) {
    const message = error instanceof Error ? error.message : "preview_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
