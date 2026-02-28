import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { stripParams } from "../services/paramStripper";

/**
 * Validates: Requirements 3.3
 * Property 1: Param Stripping Idempotence
 * stripParams(stripParams(url)) === stripParams(url) for all generated TikTok URLs
 */

const tiktokUrlWithParams = fc
  .record({
    username: fc.stringMatching(/^[a-zA-Z][\w.]{0,19}$/),
    videoId: fc.stringMatching(/^\d{1,19}$/),
    queryString: fc.webQueryParameters(),
  })
  .map(({ username, videoId, queryString }) => {
    const base = `https://www.tiktok.com/@${username}/video/${videoId}`;
    return queryString ? `${base}?${queryString}` : base;
  });

describe("stripParams property tests", () => {
  it("should be idempotent: stripParams(stripParams(url)) === stripParams(url)", () => {
    fc.assert(
      fc.property(tiktokUrlWithParams, (url) => {
        const once = stripParams(url);
        const twice = stripParams(once);
        expect(twice).toBe(once);
      })
    );
  });

  /**
   * Validates: Requirements 3.2
   * Property 3: Param Stripping Preserves Path
   * The path portion of stripParams(url) equals the path portion of the original URL
   */
  it("should preserve the path portion of the URL", () => {
    fc.assert(
      fc.property(tiktokUrlWithParams, (url) => {
        const stripped = stripParams(url);
        const originalPath = url.split("?")[0];
        expect(stripped).toBe(originalPath);
      })
    );
  });
});
