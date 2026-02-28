# Design Document

## Introduction

This document describes the technical design for TikTok Clean Viewer — a Turborepo monorepo with a Vue 3 frontend and a Hono.js backend running on Bun. The backend proxies all TikTok interactions so the user's browser never contacts TikTok directly.

## Architecture Overview

```
┌─────────────────────────────────────────────────┐
│  Turborepo Monorepo (Bun workspace)             │
│                                                 │
│  ┌──────────────┐       ┌────────────────────┐  │
│  │ apps/frontend │──────▶│  apps/backend      │  │
│  │ Vue 3 + TS   │ HTTP  │  Hono.js on Bun    │  │
│  │ Vite dev/build│◀──────│                    │  │
│  └──────────────┘       │  ┌──────────────┐  │  │
│                         │  │ URL Resolver  │  │  │
│                         │  ├──────────────┤  │  │
│                         │  │ Param Stripper│  │  │
│                         │  ├──────────────┤  │  │
│                         │  │Video Extractor│  │  │
│                         │  ├──────────────┤  │  │
│                         │  │ Video Proxy   │  │  │
│                         │  └──────────────┘  │  │
│                         └────────┬───────────┘  │
│  ┌──────────────┐                │              │
│  │packages/shared│  (shared types)│              │
│  └──────────────┘                │              │
└──────────────────────────────────┼──────────────┘
                                   │ outbound HTTP
                                   ▼
                            ┌─────────────┐
                            │  TikTok CDN  │
                            └─────────────┘
```

## Monorepo Structure

```
tiktok-clean-viewer/
├── turbo.json
├── package.json              # Bun workspace root
├── bun.lock
├── apps/
│   ├── frontend/             # Vue 3 + TypeScript SPA
│   │   ├── package.json
│   │   ├── vite.config.ts
│   │   ├── index.html
│   │   └── src/
│   │       ├── App.vue
│   │       ├── main.ts
│   │       ├── components/
│   │       │   ├── UrlInput.vue
│   │       │   └── VideoPlayer.vue
│   │       └── composables/
│   │           └── useVideoFetch.ts
│   └── backend/              # Hono.js + TypeScript on Bun
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts          # Hono app entry point
│           ├── routes/
│           │   └── video.ts      # /api/video route
│           ├── services/
│           │   ├── urlResolver.ts
│           │   ├── paramStripper.ts
│           │   ├── videoExtractor.ts
│           │   └── videoProxy.ts
│           └── lib/
│               ├── tikTokUrl.ts  # URL parsing/formatting
│               └── constants.ts  # static headers, timeouts
└── packages/
    └── shared/               # Shared TypeScript types
        ├── package.json
        └── src/
            └── types.ts
```

## Component Design

### 1. Shared Types (`packages/shared`)

```typescript
// packages/shared/src/types.ts

export interface TikTokUrlParts {
  username: string;
  videoId: string;
}

export interface VideoResponse {
  streamUrl: string;
}

export interface ErrorResponse {
  error: string;
  statusCode?: number;
}

export type ApiResult = VideoResponse | ErrorResponse;
```

### 2. Backend — Hono.js App (`apps/backend`)

#### Entry Point (`src/index.ts`)

```typescript
import { Hono } from "hono";
import { cors } from "hono/cors";
import { videoRoute } from "./routes/video";

const app = new Hono();

app.use("/*", cors({ origin: "http://localhost:5173" }));
app.route("/api", videoRoute);

export default {
  port: 3001,
  fetch: app.fetch,
};
```

Hono runs natively on Bun via `export default { fetch }`. No adapter needed.

#### Video Route (`src/routes/video.ts`)

```typescript
import { Hono } from "hono";
import { resolveUrl } from "../services/urlResolver";
import { stripParams } from "../services/paramStripper";
import { extractVideoStreamUrl } from "../services/videoExtractor";
import { proxyVideoStream } from "../services/videoProxy";

export const videoRoute = new Hono();

// POST /api/video — accepts { url: string }, returns proxied video stream
videoRoute.post("/video", async (c) => {
  const { url } = await c.req.json<{ url: string }>();

  // 1. Resolve shortened URL
  const resolved = await resolveUrl(url);

  // 2. Strip tracking params
  const canonical = stripParams(resolved);

  // 3. Extract video stream URL from TikTok page
  const streamUrl = await extractVideoStreamUrl(canonical);

  // 4. Proxy video bytes back
  return proxyVideoStream(c, streamUrl);
});

// GET /api/stream?url=<encodedStreamUrl> — alternative for <video src="">
videoRoute.get("/stream", async (c) => {
  const streamUrl = c.req.query("url");
  if (!streamUrl) return c.json({ error: "Missing url parameter" }, 400);
  return proxyVideoStream(c, streamUrl);
});
```

The route has two endpoints:
- `POST /api/video` — full pipeline: resolve → strip → extract → proxy. Returns the stream URL in JSON so the frontend can set `<video src="/api/stream?url=...">`.
- `GET /api/stream` — streams video bytes for the `<video>` element's `src` attribute.

#### URL Resolver (`src/services/urlResolver.ts`)

```typescript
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
```

Uses Bun's native `fetch` with `redirect: "manual"` to follow redirects one at a time, enforcing the 5-redirect limit and 10-second timeout.

#### Param Stripper (`src/services/paramStripper.ts`)

```typescript
export function stripParams(url: string): string {
  const idx = url.indexOf("?");
  return idx === -1 ? url : url.slice(0, idx);
}
```

Pure function. Removes everything from `?` onward. Idempotent by construction.

#### TikTok URL Parser (`src/lib/tikTokUrl.ts`)

```typescript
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
```

Supports the round-trip property: `formatTikTokUrl(parseTikTokUrl(stripped)) === stripped`.

#### Video Extractor (`src/services/videoExtractor.ts`)

```typescript
import { OUTBOUND_HEADERS } from "../lib/constants";

export async function extractVideoStreamUrl(canonicalUrl: string): Promise<string> {
  const res = await fetch(canonicalUrl, {
    headers: OUTBOUND_HEADERS,
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new Error(`TikTok returned HTTP ${res.status}`);
  }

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
  return videoUrl;
}
```

Parses the server-rendered JSON blob from TikTok's HTML. No JavaScript execution, no headless browser.

#### Video Proxy (`src/services/videoProxy.ts`)

```typescript
import type { Context } from "hono";
import { OUTBOUND_HEADERS } from "../lib/constants";

export async function proxyVideoStream(c: Context, streamUrl: string): Promise<Response> {
  const upstream = await fetch(streamUrl, {
    headers: OUTBOUND_HEADERS,
    signal: AbortSignal.timeout(15_000),
  });

  if (!upstream.ok) {
    return c.json({ error: `Upstream CDN error: ${upstream.status}` }, 502);
  }

  const contentType = upstream.headers.get("content-type") || "video/mp4";

  return new Response(upstream.body, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    },
  });
}
```

Streams the response body directly — Bun's `fetch` returns a `ReadableStream` body, so no buffering occurs.

#### Constants (`src/lib/constants.ts`)

```typescript
export const OUTBOUND_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.5",
};

export const RESOLVE_TIMEOUT_MS = 10_000;
export const MAX_REDIRECTS = 5;
export const PROXY_TIMEOUT_MS = 15_000;
```

### 3. Frontend — Vue 3 SPA (`apps/frontend`)

#### Composable: `useVideoFetch`

```typescript
// apps/frontend/src/composables/useVideoFetch.ts
import { ref } from "vue";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:3001";

export function useVideoFetch() {
  const loading = ref(false);
  const error = ref<string | null>(null);
  const videoSrc = ref<string | null>(null);

  async function fetchVideo(url: string) {
    loading.value = true;
    error.value = null;
    videoSrc.value = null;

    try {
      const res = await fetch(`${API_BASE}/api/video`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || `Server error ${res.status}`);
      }

      const data = await res.json();
      videoSrc.value = `${API_BASE}/api/stream?url=${encodeURIComponent(data.streamUrl)}`;
    } catch (e: any) {
      error.value = e.message || "Server is unavailable";
    } finally {
      loading.value = false;
    }
  }

  return { loading, error, videoSrc, fetchVideo };
}
```

#### Component: `UrlInput.vue`

```vue
<template>
  <form @submit.prevent="onSubmit" role="search" aria-label="TikTok URL input">
    <label for="url-input">TikTok URL</label>
    <input
      id="url-input"
      v-model="url"
      type="url"
      placeholder="https://www.tiktok.com/t/..."
      aria-describedby="url-error"
    />
    <button type="submit" :disabled="loading">Watch</button>
    <p v-if="validationError" id="url-error" role="alert">{{ validationError }}</p>
  </form>
</template>

<script setup lang="ts">
import { ref } from "vue";

const TIKTOK_URL_RE = /^https?:\/\/(www\.)?tiktok\.com\/(t\/[\w]+\/?|@[\w.]+\/video\/\d+)/;

const props = defineProps<{ loading: boolean }>();
const emit = defineEmits<{ submit: [url: string] }>();

const url = ref("");
const validationError = ref<string | null>(null);

function onSubmit() {
  validationError.value = null;
  const trimmed = url.value.trim();
  if (!trimmed) {
    validationError.value = "A URL is required.";
    return;
  }
  if (!TIKTOK_URL_RE.test(trimmed)) {
    validationError.value = "Not a valid TikTok link.";
    return;
  }
  emit("submit", trimmed);
}
</script>
```

#### Component: `VideoPlayer.vue`

```vue
<template>
  <div v-if="src" class="video-player">
    <video :src="src" controls autoplay aria-label="TikTok video player">
      Your browser does not support the video tag.
    </video>
  </div>
</template>

<script setup lang="ts">
defineProps<{ src: string }>();
</script>
```

#### Root: `App.vue`

```vue
<template>
  <main>
    <h1>TikTok Clean Viewer</h1>
    <UrlInput :loading="loading" @submit="fetchVideo" />
    <div v-if="loading" role="status" aria-live="polite">Loading video…</div>
    <div v-else-if="error" role="alert">{{ error }}
      <button @click="error = null">Try again</button>
    </div>
    <VideoPlayer v-else-if="videoSrc" :src="videoSrc" />
  </main>
</template>

<script setup lang="ts">
import UrlInput from "./components/UrlInput.vue";
import VideoPlayer from "./components/VideoPlayer.vue";
import { useVideoFetch } from "./composables/useVideoFetch";

const { loading, error, videoSrc, fetchVideo } = useVideoFetch();
</script>
```

## API Contract

### `POST /api/video`

Request:
```json
{ "url": "https://www.tiktok.com/t/ZThtC1y9c/" }
```

Success response (200):
```json
{ "streamUrl": "https://v16-webapp-prime.tiktok.com/video/..." }
```

Error response (4xx/5xx):
```json
{ "error": "Could not resolve shortened URL to a valid TikTok video URL" }
```

### `GET /api/stream?url=<encoded>`

Success: streams `video/mp4` bytes with appropriate `Content-Type`.
Error: returns JSON `{ "error": "..." }` with 502 status.

## Correctness Properties

### Property 1: Param Stripping Idempotence (Req 3.3)
- Type: Idempotence
- Input: Random TikTok URLs with varying query strings
- Property: `stripParams(stripParams(url)) === stripParams(url)`
- Covers: Requirement 3, Criteria 3

### Property 2: URL Parse/Format Round-Trip (Req 8.1)
- Type: Round-trip
- Input: Random valid canonical TikTok URLs (generated as `https://www.tiktok.com/@{username}/video/{videoId}`)
- Property: `formatTikTokUrl(parseTikTokUrl(url)) === url`
- Covers: Requirement 8, Criteria 1

### Property 3: Param Stripping Preserves Path (Req 3.2)
- Type: Invariant
- Input: Random TikTok URLs with query strings appended
- Property: The path portion of `stripParams(url)` equals the path portion of the original URL
- Covers: Requirement 3, Criteria 2

### Property 4: Invalid URLs Rejected by Validator (Req 1.4)
- Type: Error condition
- Input: Random strings that do not match TikTok URL patterns
- Property: The URL validation regex returns false for all generated non-TikTok strings
- Covers: Requirement 1, Criteria 4

### Property 5: Outbound Requests Use Static Headers (Req 7.3, 7.4)
- Type: Invariant
- Input: Various request scenarios through the backend pipeline
- Property: All outbound `fetch` calls to TikTok domains use `OUTBOUND_HEADERS` and never include user-originated headers (cookies, IP, referer)
- Covers: Requirement 7, Criteria 3 and 4

### Property 6: Frontend Makes No TikTok Requests (Req 5.4)
- Type: Invariant
- Input: Full user flow — submit URL, receive video, play video
- Property: No HTTP request from the frontend targets a `tiktok.com` domain
- Covers: Requirement 5, Criteria 4 and Requirement 7, Criteria 1

## Testing Strategy

### Unit Tests (Vitest, runs on Bun)
- `paramStripper` — pure function, property tests for idempotence and path preservation
- `tikTokUrl` — parse/format round-trip property tests
- `urlResolver` — example tests with mocked `fetch` for redirect chains, timeout, max redirects
- `videoExtractor` — example tests with mocked HTML responses
- URL validation regex — property tests with random non-TikTok strings

### Integration Tests (Vitest + Hono test client)
- Full pipeline `POST /api/video` with mocked outbound fetch
- Error propagation from each service layer
- CORS headers present on responses

### Frontend Tests (Vitest + Vue Test Utils)
- `UrlInput` — validation messages for empty/invalid input
- `App` — loading state, error display, video rendering
- No outbound TikTok requests (intercept fetch in test)

## Security Considerations

- All outbound requests use static headers; user headers are never forwarded
- CORS is restricted to the frontend origin
- No user data is logged or stored
- `Cache-Control: no-store` on proxied video responses prevents caching sensitive URLs
- The `streamUrl` parameter on `/api/stream` should be validated to only accept known TikTok CDN domains to prevent SSRF
