import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env";
import { enqueueEmailJob } from "../jobs/client";
import { areBackgroundWorkersStarted } from "../jobs/worker";
import { logger } from "./logger";

/**
 * Email service for Trevo.
 *
 * Behavior:
 * - If SMTP_HOST is set → uses nodemailer with real SMTP (production)
 * - Otherwise → uses a "stream" transport that logs emails to console (dev/demo)
 *
 * This lets the thesis demo work without an SMTP server while still exercising
 * the full forgot-password / verification flows.
 */

let cachedTransport: Transporter | null = null;

function buildTransport(): Transporter {
  if (env.SMTP_HOST && env.SMTP_PORT) {
    logger.info("Email transport: SMTP", {
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE ?? false,
    });
    // Surface the local Mailpit inbox URL whenever the backend is pointed at a
    // local Mailpit instance. The port differs between modes:
    //   - backend-in-docker      → SMTP_PORT=1025   (container-to-container)
    //   - backend-on-host        → SMTP_PORT=11025  (host-mapped port)
    // so we key the hint on hostname instead of port.
    const isLocalMailpit = ["127.0.0.1", "localhost", "mailpit"].includes(
      env.SMTP_HOST
    );
    if (isLocalMailpit) {
      logger.info("Local email inbox available", {
        url: env.MAILPIT_UI_URL ?? "http://localhost:18025",
      });
    }
    return nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE ?? false,
      auth: env.SMTP_USER && env.SMTP_PASS
        ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
        : undefined,
    });
  }

  logger.info("Email transport: stream (no SMTP configured, emails will be logged)");
  return nodemailer.createTransport({
    streamTransport: true,
    newline: "unix",
    buffer: true,
  });
}

function getTransport(): Transporter {
  if (!cachedTransport) {
    cachedTransport = buildTransport();
  }
  return cachedTransport;
}

export type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

export async function deliverEmailNow(input: SendEmailInput): Promise<void> {
  const transport = getTransport();

  try {
    const info = await transport.sendMail({
      from: env.EMAIL_FROM,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });

    // If using stream transport, log the rendered email so devs can copy the link.
    if ("message" in info && Buffer.isBuffer((info as { message: Buffer }).message)) {
      logger.info("Email rendered (no SMTP)", {
        to: input.to,
        subject: input.subject,
        preview: input.text ?? input.html.replace(/<[^>]+>/g, "").trim().slice(0, 400),
      });
      return;
    }

    logger.info("Email sent", {
      to: input.to,
      subject: input.subject,
      messageId: (info as { messageId?: string }).messageId,
    });
  } catch (error) {
    logger.error("Email send failed", {
      to: input.to,
      subject: input.subject,
      message: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

export async function sendEmail(input: SendEmailInput): Promise<void> {
  const queued = areBackgroundWorkersStarted() ? await enqueueEmailJob(input) : false;
  if (queued) {
    logger.info("Email enqueued", {
      to: input.to,
      subject: input.subject,
    });
    return;
  }

  await deliverEmailNow(input);
}

// ---------------------------------------------------------------------------
// Email templates
// ---------------------------------------------------------------------------

function brand(html: string) {
  return `<!DOCTYPE html>
<html>
<body style="font-family: 'Segoe UI', Roboto, sans-serif; background: #f7f7f8; padding: 24px;">
  <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 32px; border: 1px solid #e5e7eb;">
    <h1 style="margin: 0 0 16px; font-size: 22px; color: #111827;">Trevo</h1>
    ${html}
    <hr style="margin: 24px 0; border: none; border-top: 1px solid #e5e7eb;" />
    <p style="margin: 0; font-size: 12px; color: #6b7280;">
      Email tự động từ hệ thống Trevo — không trả lời email này.
    </p>
  </div>
</body>
</html>`;
}

export function buildPasswordResetEmail(resetUrl: string, userName?: string | null) {
  const greeting = userName ? `Chào ${userName},` : "Xin chào,";
  return {
    subject: "Đặt lại mật khẩu Trevo",
    html: brand(`
      <p>${greeting}</p>
      <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Bấm vào nút bên dưới để chọn mật khẩu mới:</p>
      <p style="margin: 24px 0;">
        <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background: #111827; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 500;">
          Đặt lại mật khẩu
        </a>
      </p>
      <p style="font-size: 13px; color: #6b7280;">Liên kết sẽ hết hạn sau 60 phút. Nếu bạn không yêu cầu, vui lòng bỏ qua email này.</p>
      <p style="font-size: 13px; color: #6b7280;">Hoặc sao chép URL sau vào trình duyệt:<br /><span style="word-break: break-all;">${resetUrl}</span></p>
    `),
    text: `${greeting}\n\nĐặt lại mật khẩu Trevo: ${resetUrl}\n\nLiên kết hết hạn sau 60 phút.`,
  };
}

export function buildEmailVerificationEmail(verifyUrl: string, userName?: string | null) {
  const greeting = userName ? `Chào ${userName},` : "Xin chào,";
  return {
    subject: "Xác thực email Trevo",
    html: brand(`
      <p>${greeting}</p>
      <p>Cảm ơn bạn đã đăng ký Trevo. Vui lòng xác thực email để kích hoạt tài khoản:</p>
      <p style="margin: 24px 0;">
        <a href="${verifyUrl}" style="display: inline-block; padding: 12px 24px; background: #111827; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 500;">
          Xác thực email
        </a>
      </p>
      <p style="font-size: 13px; color: #6b7280;">Hoặc sao chép URL sau vào trình duyệt:<br /><span style="word-break: break-all;">${verifyUrl}</span></p>
    `),
    text: `${greeting}\n\nXác thực email Trevo: ${verifyUrl}`,
  };
}
