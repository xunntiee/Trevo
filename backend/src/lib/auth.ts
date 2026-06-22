import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { organization } from "better-auth/plugins/organization";
import { and, eq, ne } from "drizzle-orm";
import { env } from "../config/env";
import { db } from "../db";
import {
  departments,
  jobRoles,
  member as memberTable,
  memberProfiles,
} from "../db/schema";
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

async function validateInvitationDepartment(
  organizationId: string,
  departmentId: string | null | undefined
) {
  if (!departmentId) {
    return null;
  }

  const department = await db.query.departments.findFirst({
    where: and(eq(departments.id, departmentId), eq(departments.organizationId, organizationId)),
    columns: { id: true, isActive: true },
  });

  if (!department || !department.isActive) {
    throw new APIError("BAD_REQUEST", {
      message: "Phòng ban ban đầu không hợp lệ hoặc đã ngưng hoạt động.",
    });
  }

  return department.id;
}

async function validateInvitationJobRole(
  organizationId: string,
  jobRoleId: string | null | undefined
) {
  if (!jobRoleId) {
    return null;
  }

  const jobRole = await db.query.jobRoles.findFirst({
    where: and(eq(jobRoles.id, jobRoleId), eq(jobRoles.organizationId, organizationId)),
    columns: { id: true, isActive: true },
  });

  if (!jobRole || !jobRole.isActive) {
    throw new APIError("BAD_REQUEST", {
      message: "Vai trò công việc ban đầu không hợp lệ hoặc đã ngưng hoạt động.",
    });
  }

  return jobRole.id;
}

async function upsertInvitationProfileAssignment(input: {
  memberId: string;
  organizationId: string;
  departmentId: string | null | undefined;
  jobRoleId: string | null | undefined;
}) {
  const departmentId = await validateInvitationDepartment(input.organizationId, input.departmentId);
  const jobRoleId = await validateInvitationJobRole(input.organizationId, input.jobRoleId);
  const existing = await db.query.memberProfiles.findFirst({
    where: eq(memberProfiles.memberId, input.memberId),
  });

  if (!existing) {
    await db.insert(memberProfiles).values({
      memberId: input.memberId,
      organizationId: input.organizationId,
      status: "active",
      departmentId,
      jobRoleId,
      joinedAt: new Date(),
      updatedAt: new Date(),
    });
    return;
  }

  await db
    .update(memberProfiles)
    .set({
      departmentId,
      jobRoleId,
      joinedAt: existing.joinedAt ?? new Date(),
      updatedAt: new Date(),
    })
    .where(eq(memberProfiles.memberId, input.memberId));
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
      schema: {
        invitation: {
          additionalFields: {
            departmentId: {
              type: "string",
              required: false,
            },
            jobRoleId: {
              type: "string",
              required: false,
            },
          },
        },
      },
      organizationHooks: {
        beforeCreateInvitation: async ({ invitation, organization: org }) => {
          const departmentId =
            invitation.role === "owner"
              ? null
              : await validateInvitationDepartment(org.id, invitation.departmentId);
          const jobRoleId =
            invitation.role === "owner"
              ? null
              : await validateInvitationJobRole(org.id, invitation.jobRoleId);

          return {
            data: {
              departmentId,
              jobRoleId,
            },
          };
        },
        afterAcceptInvitation: async ({ invitation, member, organization: org }) => {
          await upsertInvitationProfileAssignment({
            memberId: member.id,
            organizationId: org.id,
            departmentId: invitation.departmentId,
            jobRoleId: invitation.jobRoleId,
          });
        },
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
