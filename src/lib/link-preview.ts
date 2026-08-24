import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import * as cheerio from "cheerio";

import type { LinkPreview } from "./types";
import { identifySupportedLink, normalizeHttpUrlInput } from "./url";

const TRACKING_PARAMS = new Set([
  "dclid",
  "fbclid",
  "gclid",
  "igshid",
  "mc_cid",
  "mc_eid",
  "msclkid",
  "ref_src",
]);

function removeTrackingParams(url: URL) {
  for (const key of [...url.searchParams.keys()]) {
    const normalized = key.toLowerCase();
    if (normalized.startsWith("utm_") || TRACKING_PARAMS.has(normalized)) {
      url.searchParams.delete(key);
    }
  }
}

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
  removeTrackingParams(url);
  url.searchParams.sort();
  if (url.pathname !== "/") url.pathname = url.pathname.replace(/\/+$/, "");
  return url;
}

export function canonicalizePublicUrl(input: URL) {
  const url = new URL(input);
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const parts = url.pathname.split("/").filter(Boolean);

  url.protocol = "https:";
  url.hostname = host;
  url.port = "";
  url.hash = "";
  removeTrackingParams(url);

  if (host === "x.com" || host === "twitter.com") {
    url.hostname = "x.com";
    url.search = "";
    if (parts[0]) parts[0] = parts[0].toLowerCase();
    if (parts[1]?.toLowerCase() === "status") parts[1] = "status";
    url.pathname = parts.length ? `/${parts.join("/")}` : "/";
  } else if (host === "github.com" && identifySupportedLink(url).platform === "github") {
    url.search = "";
    url.pathname = `/${parts.slice(0, identifySupportedLink(url).type === "github_repository" ? 2 : 1).map((part) => part.toLowerCase()).join("/")}`;
  } else if (host === "xiaohongshu.com" || host.endsWith(".xiaohongshu.com")) {
    url.hostname = "xiaohongshu.com";
    url.search = "";
  }

  url.searchParams.sort();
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
  const canonicalUrl = canonicalizePublicUrl(url).toString();
  return {
    url: url.toString(),
    canonicalUrl,
    ...identifySupportedLink(url),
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
      headers: { "user-agent": "Click-Arena-Link-Preview/1.0" },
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
    const fetchedTitle =
      $('meta[property="og:title"]').attr("content")?.trim() ||
      $("title").first().text().trim() ||
      url.hostname;
    const githubParts = url.pathname.split("/").filter(Boolean);
    const title = classified.platform === "github"
      ? classified.type === "github_repository"
        ? githubParts.slice(0, 2).join("/")
        : fetchedTitle.replace(/\s*[·|]\s*GitHub.*$/i, "").trim() || `@${githubParts[0]}`
      : fetchedTitle;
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
    if (classified.platform === "github") {
      const parts = url.pathname.split("/").filter(Boolean);
      const repository = classified.type === "github_repository";
      return {
        ...classified,
        title: repository ? parts.slice(0, 2).join("/") : `@${parts[0]} on GitHub`,
        description: repository ? "GitHub repository" : "GitHub profile",
        imageUrl: null,
      };
    }
    return {
      ...classified,
      title: url.hostname,
      description: url.pathname === "/" ? url.hostname : url.pathname,
      imageUrl: null,
    };
  }
}
