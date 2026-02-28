import type { TikTokUrlParts } from "@tiktok-clean-viewer/shared";

const VIDEO_URL_RE = /^https?:\/\/(www\.)?tiktok\.com\/@([\w.]+)\/video\/(\d+)/;

export function parseTikTokUrl(url: string): TikTokUrlParts {
  const match = url.match(VIDEO_URL_RE);
  if (!match) throw new Error("Invalid TikTok video URL");
  return { username: match[2], videoId: match[3] };
}

export function formatTikTokUrl(parts: TikTokUrlParts): string {
  return `https://www.tiktok.com/@${parts.username}/video/${parts.videoId}`;
}
