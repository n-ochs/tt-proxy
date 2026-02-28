import { describe, it, expect, vi, beforeEach } from "vitest";
import { extractVideoStreamUrl } from "../services/videoExtractor";

/**
 * Helper to build a TikTok-like HTML page with the rehydration script tag.
 */
function buildHtml(jsonData: object): string {
  return `<!DOCTYPE html><html><head>
<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify(jsonData)}</script>
</head><body></body></html>`;
}

describe("videoExtractor", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("should extract the video stream URL from valid page data", async () => {
    const expectedUrl = "https://v16-webapp-prime.tiktok.com/video/tos/abc123.mp4";
    const html = buildHtml({
      __DEFAULT_SCOPE__: {
        "webapp.video-detail": {
          itemInfo: {
            itemStruct: {
              video: {
                playAddr: expectedUrl,
              },
            },
          },
        },
      },
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(html, { status: 200 })
    );

    const result = await extractVideoStreamUrl("https://www.tiktok.com/@user/video/123");
    expect(result.streamUrl).toBe(expectedUrl);
    expect(typeof result.cookies).toBe("string");
  });

  it("should throw when the rehydration script tag is missing", async () => {
    const html = "<!DOCTYPE html><html><head></head><body>No script here</body></html>";

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(html, { status: 200 })
    );

    await expect(
      extractVideoStreamUrl("https://www.tiktok.com/@user/video/123")
    ).rejects.toThrow("Video data not found on page");
  });

  it("should throw when playAddr is missing from the JSON data", async () => {
    const html = buildHtml({
      __DEFAULT_SCOPE__: {
        "webapp.video-detail": {
          itemInfo: {
            itemStruct: {
              video: {},
            },
          },
        },
      },
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(html, { status: 200 })
    );

    await expect(
      extractVideoStreamUrl("https://www.tiktok.com/@user/video/123")
    ).rejects.toThrow("Video stream URL not found in page data");
  });

  it("should throw with HTTP status when TikTok returns an error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("Not Found", { status: 404, statusText: "Not Found" })
    );

    await expect(
      extractVideoStreamUrl("https://www.tiktok.com/@user/video/123")
    ).rejects.toThrow("TikTok returned HTTP 404");
  });
});
