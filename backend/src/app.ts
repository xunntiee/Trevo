import cors from "cors";
import express from "express";
import { authHandler } from "./controllers/auth.controller";
import { errorMiddleware } from "./middlewares/error.middleware";
import { notFoundMiddleware } from "./middlewares/not-found.middleware";
import { requestIdMiddleware } from "./middlewares/request-id.middleware";
import { requestLoggerMiddleware } from "./middlewares/request-logger.middleware";
import publicOrderRouter from "./modules/public-order/public-order.route";
import v1Router from "./routes/v1.router";

export const app = express();

app.use(requestIdMiddleware);
app.use(requestLoggerMiddleware);
app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://localhost:5174",
      "http://localhost:5175",
    ],
    credentials: true,
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "Accept",
      "x-organization-id",
      "x-user-id",
    ],
  })
);
app.use(express.json());

app.all("/api/auth/*", (req, res) => authHandler(req, res));
app.use("/api/public", publicOrderRouter);
app.use("/api/v1", v1Router);

app.get("/ping", (_req, res) => {
  res.json({ message: "pong", time: new Date().toISOString() });
});

app.use(notFoundMiddleware);
app.use(errorMiddleware);
