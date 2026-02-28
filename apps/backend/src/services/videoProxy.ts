import type { Context } from "hono";
import { PROXY_TIMEOUT_MS } from "../lib/constants";

export async function proxyVideoStream(
  c: Context,
  streamUrl: string,
  cookies?: string,
): Promise<Response> {
  const headers: Record<string, string> = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    Accept: "*/*",
    "Accept-Language": "en-US,en;q=0.5",
    Referer: "https://www.tiktok.com/",
    Origin: "https://www.tiktok.com",
  };

  if (cookies) {
    headers["Cookie"] = cookies;
  }

  const upstream = await fetch(streamUrl, {
    headers,
    redirect: "follow",
    signal: AbortSignal.timeout(PROXY_TIMEOUT_MS),
  });

  if (!upstream.ok) {
    return c.json({ error: `Upstream CDN error: ${upstream.status}` }, 502);
  }

  const contentType = upstream.headers.get("content-type") || "video/mp4";
  const contentLength = upstream.headers.get("content-length");

  const responseHeaders: Record<string, string> = {
    "Content-Type": contentType,
    "Cache-Control": "no-store",
  };
  if (contentLength) {
    responseHeaders["Content-Length"] = contentLength;
  }

  return new Response(upstream.body, { headers: responseHeaders });
}
