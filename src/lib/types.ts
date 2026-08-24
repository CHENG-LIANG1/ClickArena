export type Locale = "zh" | "en";
export type LinkPlatform = "github" | "xiaohongshu" | "x" | "website";
export type LinkType =
  | "github_profile"
  | "github_repository"
  | "xiaohongshu_post"
  | "xiaohongshu_profile"
  | "x_post"
  | "x_profile"
  | "website";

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
  status: "pending" | "approved" | "rejected";
  totalValidBoosts: number;
  totalVisits: number;
  uniqueVisitors: number;
  primaryLinkTargetId: string | null;
  primaryPlatform: LinkPlatform | null;
  primaryLinkType: LinkType | null;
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
  platform: LinkPlatform;
  type: LinkType;
  title: string;
  description: string;
  imageUrl: string | null;
  creatorHandle: string | null;
};
