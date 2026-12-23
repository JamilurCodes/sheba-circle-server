import express, { type RequestHandler } from "express";
import cors from "cors";
import helmetModule from "helmet";
import eventRoutes from "./modules/events/event.routes.js";
import participantRoutes from "./modules/participants/participant.routes.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

const helmet = helmetModule as unknown as () => RequestHandler;
const app = express();

const configuredOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const isDevelopment = process.env.NODE_ENV === "development";

if (configuredOrigins.length === 0 && !isDevelopment) {
  throw new Error(
    "CORS_ORIGINS must contain at least one allowed origin outside development.",
  );
}

const allowedOrigins = configuredOrigins.length
  ? configuredOrigins
  : ["http://localhost:3000"];

if (allowedOrigins.some((origin) => origin.includes("*"))) {
  throw new Error(
    "CORS_ORIGINS must use explicit origins; wildcard origins are not allowed.",
  );
}

app.disable("x-powered-by");
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      // Requests from tools such as curl/Postman may not send an Origin header.
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false,
  }),
);
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
  res.status(200).json({ success: true, message: "ShebaCircle API is running." });
});

app.get("/health", (_req, res) => {
  res.status(200).json({ success: true, message: "API health check passed." });
});

app.use("/api", eventRoutes);
app.use("/api", participantRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
