import express from "express";
import cors from "cors";
import helmet from "helmet";
import eventRoutes from "./modules/events/event.routes.js";
import participantRoutes from "./modules/participants/participant.routes.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

const app = express();

const allowedOrigins = (process.env.CORS_ORIGINS || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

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
