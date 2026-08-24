import type { LinkPlatform, LinkType } from "./types";

const GITHUB_RESERVED_PATHS = new Set([
  "about",
  "collections",
  "contact",
  "enterprise",
  "events",
  "explore",
  "features",
  "login",
  "marketplace",
  "new",
  "notifications",
  "orgs",
  "pricing",
  "search",
  "security",
  "settings",
  "signup",
  "sponsors",
  "topics",
  "trending",
]);

export function normalizeHttpUrlInput(input: string) {
  const trimmed = input.trim();
  if (!trimmed) throw new Error("invalid_url");

  const candidate = trimmed.startsWith("//")
    ? `https:${trimmed}`
    : /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
  const url = new URL(candidate);

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("unsupported_protocol");
  }

  return url;
}

export function identifySupportedLink(url: URL): {
  platform: LinkPlatform;
  type: LinkType;
  creatorHandle: string | null;
} {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "x.com" || host === "twitter.com") {
    const handle = parts[0] ? `@${parts[0]}` : null;
    const isPost = parts[1]?.toLowerCase() === "status" && Boolean(parts[2]);
    return {
      platform: "x",
      type: isPost ? "x_post" : "x_profile",
      creatorHandle: handle,
    };
  }

  if (host === "github.com" && parts[0] && !GITHUB_RESERVED_PATHS.has(parts[0].toLowerCase())) {
    return {
      platform: "github",
      type: parts[1] ? "github_repository" : "github_profile",
      creatorHandle: `@${parts[0]}`,
    };
  }

  if (host === "xiaohongshu.com" || host.endsWith(".xiaohongshu.com") || host === "xhslink.com") {
    return {
      platform: "xiaohongshu",
      type: url.pathname.includes("/user/profile/") ? "xiaohongshu_profile" : "xiaohongshu_post",
      creatorHandle: null,
    };
  }

  return { platform: "website", type: "website", creatorHandle: null };
}
