import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { organization } from "better-auth/plugins/organization";
import { env } from "../config/env";
import { db } from "../db";
import { buildPasswordResetEmail, sendEmail } from "./email";
import { logger } from "./logger";

/**
 * Password policy enforced at sign-up time via password-policy.middleware.ts.
 * better-auth handles bcrypt hashing internally; we only configure minimum length here.
 */
export const PASSWORD_MIN_LENGTH = 12;

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
  }),
  baseURL: env.APP_BASE_URL,
  trustedOrigins: env.trustedOrigins,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: PASSWORD_MIN_LENGTH,
    // Hook fired by better-auth's POST /request-password-reset endpoint.
    sendResetPassword: async ({ user, url }) => {
      try {
        const email = buildPasswordResetEmail(url, user.name);
        await sendEmail({ to: user.email, ...email });
      } catch (error) {
        logger.error("Failed to send password reset email", {
          userId: user.id,
          message: error instanceof Error ? error.message : String(error),
        });
        // Do not re-throw; we do not want the API response to reveal whether the email exists.
      }
    },
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 60 * 60, // 60 minutes
  },
  plugins: [organization()],
});
