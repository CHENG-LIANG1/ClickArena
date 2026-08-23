import { nanoid } from "nanoid";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { db } from "@/db/client";
import { linkTargets, listings } from "@/db/schema";
import { createLinkPreview } from "@/lib/link-preview";
import { isSameOrigin } from "@/lib/request-identity";

const schema = z.object({
  url: z.string().url().max(2048),
  title: z.string().trim().min(1).max(120),
  creatorName: z.string().trim().min(1).max(80),
});

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "origin_not_allowed" }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_submission" }, { status: 400 });
  }

  try {
    const preview = await createLinkPreview(parsed.data.url);
    const approved = process.env.AUTO_APPROVE_SUBMISSIONS === "true";
    const id = crypto.randomUUID();
    const slug = `${parsed.data.title
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "ai-work"}-${nanoid(6).toLowerCase()}`;

    const created = await db.transaction(async (tx) => {
      const [listing] = await tx
        .insert(listings)
        .values({
          id,
          slug,
          canonicalUrl: preview.canonicalUrl,
          originalUrl: preview.url,
          titleZh: parsed.data.title,
          titleEn: parsed.data.title,
          descriptionZh: preview.description,
          descriptionEn: preview.description,
          coverUrl: preview.imageUrl?.startsWith("/")
            ? preview.imageUrl
            : "/artworks/model-dreamwalk.png",
          creatorName: parsed.data.creatorName,
          creatorHandle: preview.creatorHandle || `@${parsed.data.creatorName.replace(/\s+/g, "")}`,
          category: preview.type === "website" ? "website" : "art",
          status: approved ? "approved" : "pending",
          approvedAt: approved ? new Date() : null,
        })
        .returning();

      const [target] = await tx
        .insert(linkTargets)
        .values({
          listingId: listing.id,
          kind: "primary",
          platform: preview.platform,
          labelZh: "访问作品",
          labelEn: "Visit work",
          url: preview.url,
          canonicalUrl: preview.canonicalUrl,
        })
        .returning();

      return { listing, target };
    });

    return NextResponse.json(
      {
        listing: {
          ...created.listing,
          approvedAt: created.listing.approvedAt?.toISOString() ?? null,
          primaryLinkTargetId: created.target.id,
          totalVisits: 0,
          uniqueVisitors: 0,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "submission_failed";
    const isDuplicate = message.includes("canonical_url") || message.includes("unique");
    return NextResponse.json(
      { error: isDuplicate ? "already_submitted" : "submission_failed" },
      { status: isDuplicate ? 409 : 500 },
    );
  }
}
