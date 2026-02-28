import { Hono } from "hono";
import { resolveUrl } from "../services/urlResolver";
import { stripParams } from "../services/paramStripper";
import { extractVideoStreamUrl } from "../services/videoExtractor";
import { proxyVideoStream } from "../services/videoProxy";

export const videoRoute = new Hono();

// POST /api/video — accepts { url: string }, proxies video bytes directly
videoRoute.post("/video", async (c) => {
  try {
    const { url } = await c.req.json<{ url: string }>();

    // 1. Resolve shortened URL
    const resolved = await resolveUrl(url);

    // 2. Strip tracking params
    const canonical = stripParams(resolved);

    // 3. Extract video stream URL + cookies from TikTok page
    const { streamUrl, cookies } = await extractVideoStreamUrl(canonical);

    // 4. Proxy video bytes back using the cookies from the page fetch
    return proxyVideoStream(c, streamUrl, cookies);
  } catch (e: any) {
    return c.json({ error: e.message || "Unknown error" }, 500);
  }
});

// GET /api/stream?url=<encodedStreamUrl> — streams video bytes for <video src="">
videoRoute.get("/stream", async (c) => {
  try {
    const streamUrl = c.req.query("url");
    if (!streamUrl) return c.json({ error: "Missing url parameter" }, 400);
    return proxyVideoStream(c, streamUrl);
  } catch (e: any) {
    return c.json({ error: e.message || "Unknown error" }, 500);
  }
});
