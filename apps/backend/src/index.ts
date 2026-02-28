import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { rateLimiter } from "hono-rate-limiter";
import { videoRoute } from "./routes/video";

const CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:5173";
const PORT = Number(process.env.PORT) || 3001;

const app = new Hono();

app.use("/*", cors({ origin: CORS_ORIGIN, maxAge: 86400 }));
app.use("/*", logger());

app.use(
  "/api/*",
  rateLimiter({
    windowMs: 60 * 1000, // 1 minute
    limit: 10, // 10 requests per minute per IP
    keyGenerator: (c) => {
      // Use X-Forwarded-For when behind a reverse proxy, fall back to
      // Bun's getConnInfo at runtime (without a top-level import that
      // breaks non-Bun test runners).
      const forwarded = c.req.header("x-forwarded-for");
      if (forwarded) return forwarded.split(",")[0].trim();
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { getConnInfo } = require("hono/bun");
        const info = getConnInfo(c);
        return info.remote.address ?? "unknown";
      } catch {
        return "unknown";
      }
    },
  }),
);

app.route("/api", videoRoute);

export { app };

export default {
  port: PORT,
  fetch: app.fetch,
};
