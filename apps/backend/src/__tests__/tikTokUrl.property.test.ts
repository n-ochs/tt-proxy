import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { parseTikTokUrl, formatTikTokUrl } from "../lib/tikTokUrl";

/**
 * Validates: Requirement 8.1
 * Property 2: URL Parse/Format Round-Trip
 * formatTikTokUrl(parseTikTokUrl(url)) === url for all generated canonical URLs
 */

const canonicalTikTokUrl = fc
  .record({
    username: fc.stringMatching(/^[a-zA-Z][\w.]{0,19}$/),
    videoId: fc.stringMatching(/^\d{1,19}$/),
  })
  .map(({ username, videoId }) => `https://www.tiktok.com/@${username}/video/${videoId}`);

describe("tikTokUrl property tests", () => {
  it("should round-trip: formatTikTokUrl(parseTikTokUrl(url)) === url", () => {
    fc.assert(
      fc.property(canonicalTikTokUrl, (url) => {
        const parts = parseTikTokUrl(url);
        const reconstructed = formatTikTokUrl(parts);
        expect(reconstructed).toBe(url);
      })
    );
  });

  /**
   * Validates: Requirement 1.4
   * Property 4: Invalid URLs Rejected by Validator
   * parseTikTokUrl throws for all generated non-TikTok strings
   */
  it("should reject non-TikTok strings", () => {
    const nonTikTokString = fc.string().filter(
      (s) => !s.includes("tiktok.com/@") || !s.includes("/video/")
    );

    fc.assert(
      fc.property(nonTikTokString, (input) => {
        expect(() => parseTikTokUrl(input)).toThrow("Invalid TikTok video URL");
      })
    );
  });
});
