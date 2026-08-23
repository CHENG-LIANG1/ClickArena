export type Locale = "zh" | "en";

export type ArenaListing = {
  id: string;
  slug: string;
  titleZh: string;
  titleEn: string;
  descriptionZh: string;
  descriptionEn: string;
  coverUrl: string;
  creatorName: string;
  creatorHandle: string;
  category: string;
  totalValidBoosts: number;
  totalVisits: number;
  uniqueVisitors: number;
  primaryLinkTargetId: string | null;
  approvedAt: string | null;
};

export type PublicStats = {
  online: number;
  visitors: number;
  pageViews: number;
  boosts: number;
  outboundVisits: number;
};

export type LinkPreview = {
  url: string;
  canonicalUrl: string;
  platform: "xiaohongshu" | "x" | "website";
  type: "xiaohongshu_post" | "xiaohongshu_profile" | "x_post" | "x_profile" | "website";
  title: string;
  description: string;
  imageUrl: string | null;
  creatorHandle: string | null;
};
