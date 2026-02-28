# Requirements Document

## Introduction

TikTok Clean Viewer is a self-hosted tool that allows a user to watch TikTok videos without a TikTok account, without being tracked, and without their browser ever contacting TikTok servers directly. The project is structured as a Turborepo monorepo using Bun as the package manager and runtime. The user pastes a TikTok link (shortened or full) into a minimal Vue frontend. A Hono.js backend proxy resolves the link, strips all tracking parameters, extracts the raw video stream URL, and proxies the video bytes back to the user. The user's IP address, browser fingerprint, and identity are never exposed to TikTok.

## Glossary

- **Frontend**: A minimal Vue 3 + TypeScript single-page application that provides the user interface for pasting links and viewing videos. Lives in the `apps/frontend` package of the monorepo.
- **Backend**: A Hono.js + TypeScript server running on Bun that acts as the proxy between the user and TikTok. Lives in the `apps/backend` package of the monorepo.
- **Monorepo**: A Turborepo workspace managed by Bun, containing the Frontend and Backend as separate packages.
- **Shortened_URL**: A TikTok short link in the format `https://www.tiktok.com/t/{code}/` that redirects to a full video URL.
- **Canonical_URL**: The clean TikTok video URL in the format `https://www.tiktok.com/@{username}/video/{videoId}` with no query parameters.
- **Tracking_Parameters**: Any query string parameters appended to a TikTok URL (everything after `?`), used for user tracking and analytics.
- **Video_Stream_URL**: The direct URL to the raw MP4 video file hosted on TikTok's CDN.
- **URL_Resolver**: The Backend component responsible for following redirects on Shortened_URLs and producing a Canonical_URL.
- **Param_Stripper**: The Backend component responsible for removing all Tracking_Parameters from a TikTok URL.
- **Video_Extractor**: The Backend component responsible for extracting the Video_Stream_URL from a TikTok video page.
- **Video_Proxy**: The Backend component responsible for fetching video bytes from TikTok's CDN and streaming them to the Frontend.

## Requirements

### Requirement 1: Paste and Submit a TikTok Link

**User Story:** As a user, I want to paste a TikTok link into an input field and submit it, so that I can request a clean video without navigating to TikTok.

#### Acceptance Criteria

1. THE Frontend SHALL display a text input field and a submit button for entering a TikTok URL.
2. WHEN the user submits a URL, THE Frontend SHALL send the URL to the Backend for processing.
3. WHEN the user submits an empty input, THE Frontend SHALL display a validation message indicating a URL is required.
4. WHEN the user submits a string that does not match a TikTok URL pattern, THE Frontend SHALL display a validation message indicating the URL is not a valid TikTok link.
5. WHILE the Backend is processing a request, THE Frontend SHALL display a loading indicator.

### Requirement 2: Resolve Shortened TikTok URLs

**User Story:** As a user, I want to paste shortened TikTok links (like `https://www.tiktok.com/t/ZThtC1y9c/`), so that I don't have to manually find the full URL.

#### Acceptance Criteria

1. WHEN a Shortened_URL is received, THE URL_Resolver SHALL follow HTTP redirects to obtain the full destination URL.
2. WHEN a full TikTok video URL is received (already in canonical form), THE URL_Resolver SHALL accept the URL without following redirects.
3. IF the Shortened_URL does not resolve to a valid TikTok video URL after following redirects, THEN THE URL_Resolver SHALL return a descriptive error indicating the link could not be resolved.
4. THE URL_Resolver SHALL complete redirect resolution within 10 seconds.
5. IF the Shortened_URL results in more than 5 redirects, THEN THE URL_Resolver SHALL abort and return an error indicating too many redirects.

### Requirement 3: Strip Tracking Parameters

**User Story:** As a user, I want all tracking query parameters removed from TikTok URLs, so that no tracking identifiers are sent when fetching the video.

#### Acceptance Criteria

1. WHEN a TikTok URL contains query parameters, THE Param_Stripper SHALL remove all characters from the `?` onward, producing a Canonical_URL.
2. THE Param_Stripper SHALL preserve the URL path, including the username and video ID segments.
3. FOR ALL TikTok URLs, stripping parameters then re-stripping SHALL produce the same Canonical_URL (idempotence).

### Requirement 4: Extract the Video Stream URL

**User Story:** As a user, I want the system to find the actual video file URL from a TikTok page, so that I can watch the video directly.

#### Acceptance Criteria

1. WHEN a Canonical_URL is provided, THE Video_Extractor SHALL fetch the TikTok page through the Backend (not the user's browser) and extract the Video_Stream_URL.
2. THE Video_Extractor SHALL send requests to TikTok with a generic User-Agent header to avoid fingerprinting the user.
3. IF the TikTok page does not contain a valid Video_Stream_URL, THEN THE Video_Extractor SHALL return a descriptive error indicating the video could not be found.
4. THE Video_Extractor SHALL not execute JavaScript or load third-party scripts from the TikTok page.
5. IF TikTok returns an HTTP error status (4xx or 5xx), THEN THE Video_Extractor SHALL return a descriptive error including the HTTP status code.

### Requirement 5: Proxy Video Bytes to the User

**User Story:** As a user, I want the video streamed through the backend proxy, so that my browser never contacts TikTok servers directly.

#### Acceptance Criteria

1. WHEN a Video_Stream_URL is available, THE Video_Proxy SHALL fetch the video bytes from TikTok's CDN and stream them to the Frontend.
2. THE Video_Proxy SHALL set the `Content-Type` response header to match the video MIME type from the upstream response.
3. THE Video_Proxy SHALL stream the video bytes incrementally rather than buffering the entire file in memory.
4. THE Frontend SHALL never make direct HTTP requests to any TikTok domain.
5. IF the upstream CDN returns an error, THEN THE Video_Proxy SHALL return a descriptive error to the Frontend.

### Requirement 6: Display the Video

**User Story:** As a user, I want to watch the cleaned video in my browser, so that I can view what my friend sent me.

#### Acceptance Criteria

1. WHEN the Backend returns a proxied video stream, THE Frontend SHALL render the video in an HTML video player with playback controls.
2. THE Frontend SHALL support standard playback controls: play, pause, seek, and volume.
3. WHEN a new URL is submitted, THE Frontend SHALL replace the currently displayed video with the new result.
4. IF the Backend returns an error, THEN THE Frontend SHALL display the error message to the user in place of the video player.

### Requirement 7: Privacy and No Tracking Leakage

**User Story:** As a user, I want to be certain that no requests from my browser reach TikTok, so that TikTok cannot track me.

#### Acceptance Criteria

1. THE Frontend SHALL not include any TikTok scripts, iframes, embeds, or direct resource references.
2. THE Frontend SHALL not load any external third-party scripts or tracking pixels.
3. THE Backend SHALL not forward the user's IP address, cookies, or browser headers to TikTok.
4. THE Backend SHALL use its own static headers (including a generic User-Agent) for all outbound requests to TikTok.

### Requirement 8: URL Parsing Round-Trip

**User Story:** As a developer, I want URL parsing and formatting to be consistent, so that URLs are never corrupted during processing.

#### Acceptance Criteria

1. FOR ALL valid TikTok video URLs, parsing the URL into components (username, videoId) and reconstructing the Canonical_URL SHALL produce a URL equivalent to the original stripped URL (round-trip property).
2. FOR ALL valid Shortened_URLs, resolving then stripping then reconstructing SHALL produce a valid Canonical_URL.

### Requirement 9: Error Handling and User Feedback

**User Story:** As a user, I want clear error messages when something goes wrong, so that I understand what happened and can try again.

#### Acceptance Criteria

1. IF the Backend is unreachable, THEN THE Frontend SHALL display an error indicating the server is unavailable.
2. IF a network timeout occurs during any Backend operation, THEN THE Backend SHALL return an error within 15 seconds rather than hanging indefinitely.
3. WHEN an error is displayed, THE Frontend SHALL provide a way for the user to try again with the same or a different URL.
