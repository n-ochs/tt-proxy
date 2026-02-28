const TIKTOK_URL_RE = /^https?:\/\/(www\.)?tiktok\.com\/(t\/[\w]+\/?|@[\w.]+\/video\/\d+)/;

/**
 * Allowed TikTok CDN hostname patterns.
 * TikTok serves video from various subdomains of these.
 */
const ALLOWED_CDN_PATTERNS = [
  /^.*\.tiktokcdn\.com$/,
  /^.*\.tiktokcdn-us\.com$/,
  /^.*\.tiktok\.com$/,
  /^.*\.musical\.ly$/,
  /^.*\.byteoversea\.com$/,
  /^.*\.ibytedtos\.com$/,
  /^.*\.byteimg\.com$/,
];

export function isValidTikTokUrl(url: string): boolean {
  return TIKTOK_URL_RE.test(url);
}

export function isAllowedCdnUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname;
    return ALLOWED_CDN_PATTERNS.some((pattern) => pattern.test(hostname));
  } catch {
    return false;
  }
}
