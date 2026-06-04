import { Router, type Request } from "express";
import multer from "multer";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, unlinkSync } from "node:fs";
import { imageSize } from "image-size";
import { env } from "../../config/env";
import { HttpError } from "../../lib/http-error";
import { asyncHandler } from "../../lib/async-handler";
import { logger } from "../../lib/logger";

// Giới hạn dimension chống image bomb: ảnh 50000x50000 file nén nhỏ vẫn vỡ
// khi browser/CSS render. 4096px max đủ cho mọi use case retail (product image,
// avatar, banner).
const MAX_IMAGE_DIMENSION = 4096;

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

    // Check dimension sau khi multer đã ghi disk. Reject + unlink nếu vượt giới
    // hạn — chặn image bomb (file nhỏ nhưng dimension khổng lồ làm vỡ UI).
    const filePath = path.join(uploadRoot, req.file.filename);
    try {
      const buffer = readFileSync(filePath);
      const dimensions = imageSize(buffer);
      if (
        !dimensions.width ||
        !dimensions.height ||
        dimensions.width > MAX_IMAGE_DIMENSION ||
        dimensions.height > MAX_IMAGE_DIMENSION
      ) {
        unlinkSync(filePath);
        throw new HttpError(
          400,
          `Ảnh vượt quá kích thước cho phép (tối đa ${MAX_IMAGE_DIMENSION}×${MAX_IMAGE_DIMENSION} px). Hãy resize trước khi upload.`,
          "IMAGE_TOO_LARGE"
        );
      }
    } catch (error) {
      if (error instanceof HttpError) throw error;
      // image-size throws nếu file không phải ảnh hợp lệ — xoá file và 400.
      try { unlinkSync(filePath); } catch { /* ignore */ }
      throw new HttpError(400, "File không phải ảnh hợp lệ.", "INVALID_IMAGE");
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
