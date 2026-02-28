# Implementation Tasks

## Task 1: Scaffold Turborepo Monorepo
- [x] 1.1 Create root `package.json` with Bun workspaces pointing to `apps/*` and `packages/*`
- [x] 1.2 Create `turbo.json` with `build` and `dev` pipeline configuration
- [x] 1.3 Create `packages/shared/package.json` and `packages/shared/src/types.ts` with shared TypeScript types (`TikTokUrlParts`, `VideoResponse`, `ErrorResponse`, `ApiResult`)
- [x] 1.4 Create root `tsconfig.json` base config

## Task 2: Backend — Hono.js App Setup
- [x] 2.1 Create `apps/backend/package.json` with dependencies: `hono`, `@tiktok-clean-viewer/shared`; devDependencies: `typescript`, `@types/bun`
- [x] 2.2 Create `apps/backend/tsconfig.json`
- [x] 2.3 Create `apps/backend/src/lib/constants.ts` with `OUTBOUND_HEADERS`, `RESOLVE_TIMEOUT_MS`, `MAX_REDIRECTS`, `PROXY_TIMEOUT_MS`
- [x] 2.4 Create `apps/backend/src/index.ts` — Hono app with CORS middleware, mount `/api` routes, export Bun server config

## Task 3: Backend — URL Processing Services
- [x] 3.1 Create `apps/backend/src/lib/tikTokUrl.ts` — `parseTikTokUrl` and `formatTikTokUrl` functions with regex-based parsing
- [x] 3.2 Create `apps/backend/src/services/paramStripper.ts` — `stripParams` function that removes query string from URL
- [x] 3.3 Create `apps/backend/src/services/urlResolver.ts` — `resolveUrl` function with manual redirect following, 5-redirect limit, 10s timeout
- [x] 3.4 Create `apps/backend/src/services/videoExtractor.ts` — `extractVideoStreamUrl` function that fetches TikTok page HTML and extracts video URL from `__UNIVERSAL_DATA_FOR_REHYDRATION__` script tag

## Task 4: Backend — Video Proxy and Route
- [x] 4.1 Create `apps/backend/src/services/videoProxy.ts` — `proxyVideoStream` function that streams upstream response body with correct Content-Type
- [x] 4.2 Create `apps/backend/src/routes/video.ts` — `POST /video` (full pipeline) and `GET /stream` (proxy bytes) endpoints with error handling

## Task 5: Frontend — Vue 3 App Setup
- [x] 5.1 Create `apps/frontend/package.json` with dependencies: `vue`; devDependencies: `vite`, `@vitejs/plugin-vue`, `typescript`, `vue-tsc`
- [x] 5.2 Create `apps/frontend/vite.config.ts`, `apps/frontend/index.html`, `apps/frontend/src/main.ts`
- [x] 5.3 Create `apps/frontend/src/composables/useVideoFetch.ts` — composable with `loading`, `error`, `videoSrc` refs and `fetchVideo` function

## Task 6: Frontend — Components
- [x] 6.1 Create `apps/frontend/src/components/UrlInput.vue` — form with URL input, submit button, TikTok URL regex validation, error messages
- [x] 6.2 Create `apps/frontend/src/components/VideoPlayer.vue` — HTML5 video element with controls
- [x] 6.3 Create `apps/frontend/src/App.vue` — root component composing UrlInput, loading state, error display, and VideoPlayer

## Task 7: Property-Based Tests
- [x] 7.1 Set up Vitest in `apps/backend` with `fast-check` dependency
- [x] 7.2 Write property test: `stripParams` idempotence — `stripParams(stripParams(url)) === stripParams(url)` for generated TikTok URLs with random query strings
- [x] 7.3 Write property test: `stripParams` preserves path — path portion unchanged after stripping
- [x] 7.4 Write property test: `parseTikTokUrl`/`formatTikTokUrl` round-trip — `formatTikTokUrl(parseTikTokUrl(url)) === url` for generated canonical URLs
- [x] 7.5 Write property test: URL validation rejects non-TikTok strings

## Task 8: Unit and Integration Tests
- [x] 8.1 Write unit tests for `urlResolver` with mocked fetch — redirect chains, canonical passthrough, timeout, max redirects exceeded
- [x] 8.2 Write unit tests for `videoExtractor` with mocked HTML — successful extraction, missing data, HTTP errors
- [x] 8.3 Write integration tests for Hono routes using Hono test client — full pipeline success, error propagation, CORS headers
- [x] 8.4 Write frontend component tests with Vue Test Utils — UrlInput validation, App loading/error/video states
