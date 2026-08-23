import { describe, expect, it } from "vitest";

import { classifyLink, normalizePublicUrl } from "./link-preview";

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

describe("classifyLink", () => {
  it.each([
    ["https://x.com/openai/status/123", "x_post", "@openai"],
    ["https://twitter.com/openai", "x_profile", "@openai"],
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
