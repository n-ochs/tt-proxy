import { OUTBOUND_HEADERS } from "../lib/constants";

export interface ExtractResult {
  streamUrl: string;
  cookies: string;
}

export async function extractVideoStreamUrl(canonicalUrl: string): Promise<ExtractResult> {
  const res = await fetch(canonicalUrl, {
    headers: OUTBOUND_HEADERS,
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new Error(`TikTok returned HTTP ${res.status}`);
  }

  // Capture set-cookie headers — needed to authenticate CDN requests
  const setCookies = res.headers.getSetCookie?.() ?? [];
  const cookies = setCookies
    .map((c) => c.split(";")[0])
    .join("; ");

  const html = await res.text();

  // TikTok embeds video data in a <script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"> JSON blob
  const scriptMatch = html.match(
    /<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/
  );
  if (!scriptMatch) throw new Error("Video data not found on page");

  const data = JSON.parse(scriptMatch[1]);
  const videoUrl =
    data?.__DEFAULT_SCOPE__?.["webapp.video-detail"]?.itemInfo?.itemStruct?.video?.playAddr;

  if (!videoUrl) throw new Error("Video stream URL not found in page data");
  return { streamUrl: videoUrl, cookies };
}
