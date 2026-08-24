import { describe, expect, it } from "vitest";

import {
  canonicalizePublicUrl,
  classifyLink,
  normalizePublicUrl,
} from "./link-preview";

describe("normalizePublicUrl", () => {
  it("removes tracking parameters, fragments, and trailing slashes", () => {
    const url = normalizePublicUrl(
      "https://example.com/work///?utm_source=xme&id=42#comments",
    );

    expect(url.toString()).toBe("https://example.com/work?id=42");
  });

  it("adds https to a domain entered without a protocol", () => {
    expect(normalizePublicUrl("google.com").toString()).toBe("https://google.com/");
    expect(normalizePublicUrl("example.com/work").toString()).toBe(
      "https://example.com/work",
    );
  });

  it("rejects unsafe protocols and embedded credentials", () => {
    expect(() => normalizePublicUrl("file:///etc/passwd")).toThrow(
      "unsupported_protocol",
    );
    expect(() => normalizePublicUrl("https://user:secret@example.com")).toThrow(
      "credentials_not_allowed",
    );
  });
});

describe("canonicalizePublicUrl", () => {
  it("deduplicates protocol, www, tracking parameters, query order, and fragments", () => {
    const first = canonicalizePublicUrl(
      normalizePublicUrl("http://www.example.com/work/?b=2&utm_source=x&a=1#top"),
    );
    const second = canonicalizePublicUrl(
      normalizePublicUrl("https://example.com/work?a=1&b=2"),
    );

    expect(first.toString()).toBe("https://example.com/work?a=1&b=2");
    expect(first.toString()).toBe(second.toString());
  });

  it("treats equivalent X links as one URL", () => {
    const twitter = canonicalizePublicUrl(
      normalizePublicUrl("http://twitter.com/OpenAI/STATUS/123?s=20&t=share"),
    );
    const x = canonicalizePublicUrl(
      normalizePublicUrl("https://x.com/openai/status/123"),
    );

    expect(twitter.toString()).toBe("https://x.com/openai/status/123");
    expect(twitter.toString()).toBe(x.toString());
  });

  it("ignores Xiaohongshu share parameters", () => {
    const shared = canonicalizePublicUrl(
      normalizePublicUrl(
        "https://www.xiaohongshu.com/explore/abc123?xsec_token=one&xsec_source=pc_share",
      ),
    );
    const clean = canonicalizePublicUrl(
      normalizePublicUrl("https://xiaohongshu.com/explore/abc123"),
    );

    expect(shared.toString()).toBe("https://xiaohongshu.com/explore/abc123");
    expect(shared.toString()).toBe(clean.toString());
  });

  it("deduplicates GitHub repository subpages and tracking links", () => {
    const issue = canonicalizePublicUrl(
      normalizePublicUrl("https://www.github.com/OpenAI/openai-node/issues/123?utm_source=share"),
    );
    const repository = canonicalizePublicUrl(
      normalizePublicUrl("https://github.com/openai/openai-node"),
    );

    expect(issue.toString()).toBe("https://github.com/openai/openai-node");
    expect(issue.toString()).toBe(repository.toString());
  });
});

describe("classifyLink", () => {
  it.each([
    ["https://x.com/openai/status/123", "x_post", "@openai"],
    ["https://twitter.com/openai", "x_profile", "@openai"],
    ["https://github.com/openai", "github_profile", "@openai"],
    ["https://github.com/openai/openai-node", "github_repository", "@openai"],
    ["https://www.xiaohongshu.com/explore/abc123", "xiaohongshu_post", null],
    [
      "https://www.xiaohongshu.com/user/profile/abc123",
      "xiaohongshu_profile",
      null,
    ],
    ["https://example.com/project", "website", null],
  ])("classifies %s as %s", (rawUrl, expectedType, expectedHandle) => {
    const preview = classifyLink(new URL(rawUrl));

    expect(preview.type).toBe(expectedType);
    expect(preview.creatorHandle).toBe(expectedHandle);
  });
});
