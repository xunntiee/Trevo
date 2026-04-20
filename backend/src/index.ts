import express from "express";
import cors from "cors";
import "dotenv/config";
import { authHandler } from "./controllers/auth.controller";
import v1Router from "./routes/v1.router";
import { requestIdMiddleware } from "./middlewares/request-id.middleware";
import { requestLoggerMiddleware } from "./middlewares/request-logger.middleware";
import { notFoundMiddleware } from "./middlewares/not-found.middleware";
import { errorMiddleware } from "./middlewares/error.middleware";

const app = express();
const port = process.env.PORT || 4000;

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
    allowedHeaders: ["Content-Type", "Authorization", "Accept"],
  }),
);
app.use(express.json());

app.all("/api/auth/*", (req, res) => {
  return authHandler(req, res);
});
app.use("/api/v1", v1Router);

app.get("/ping", (req, res) => {
  res.json({ message: "pong", time: new Date().toISOString() });
});

app.use(notFoundMiddleware);
app.use(errorMiddleware);

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
