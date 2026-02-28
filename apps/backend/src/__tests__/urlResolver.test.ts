import { describe, it, expect, vi, beforeEach } from "vitest";
import { resolveUrl } from "../services/urlResolver";

describe("urlResolver", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("should pass through canonical URLs without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const url = "https://www.tiktok.com/@user/video/1234567890";
    const result = await resolveUrl(url);
    expect(result).toBe(url);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("should follow a single redirect from shortened to canonical URL", async () => {
    const canonical = "https://www.tiktok.com/@creator/video/9876543210";
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(null, {
        status: 301,
        headers: { location: canonical },
      })
    );

    const result = await resolveUrl("https://www.tiktok.com/t/ZThtC1y9c/");
    expect(result).toBe(canonical);
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });

  it("should follow a chain of 2 redirects to reach canonical URL", async () => {
    const intermediate = "https://www.tiktok.com/some/intermediate/path";
    const canonical = "https://www.tiktok.com/@user123/video/1111111111";

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(null, {
          status: 301,
          headers: { location: intermediate },
        })
      )
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: canonical },
        })
      );

    const result = await resolveUrl("https://www.tiktok.com/t/ABC123/");
    expect(result).toBe(canonical);
    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
  });

  it("should throw for non-TikTok URLs", async () => {
    await expect(resolveUrl("https://example.com/video")).rejects.toThrow(
      "Not a valid TikTok URL"
    );
  });

  it("should throw after exceeding 5 redirects without reaching canonical", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    for (let i = 0; i < 5; i++) {
      fetchMock.mockResolvedValueOnce(
        new Response(null, {
          status: 301,
          headers: { location: `https://www.tiktok.com/redirect/${i}` },
        })
      );
    }

    await expect(
      resolveUrl("https://www.tiktok.com/t/REDIRECT5/")
    ).rejects.toThrow(
      "Could not resolve shortened URL to a valid TikTok video URL"
    );
    expect(globalThis.fetch).toHaveBeenCalledTimes(5);
  });
});
