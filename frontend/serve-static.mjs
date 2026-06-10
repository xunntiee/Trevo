import { createReadStream } from "node:fs";
import { access, stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.join(__dirname, "dist");
const port = Number.parseInt(process.env.PORT ?? "7617", 10);

const contentTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
  [".ico", "image/x-icon"],
]);

function getContentType(filePath) {
  return contentTypes.get(path.extname(filePath).toLowerCase()) ?? "application/octet-stream";
}

function resolveRequestPath(urlPath) {
  const decodedPath = decodeURIComponent(urlPath.split("?")[0] || "/");
  const normalized = path.normalize(decodedPath).replace(/^(\.\.[/\\])+/, "");
  return path.join(distDir, normalized);
}

function hasFileExtension(urlPath) {
  return path.extname(urlPath.split("?")[0] || "").length > 0;
}

async function sendFile(res, filePath, cacheControl) {
  const fileStats = await stat(filePath);
  res.writeHead(200, {
    "Content-Type": getContentType(filePath),
    "Content-Length": fileStats.size,
    "Cache-Control": cacheControl,
  });
  createReadStream(filePath).pipe(res);
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

const server = http.createServer(async (req, res) => {
  const urlPath = req.url || "/";
  const requestedPath = urlPath === "/" ? "/index.html" : urlPath;
  const filePath = resolveRequestPath(requestedPath);

  if (!filePath.startsWith(distDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  if (await fileExists(filePath)) {
    const isVersionedAsset = requestedPath.startsWith("/assets/");
    await sendFile(
      res,
      filePath,
      isVersionedAsset ? "public, max-age=31536000, immutable" : "no-cache",
    );
    return;
  }

  if (requestedPath.startsWith("/assets/") || hasFileExtension(requestedPath)) {
    res.writeHead(404, { "Cache-Control": "no-cache" });
    res.end("Not found");
    return;
  }

  await sendFile(res, path.join(distDir, "index.html"), "no-cache");
});

server.listen(port, "0.0.0.0", () => {
  console.log(`[frontend] serving ${distDir} on http://0.0.0.0:${port}`);
});
