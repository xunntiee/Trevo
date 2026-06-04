import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { organization } from "better-auth/plugins/organization";
import { and, eq, ne } from "drizzle-orm";
import { env } from "../config/env";
import { db } from "../db";
import { member as memberTable } from "../db/schema";
import { buildPasswordResetEmail, sendEmail } from "./email";
import { logger } from "./logger";

/**
 * Block removing/demoting the last owner of an organization.
 * Without this guard, the workspace becomes a zombie — no one can manage it
 * (e.g. invite new members, change settings) because owner privileges are gone.
 *
 * Returns true if `targetMemberId` is currently the ONLY owner of the org.
 */
async function isLastOwner(
  organizationId: string,
  targetMemberId: string
): Promise<boolean> {
  const otherOwner = await db.query.member.findFirst({
    where: and(
      eq(memberTable.organizationId, organizationId),
      eq(memberTable.role, "owner"),
      ne(memberTable.id, targetMemberId)
    ),
    columns: { id: true },
  });

  return !otherOwner;
}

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
  plugins: [
    organization({
      organizationHooks: {
        beforeRemoveMember: async ({ member, organization: org }) => {
          if (member.role === "owner" && (await isLastOwner(org.id, member.id))) {
            throw new APIError("BAD_REQUEST", {
              message:
                "Không thể xoá owner cuối cùng của workspace. Hãy chuyển quyền owner cho thành viên khác trước.",
            });
          }
        },
        beforeUpdateMemberRole: async ({ member, newRole, organization: org }) => {
          // Cũng chặn demote owner cuối thành "member" → cùng tác hại như remove.
          if (
            member.role === "owner" &&
            newRole !== "owner" &&
            (await isLastOwner(org.id, member.id))
          ) {
            throw new APIError("BAD_REQUEST", {
              message:
                "Không thể hạ quyền owner cuối cùng của workspace. Hãy nâng quyền cho thành viên khác trước.",
            });
          }
        },
      },
    }),
  ],
});
