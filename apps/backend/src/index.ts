import { Hono } from "hono";
import { cors } from "hono/cors";
import { videoRoute } from "./routes/video";

const app = new Hono();

app.use("/*", cors({ origin: "http://localhost:5173" }));
app.route("/api", videoRoute);

export { app };

export default {
  port: 3001,
  fetch: app.fetch,
};
