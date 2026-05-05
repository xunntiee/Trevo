import { asc, eq } from "drizzle-orm";
import { db } from "../../db";
import { member, user } from "../../db/schema";
import { resolveMembership } from "../../lib/access-control";

export async function listWorkspaceMembersService(
  organizationId: string,
  userId: string | undefined
) {
  await resolveMembership(organizationId, userId);

  const rows = await db
    .select({
      memberId: member.id,
      userId: user.id,
      name: user.name,
      email: user.email,
      role: member.role,
    })
    .from(member)
    .innerJoin(user, eq(member.userId, user.id))
    .where(eq(member.organizationId, organizationId))
    .orderBy(asc(member.createdAt));

  return rows;
}
