# TikTok Clean Viewer

A web app that lets you watch TikTok videos without the TikTok UI, tracking scripts, or login prompts. You paste a link, the backend fetches the raw video from TikTok's CDN, and the frontend plays it in a plain `<video>` element.

## How it works

When you submit a TikTok URL, the following happens:

1. The frontend POSTs the URL to the backend at `/api/video`.
2. The backend resolves the URL (if it's a shortened `tiktok.com/t/...` link, it follows redirects until it gets the canonical `/@user/video/123` form).
3. It strips query parameters (tracking junk) from the resolved URL.
4. It fetches the TikTok page HTML and parses out the video's CDN stream URL from an embedded JSON blob (`__UNIVERSAL_DATA_FOR_REHYDRATION__`). It also grabs the cookies from that response, because TikTok's CDN requires them.
5. It proxies the actual video bytes from the CDN back to the client, forwarding the cookies and spoofing browser headers so TikTok serves the file.
6. The frontend receives the video as a binary blob, creates a blob URL with `URL.createObjectURL()`, and sets it as the `<video>` element's `src`.

The video never touches disk. It streams through the backend and into the browser's memory.

## Project structure

This is a Bun + Turborepo monorepo with three packages:

```
apps/
  backend/       Hono HTTP server (runs on Bun, port 3001)
  frontend/      Vue 3 + Vite SPA (dev server on port 5173)
packages/
  shared/        TypeScript types shared between frontend and backend
```

```
├── apps/
│   ├── backend/
│   │   └── src/
│   │       ├── index.ts                  Server entry point, CORS, logger, rate limiter
│   │       ├── routes/
│   │       │   └── video.ts              POST /api/video endpoint
│   │       ├── services/
│   │       │   ├── urlResolver.ts        Follows shortened URL redirects
│   │       │   ├── paramStripper.ts      Strips query params from URLs
│   │       │   ├── videoExtractor.ts     Scrapes video CDN URL from TikTok page
│   │       │   └── videoProxy.ts         Proxies video bytes from CDN to client
│   │       └── lib/
│   │           ├── constants.ts          Timeouts, headers, redirect limits
│   │           ├── validation.ts         URL and CDN domain validation (SSRF protection)
│   │           └── tikTokUrl.ts          TikTok URL parse/format helpers
│   └── frontend/
│       └── src/
│           ├── main.ts                   Vue app entry point
│           ├── styles.css                Global styles and CSS variables
│           ├── App.vue                   Root component, layout and state routing
│           ├── components/
│           │   ├── UrlInput.vue          Search bar with client-side validation
│           │   └── VideoPlayer.vue       Video element wrapper
│           └── composables/
│               └── useVideoFetch.ts      Fetch lifecycle, blob URL management
└── packages/
    └── shared/
        └── src/
            └── types.ts                  Shared TypeScript interfaces
```

### Backend (`apps/backend`)

Built with [Hono](https://hono.dev), running on [Bun](https://bun.sh).

**Entry point:** `src/index.ts` sets up CORS (allowing `localhost:5173`) and mounts the video route.

**Route:** `src/routes/video.ts` has one endpoint:

- `POST /api/video` accepts `{ url: string }`, runs the full pipeline (resolve, strip, extract, proxy), and returns raw video bytes with `Content-Type: video/mp4`.

**Services:**

| File | What it does |
|---|---|
| `urlResolver.ts` | Follows redirect chains on shortened TikTok URLs. Uses `HEAD` requests with `redirect: "manual"` and caps out at 5 hops. Times out after 10 seconds. |
| `paramStripper.ts` | Chops the query string off a URL. That's it. One function, three lines. |
| `videoExtractor.ts` | Fetches the TikTok page, regex-matches the rehydration `<script>` tag, parses the JSON, and pulls out `playAddr` (the CDN URL). Also extracts `Set-Cookie` headers from the response. |
| `videoProxy.ts` | Takes a CDN URL and optional cookies, fetches the video bytes with spoofed browser headers (`User-Agent`, `Referer`, `Origin`), and streams the response body back. Sets `Cache-Control: no-store` so nothing gets cached. Times out after 15 seconds. |

**Lib:**

- `constants.ts` has shared config: outbound headers (Chrome UA string), timeout values, max redirect count.
- `tikTokUrl.ts` has helpers to parse and format canonical TikTok video URLs (`/@username/video/id`).

### Frontend (`apps/frontend`)

Vue 3 with Vite. No CSS framework, just scoped component styles and a small global stylesheet.

**Components:**

- `App.vue` is the shell. Shows the input form, loading spinner, error card, or video player depending on state.
- `UrlInput.vue` is the search bar. Validates the URL against a regex before submitting. Shows inline validation errors.
- `VideoPlayer.vue` wraps a `<video>` tag with `controls` and `autoplay`.

**Composable:**

- `useVideoFetch.ts` manages the fetch lifecycle. It POSTs to the backend, reads the response as a blob, creates a blob URL, and exposes reactive `loading`, `error`, and `videoSrc` refs. It also tracks and revokes previous blob URLs on unmount to avoid memory leaks.

The API base URL defaults to `http://localhost:3001` but can be overridden with the `VITE_API_BASE` environment variable.

### Shared (`packages/shared`)

Just TypeScript interfaces: `TikTokUrlParts`, `VideoResponse`, `ErrorResponse`, `ApiResult`. Used by the backend for type safety.

## API

### `POST /api/video`

**Request:**

```json
{
  "url": "https://www.tiktok.com/t/ZThtC1y9c/"
}
```

Accepts both shortened (`/t/...`) and canonical (`/@user/video/123`) URLs.

**Success response:** raw video bytes with `Content-Type: video/mp4` and `Cache-Control: no-store`.

**Error response:**

```json
{
  "error": "Could not resolve shortened URL to a valid TikTok video URL"
}
```

Returns 500 with a JSON error body.

## Running locally

You need [Bun](https://bun.sh) installed.

```bash
# Install dependencies
bun install

# Copy env files and adjust if needed
cp apps/backend/.env.example apps/backend/.env
cp apps/frontend/.env.example apps/frontend/.env

# Start both frontend and backend in dev mode
bun run dev
```

## Environment variables

Both apps ship with `.env.example` files. Copy them to `.env` and adjust as needed.

**Backend** (`apps/backend/.env`):

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Port the backend server listens on |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed CORS origin (set this to your frontend's URL) |

**Frontend** (`apps/frontend/.env`):

| Variable | Default | Description |
|---|---|---|
| `VITE_API_BASE` | `http://localhost:3001` | Backend API base URL |

This uses Turborepo to run both `apps/backend` (Bun with `--watch`) and `apps/frontend` (Vite dev server) in parallel.

- Frontend: http://localhost:5173
- Backend: http://localhost:3001

## Running tests

```bash
# Run all tests across the monorepo
bun run test
```

Or run them individually:

```bash
# Backend tests (vitest)
cd apps/backend && bun run test

# Frontend tests (vitest + jsdom)
cd apps/frontend && bun run test
```

The backend has integration tests that mock `fetch` at the global level to simulate the full resolve/extract/proxy pipeline, plus property-based tests (using `fast-check`) for URL parsing and param stripping. The frontend has component tests using `@vue/test-utils`.

## Things to know

- The backend spoofs a Chrome User-Agent and TikTok Referer/Origin headers. If TikTok changes their page structure or CDN auth, the extractor will break.
- The rehydration JSON path (`__DEFAULT_SCOPE__ > webapp.video-detail > itemInfo > itemStruct > video > playAddr`) is specific to TikTok's current frontend. This is the most fragile part of the app.
- Video bytes are fully buffered through the backend. There's no range request support, so seeking in long videos won't work until the full file is downloaded.
- The API is rate limited to 10 requests per minute per IP. The rate limiter uses an in-memory store, so it resets on server restart and won't work across multiple instances without a shared store (like Redis).
- CDN URLs are validated against a whitelist of known TikTok domains to prevent SSRF. If TikTok starts using new CDN domains, you'll need to update the list in `src/lib/validation.ts`.
- Error messages from unexpected exceptions are replaced with a generic message to avoid leaking server internals.

## Disclaimer

This project is for educational purposes and local development only. It is not affiliated with, endorsed by, or associated with TikTok or ByteDance in any way. Use it at your own risk. The author takes no responsibility for how this software is used or for any consequences that may result from its use. If you deploy this publicly, that's on you.
