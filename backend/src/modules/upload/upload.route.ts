import { Router, type Request } from "express";
import multer from "multer";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { env } from "../../config/env";
import { HttpError } from "../../lib/http-error";
import { asyncHandler } from "../../lib/async-handler";
import { logger } from "../../lib/logger";

const uploadRouter = Router();

// --- Storage configuration ---
const uploadRoot = path.resolve(process.cwd(), env.UPLOAD_DIR);
if (!existsSync(uploadRoot)) {
  mkdirSync(uploadRoot, { recursive: true });
  logger.info("Created upload directory", { path: uploadRoot });
}

const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadRoot),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = /^\.(png|jpg|jpeg|webp|gif)$/.test(ext) ? ext : "";
    cb(null, `${randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: env.UPLOAD_MAX_SIZE_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new HttpError(400, "Định dạng file không hỗ trợ. Chỉ chấp nhận PNG/JPG/WEBP/GIF", "INVALID_FILE_TYPE"));
      return;
    }
    cb(null, true);
  },
});

function buildPublicUrl(req: Request, filename: string) {
  if (env.UPLOAD_PUBLIC_BASE_URL) {
    return `${env.UPLOAD_PUBLIC_BASE_URL.replace(/\/$/, "")}/${filename}`;
  }
  // Default: served by Express static at /uploads
  return `${req.protocol}://${req.get("host")}/uploads/${filename}`;
}

// POST /api/v1/uploads/image — accepts a single image file under "file" field
uploadRouter.post(
  "/image",
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new HttpError(400, "Thiếu file ảnh", "FILE_REQUIRED");
    }

    const url = buildPublicUrl(req, req.file.filename);

    logger.info("File uploaded", {
      filename: req.file.filename,
      mimetype: req.file.mimetype,
      size: req.file.size,
      userId: req.userId,
      organizationId: req.organizationId,
    });

    res.json({
      success: true,
      data: {
        url,
        filename: req.file.filename,
        size: req.file.size,
        mimeType: req.file.mimetype,
      },
    });
  }),
);

export default uploadRouter;
