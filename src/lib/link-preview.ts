import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import * as cheerio from "cheerio";

import type { LinkPreview } from "./types";
import { normalizeHttpUrlInput } from "./url";

function isPrivateAddress(address: string) {
  const normalized = address.toLowerCase();
  return (
    normalized === "::1" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe80:") ||
    /^127\./.test(address) ||
    /^10\./.test(address) ||
    /^192\.168\./.test(address) ||
    /^169\.254\./.test(address) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(address)
  );
}

export function normalizePublicUrl(input: string) {
  const url = normalizeHttpUrlInput(input);
  if (url.username || url.password) throw new Error("credentials_not_allowed");
  url.hash = "";
  ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid"].forEach(
    (key) => url.searchParams.delete(key),
  );
  if (url.pathname !== "/") url.pathname = url.pathname.replace(/\/+$/, "");
  return url;
}

async function assertPublicHost(url: URL) {
  const hostname = url.hostname.toLowerCase();
  if (hostname === "localhost" || hostname.endsWith(".local")) {
    throw new Error("private_host");
  }
  if (isIP(hostname) && isPrivateAddress(hostname)) throw new Error("private_host");
  const addresses = await lookup(hostname, { all: true });
  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) {
    throw new Error("private_host");
  }
}

export function classifyLink(url: URL): Omit<LinkPreview, "title" | "description" | "imageUrl"> {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "x.com" || host === "twitter.com") {
    const handle = parts[0] ? `@${parts[0]}` : null;
    const isPost = parts[1] === "status" && Boolean(parts[2]);
    return {
      url: url.toString(),
      canonicalUrl: url.toString(),
      platform: "x",
      type: isPost ? "x_post" : "x_profile",
      creatorHandle: handle,
    };
  }

  if (host === "xiaohongshu.com" || host.endsWith(".xiaohongshu.com") || host === "xhslink.com") {
    const isProfile = url.pathname.includes("/user/profile/");
    return {
      url: url.toString(),
      canonicalUrl: url.toString(),
      platform: "xiaohongshu",
      type: isProfile ? "xiaohongshu_profile" : "xiaohongshu_post",
      creatorHandle: null,
    };
  }

  return {
    url: url.toString(),
    canonicalUrl: url.toString(),
    platform: "website",
    type: "website",
    creatorHandle: null,
  };
}

export async function createLinkPreview(input: string): Promise<LinkPreview> {
  const url = normalizePublicUrl(input);
  await assertPublicHost(url);
  const classified = classifyLink(url);

  if (classified.platform === "x") {
    const label = classified.type === "x_post" ? "X post" : "X profile";
    return {
      ...classified,
      title: classified.creatorHandle ? `${label} · ${classified.creatorHandle}` : label,
      description: url.hostname,
      imageUrl: null,
    };
  }

  if (classified.platform === "xiaohongshu") {
    const label = classified.type === "xiaohongshu_profile" ? "小红书主页" : "小红书帖子";
    return { ...classified, title: label, description: url.hostname, imageUrl: null };
  }

  try {
    const response = await fetch(url, {
      headers: { "user-agent": "AI-Arena-Link-Preview/1.0" },
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    const contentType = response.headers.get("content-type") || "";
    const length = Number(response.headers.get("content-length") || 0);
    if (!response.ok || !contentType.includes("text/html") || length > 1_500_000) {
      throw new Error("preview_unavailable");
    }
    const html = (await response.text()).slice(0, 1_500_000);
    const $ = cheerio.load(html);
    const title =
      $('meta[property="og:title"]').attr("content")?.trim() ||
      $("title").first().text().trim() ||
      url.hostname;
    const description =
      $('meta[property="og:description"]').attr("content")?.trim() ||
      $('meta[name="description"]').attr("content")?.trim() ||
      url.hostname;
    const imageUrl = $('meta[property="og:image"]').attr("content")?.trim() || null;
    return {
      ...classified,
      title: title.slice(0, 120),
      description: description.slice(0, 240),
      imageUrl: imageUrl ? new URL(imageUrl, url).toString() : null,
    };
  } catch {
    return {
      ...classified,
      title: url.hostname,
      description: url.pathname === "/" ? url.hostname : url.pathname,
      imageUrl: null,
    };
  }
}
