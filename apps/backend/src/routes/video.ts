import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { resolveUrl } from "../services/urlResolver";
import { stripParams } from "../services/paramStripper";
import { extractVideoStreamUrl } from "../services/videoExtractor";
import { proxyVideoStream } from "../services/videoProxy";
import { isValidTikTokUrl, isAllowedCdnUrl } from "../lib/validation";

export const videoRoute = new Hono();

// POST /api/video — accepts { url: string }, proxies video bytes directly
videoRoute.post(
  "/video",
  bodyLimit({
    maxSize: 4 * 1024, // 4KB — a JSON body with a URL should never be larger
    onError: (c) => c.json({ error: "Request body too large" }, 413),
  }),
  async (c) => {
    try {
      const body = await c.req.json<{ url?: string }>();
      const url = typeof body?.url === "string" ? body.url.trim() : "";

      if (!url) {
        return c.json({ error: "Missing url field" }, 400);
      }

      if (!isValidTikTokUrl(url)) {
        return c.json({ error: "Not a valid TikTok URL" }, 400);
      }

      // 1. Resolve shortened URL
      const resolved = await resolveUrl(url);

      // 2. Strip tracking params
      const canonical = stripParams(resolved);

      // 3. Extract video stream URL + cookies from TikTok page
      const { streamUrl, cookies } = await extractVideoStreamUrl(canonical);

      // 4. Validate the CDN URL to prevent SSRF
      if (!isAllowedCdnUrl(streamUrl)) {
        return c.json({ error: "Video source is not from a trusted CDN" }, 502);
      }

      // 5. Proxy video bytes back using the cookies from the page fetch
      return proxyVideoStream(c, streamUrl, cookies);
    } catch (e: any) {
      const message = isSafeError(e)
        ? e.message
        : "Something went wrong while fetching the video";
      return c.json({ error: message }, 500);
    }
  },
);

/**
 * Only surface error messages we explicitly threw.
 * Anything else gets a generic message to avoid leaking internals.
 */
const KNOWN_ERROR_PREFIXES = [
  "Not a valid TikTok URL",
  "Could not resolve",
  "TikTok returned HTTP",
  "Video data not found",
  "Video stream URL not found",
  "Upstream CDN error",
];

function isSafeError(e: unknown): e is Error {
  return (
    e instanceof Error &&
    KNOWN_ERROR_PREFIXES.some((prefix) => e.message.startsWith(prefix))
  );
}
