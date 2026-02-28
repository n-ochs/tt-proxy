import { Hono } from "hono";
import { cors } from "hono/cors";
import { videoRoute } from "./routes/video";

const CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:5173";
const PORT = Number(process.env.PORT) || 3001;

const app = new Hono();

app.use("/*", cors({ origin: CORS_ORIGIN }));
app.route("/api", videoRoute);

export { app };

export default {
  port: PORT,
  fetch: app.fetch,
};
