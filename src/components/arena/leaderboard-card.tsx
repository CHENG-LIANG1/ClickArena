"use client";

import { ExternalLink, Zap } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import type { MouseEvent } from "react";

import type { getMessages } from "@/lib/i18n";
import type { ArenaListing, Locale } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Copy = ReturnType<typeof getMessages>;

export function LeaderboardCard({
  listing,
  rank,
  locale,
  copy,
  combo,
  pending,
  onBoost,
}: {
  listing: ArenaListing;
  rank: number;
  locale: Locale;
  copy: Copy;
  combo: number;
  pending: number;
  onBoost: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const title = locale === "zh" ? listing.titleZh : listing.titleEn;
  const category = copy.categories[listing.category as keyof typeof copy.categories] || listing.category;
  const format = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en-US");

  return (
    <motion.article
      layout
      className={`leaderboard-card rank-${rank} ${combo > 1 ? "is-combo" : ""}`}
      transition={{ layout: { type: "spring", stiffness: 430, damping: 38 } }}
      aria-label={`${copy.rank} ${rank}: ${title}`}
    >
      <div className="rank-cell">
        <strong>#{rank}</strong>
      </div>
      <div className="artwork-cover">
        <Image src={listing.coverUrl} alt="" fill sizes="(max-width: 700px) 110px, 220px" />
      </div>
      <div className="work-copy">
        <div className="title-line">
          <h2 title={title}>{title}</h2>
          <span>{listing.creatorHandle}</span>
        </div>
        <div className="work-data">
          <span className="boost-total">
            <strong>{format.format(listing.totalValidBoosts)}</strong>
            <small>{locale === "zh" ? "助推" : "boosts"}</small>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong>{format.format(listing.totalVisits)}</strong>
            <small>{copy.visits}</small>
          </span>
          <span aria-hidden="true">·</span>
          <Badge variant="ghost" className="category-badge">{category}</Badge>
        </div>
      </div>
      <div className="card-actions">
        {combo > 1 && (
          <motion.div
            initial={{ opacity: 0, y: 5, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
          >
            <Badge className="combo-label">{copy.combo} ×{combo}</Badge>
          </motion.div>
        )}
        {pending > 0 && <Badge variant="secondary" className="pending-count">+{pending} {copy.pending}</Badge>}
        {listing.primaryLinkTargetId ? (
          <Button asChild variant="link" size="sm" className="visit-button">
            <a href={`/go/${listing.primaryLinkTargetId}`} target="_blank" rel="noopener noreferrer">
              {copy.visit}
              <ExternalLink data-icon="inline-end" aria-hidden="true" />
            </a>
          </Button>
        ) : (
          <span className="visit-button is-disabled">{copy.visit}</span>
        )}
        <motion.button
          type="button"
          className={cn(buttonVariants({ size: "lg" }), "boost-button")}
          onClick={onBoost}
          whileTap={{ scale: 0.94 }}
          transition={{ type: "spring", stiffness: 700, damping: 24 }}
        >
          <Zap aria-hidden="true" />
          <span>{copy.boost}</span>
        </motion.button>
      </div>
      <div className="card-energy" aria-hidden="true" />
    </motion.article>
  );
}
