import { describe, it, expect, vi, beforeEach } from "vitest";
import { app } from "../index";

/**
 * Helper to build a TikTok-like HTML page with the rehydration script tag.
 */
function buildHtml(videoUrl: string): string {
  const data = {
    __DEFAULT_SCOPE__: {
      "webapp.video-detail": {
        itemInfo: {
          itemStruct: {
            video: {
              playAddr: videoUrl,
            },
          },
        },
      },
    },
  };
  return `<!DOCTYPE html><html><head>
<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify(data)}</script>
</head><body></body></html>`;
}

describe("Hono routes integration", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("POST /api/video success — resolves, extracts, and proxies video bytes", async () => {
    const canonicalUrl = "https://www.tiktok.com/@testuser/video/1234567890";
    const expectedStreamUrl = "https://v16-webapp-prime.tiktok.com/video/tos/abc123.mp4";
    const fakeVideoBytes = new Uint8Array([0, 1, 2, 3]);

    const fetchSpy = vi.spyOn(globalThis, "fetch");

    // First call: urlResolver follows redirect from shortened → canonical
    fetchSpy.mockResolvedValueOnce(
      new Response(null, {
        status: 301,
        headers: { location: canonicalUrl },
      })
    );

    // Second call: videoExtractor fetches the TikTok page HTML
    fetchSpy.mockResolvedValueOnce(
      new Response(buildHtml(expectedStreamUrl), { status: 200 })
    );

    // Third call: videoProxy fetches the actual video bytes from CDN
    fetchSpy.mockResolvedValueOnce(
      new Response(fakeVideoBytes, {
        status: 200,
        headers: { "content-type": "video/mp4" },
      })
    );

    const res = await app.request("/api/video", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "https://www.tiktok.com/t/ZThtC1y9c/" }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("video/mp4");
    const body = await res.arrayBuffer();
    expect(new Uint8Array(body)).toEqual(fakeVideoBytes);
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it("POST /api/video error propagation — returns 500 with error message", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("Network failure"));

    const res = await app.request("/api/video", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "https://www.tiktok.com/t/ZThtC1y9c/" }),
    });

    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body).toHaveProperty("error");
    expect(body.error).toBeTruthy();
  });

  it("POST /api/video with invalid URL — returns 400", async () => {
    const res = await app.request("/api/video", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "https://example.com/not-tiktok" }),
    });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("Not a valid TikTok URL");
  });

  it("POST /api/video with missing url — returns 400", async () => {
    const res = await app.request("/api/video", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("Missing url field");
  });

  it("POST /api/video sanitizes unknown errors", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("ECONNREFUSED 127.0.0.1:5432"));

    const res = await app.request("/api/video", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "https://www.tiktok.com/t/ZThtC1y9c/" }),
    });

    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe("Something went wrong while fetching the video");
  });

  it("CORS headers present on preflight request", async () => {
    const res = await app.request("/api/video", {
      method: "OPTIONS",
      headers: {
        Origin: "http://localhost:5173",
        "Access-Control-Request-Method": "POST",
      },
    });

    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("http://localhost:5173");
  });
});
