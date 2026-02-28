import { OUTBOUND_HEADERS, RESOLVE_TIMEOUT_MS, MAX_REDIRECTS } from "../lib/constants";

const SHORTENED_PATTERN = /^https?:\/\/(www\.)?tiktok\.com\/t\/[\w]+\/?$/;
const CANONICAL_PATTERN = /^https?:\/\/(www\.)?tiktok\.com\/@[\w.]+\/video\/\d+/;

export async function resolveUrl(url: string): Promise<string> {
  if (CANONICAL_PATTERN.test(url)) return url;
  if (!SHORTENED_PATTERN.test(url)) throw new Error("Not a valid TikTok URL");

  let current = url;
  for (let i = 0; i < MAX_REDIRECTS; i++) {
    const res = await fetch(current, {
      method: "HEAD",
      headers: OUTBOUND_HEADERS,
      redirect: "manual",
      signal: AbortSignal.timeout(RESOLVE_TIMEOUT_MS),
    });

    const location = res.headers.get("location");
    if (!location) break;
    current = location;

    if (CANONICAL_PATTERN.test(current)) return current;
  }

  if (!CANONICAL_PATTERN.test(current)) {
    throw new Error("Could not resolve shortened URL to a valid TikTok video URL");
  }
  return current;
}
