import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import apiRouter from "./routes/api.js";

const app = express();

if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

app.use(cors());
app.use(express.json());
app.use("/api", apiRouter);

if (process.env.NODE_ENV === "production") {
  const clientDist = fileURLToPath(new URL("../../client/dist/", import.meta.url));
  app.use(express.static(clientDist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    return res.sendFile(path.join(clientDist, "index.html"), (error) => {
      if (error) next(error);
    });
  });
}

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({
    error: "internal_server_error",
    message: "An unexpected server error occurred."
  });
});

async function start() {
  await mongoose.connect(config.mongoUri);
  await mongoose.model("RateLimitBucket").init();
  app.listen(config.port, () => {
    console.log(`API server listening on http://localhost:${config.port}`);
  });
}

start().catch((error) => {
  console.error("Could not start the API server:", error);
  process.exitCode = 1;
});
