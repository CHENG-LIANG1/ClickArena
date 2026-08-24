"use client";

import { ExternalLink, Zap } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import type { MouseEvent } from "react";

import type { getMessages } from "@/lib/i18n";
import type { ArenaListing, Locale } from "@/lib/types";
import { getComboTier } from "@/lib/combo";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PlatformIcon, shouldShowPlatformIcon } from "./platform-icon";

type Copy = ReturnType<typeof getMessages>;

export function LeaderboardCard({
  listing,
  rank,
  locale,
  copy,
  combo,
  settledCombo,
  settlementKey,
  onVisit,
  onBoost,
}: {
  listing: ArenaListing;
  rank: number;
  locale: Locale;
  copy: Copy;
  combo: number;
  settledCombo: number;
  settlementKey: number;
  onVisit: () => void;
  onBoost: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const title = locale === "zh" ? listing.titleZh : listing.titleEn;
  const category = copy.categories[listing.category as keyof typeof copy.categories] || listing.category;
  const format = new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en-US");
  const comboTier = getComboTier(combo);
  const settlementTier = getComboTier(settledCombo);
  const effectTier = comboTier || settlementTier;

  return (
    <motion.article
      layout
      className={`leaderboard-card rank-${rank} ${listing.coverUrl ? "has-cover" : "no-cover"} ${listing.primaryLinkTargetId ? "has-link" : ""} ${combo > 1 ? "is-combo" : ""} ${settledCombo > 1 ? "is-settling" : ""} ${effectTier ? `combo-tier-${effectTier}` : ""}`}
      transition={{ layout: { type: "spring", stiffness: 430, damping: 38 } }}
      aria-label={`${copy.rank} ${rank}: ${title}`}
    >
      {listing.primaryLinkTargetId && (
        <a
          className="card-link-overlay"
          href={`/go/${listing.primaryLinkTargetId}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onVisit}
          aria-label={`${copy.visit}: ${title}`}
        />
      )}
      <div className="rank-cell">
        <strong>#{rank}</strong>
      </div>
      {listing.coverUrl && (
        <div className="artwork-cover">
          <Image src={listing.coverUrl} alt="" fill sizes="(max-width: 700px) 110px, 220px" />
        </div>
      )}
      <div className="work-copy">
        <div className="title-line">
          <h2 title={title}>{title}</h2>
          <span>{listing.creatorHandle}</span>
          {shouldShowPlatformIcon(listing.primaryLinkType) && listing.primaryPlatform && (
            <span
              className={`profile-platform platform-${listing.primaryPlatform}`}
              aria-label={listing.primaryPlatform === "x" ? copy.xProfile : listing.primaryPlatform === "github" ? copy.githubLink : copy.xiaohongshuProfile}
              title={listing.primaryPlatform === "x" ? copy.xProfile : listing.primaryPlatform === "github" ? copy.githubLink : copy.xiaohongshuProfile}
            >
              <PlatformIcon platform={listing.primaryPlatform} />
            </span>
          )}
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
          <span className="category-badge">{category}</span>
        </div>
        {listing.primaryLinkTargetId && (
          <Button asChild variant="link" size="sm" className="visit-button">
            <a
              href={`/go/${listing.primaryLinkTargetId}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onVisit}
            >
              {copy.visit}
              <ExternalLink data-icon="inline-end" aria-hidden="true" />
            </a>
          </Button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {combo > 1 ? (
          <motion.div
            key="combo-active"
            className="combo-float"
            initial={{ opacity: 0, x: -8, scale: 0.86 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 6, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 620, damping: 28 }}
          >
            <Badge className="combo-label">
              <span>{copy.combo}</span>
              <strong>×{combo}</strong>
            </Badge>
          </motion.div>
        ) : settledCombo > 1 ? (
          <motion.div
            key={`settlement-${settlementKey}`}
            className="combo-float combo-settlement"
            role="status"
            initial={{ opacity: 0, x: -10, scale: 0.62, rotate: -4 }}
            animate={{ opacity: 1, x: 0, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, x: 8, scale: 1.08 }}
            transition={{ type: "spring", stiffness: 520, damping: 24 }}
          >
            <span>{copy.comboSettled}</span>
            <strong>×{settledCombo}</strong>
          </motion.div>
        ) : null}
      </AnimatePresence>
      <div className="card-actions">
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
      <div key={`energy-${combo}-${settlementKey}`} className="card-energy" aria-hidden="true" />
    </motion.article>
  );
}
