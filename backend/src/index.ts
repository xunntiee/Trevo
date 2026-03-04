import express from "express";
import cors from "cors";
import "dotenv/config";
import { authHandler } from "./controllers/auth.controller";

const app = express();
const port = process.env.PORT || 4000;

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

app.get("/ping", (req, res) => {
  res.json({ message: "pong", time: new Date().toISOString() });
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
