import { randomUUID } from "node:crypto";
import { eq, and } from "drizzle-orm";
import { auth } from "../lib/auth";
import { closeDb, db } from "../db";
import { user as userTable, organization as orgTable, member as memberTable, apiKeys as apiKeyTable } from "../db/schema";
import { hashApiKey } from "../lib/api-key";

async function main() {
  const orgId = process.env.TREVO_ORG_ID?.trim();
  const email = process.env.TREVO_EMAIL?.trim();
  const password = process.env.TREVO_PASSWORD?.trim();
  const apiKey = process.env.TREVO_API_KEY?.trim();
  const orgSlug = process.env.TREVO_ORG_SLUG?.trim() || "tea-station";
  const allowedOrigins = (
    process.env.TREVO_ALLOWED_ORIGINS?.split(",") ?? [
      "http://localhost:60001",
      "http://127.0.0.1:60001",
      "http://localhost:7617",
      "http://127.0.0.1:7617",
    ]
  )
    .map((value) => value.trim())
    .filter(Boolean);
  const orgName = "Tea Station";

  console.log("🛠️  Bắt đầu thiết lập tổ chức cục bộ từ cấu hình Landing Page...");
  console.log(`- Org ID: ${orgId}`);
  console.log(`- Org Slug: ${orgSlug}`);
  console.log(`- Email: ${email}`);
  console.log(`- API Key: ${apiKey ? apiKey.slice(0, 15) + "..." : "undefined"}`);
  console.log(`- Allowed Origins: ${allowedOrigins.join(", ")}`);

  if (!orgId || !email || !password || !apiKey) {
    console.error("❌ Lỗi: Thiếu cấu hình trong môi trường. Vui lòng kiểm tra các biến:");
    console.error("TREVO_ORG_ID, TREVO_EMAIL, TREVO_PASSWORD, TREVO_API_KEY");
    process.exit(1);
  }

  try {
    // 0. Dọn dẹp tổ chức cũ nếu trùng slug nhưng khác ID
    const existingSlugOrg = await db.query.organization.findFirst({
      where: eq(orgTable.slug, orgSlug),
    });

    if (existingSlugOrg && existingSlugOrg.id !== orgId) {
      console.log(`⚠️ Phát hiện tổ chức cũ trùng slug: ${orgSlug} (ID: ${existingSlugOrg.id}). Đang xoá để giải phóng slug...`);
      try {
        // Xoá các khoá ngoại trước để tránh lỗi ràng buộc
        await db.delete(apiKeyTable).where(eq(apiKeyTable.organizationId, existingSlugOrg.id));
        await db.delete(memberTable).where(eq(memberTable.organizationId, existingSlugOrg.id));
        await db.delete(orgTable).where(eq(orgTable.id, existingSlugOrg.id));
        console.log("✅ Đã giải phóng slug thành công.");
      } catch (err) {
        console.log("⚠️ Không thể xoá cứng tổ chức cũ (có thể có ràng buộc khác), tiến hành đổi tên slug cũ...");
        const tempSlug = `${orgSlug}_old_${Date.now().toString().slice(-4)}`;
        await db.update(orgTable).set({ slug: tempSlug }).where(eq(orgTable.id, existingSlugOrg.id));
        console.log(`✅ Đã đổi slug cũ thành: ${tempSlug}`);
      }
    }

    // 1. Tạo/Tìm người dùng
    let dbUser = await db.query.user.findFirst({
      where: eq(userTable.email, email),
      columns: { id: true },
    });

    let userId = dbUser?.id;

    if (!userId) {
      console.log(`👤 Đang đăng ký người dùng mới: ${email}...`);
      await auth.api.signUpEmail({
        body: {
          name: "Tea Station Owner",
          email: email,
          password: password,
        },
      });

      dbUser = await db.query.user.findFirst({
        where: eq(userTable.email, email),
        columns: { id: true },
      });
      userId = dbUser?.id;
      if (!userId) {
        throw new Error("Không thể tạo người dùng thông qua Better Auth.");
      }
      console.log(`✅ Đăng ký người dùng thành công (ID: ${userId})`);
    } else {
      console.log(`👤 Người dùng đã tồn tại (ID: ${userId})`);
    }

    // 2. Tạo tổ chức
    let org = await db.query.organization.findFirst({
      where: eq(orgTable.id, orgId),
      columns: { id: true },
    });

    if (!org) {
      console.log(`🏢 Đang tạo tổ chức mới: ${orgName} (Slug: ${orgSlug}, ID: ${orgId})...`);
      await db.insert(orgTable).values({
        id: orgId,
        name: orgName,
        slug: orgSlug,
        logo: null,
        createdAt: new Date(),
        metadata: null,
      });
      console.log("✅ Tạo tổ chức thành công.");
    } else {
      console.log("🏢 Tổ chức đã tồn tại.");
    }

    // 3. Liên kết thành viên Owner
    const member = await db.query.member.findFirst({
      where: and(
        eq(memberTable.organizationId, orgId),
        eq(memberTable.userId, userId)
      ),
    });

    if (!member) {
      console.log("🔗 Đang thiết lập liên kết thành viên Owner...");
      await db.insert(memberTable).values({
        id: `mbr_${randomUUID().replace(/-/g, "").slice(0, 24)}`,
        organizationId: orgId,
        userId: userId,
        role: "owner",
        createdAt: new Date(),
      });
      console.log("✅ Thiết lập Owner thành công.");
    } else {
      console.log("🔗 Người dùng đã là thành viên của tổ chức.");
    }

    // 4. Tạo API Key
    const keyHash = hashApiKey(apiKey);
    const existingKey = await db.query.apiKeys.findFirst({
      where: eq(apiKeyTable.keyHash, keyHash),
    });

    if (!existingKey) {
      console.log("🔑 Đang đăng ký API Key cho tổ chức...");
      await db.insert(apiKeyTable).values({
        id: `key_${randomUUID().replace(/-/g, "").slice(0, 24)}`,
        organizationId: orgId,
        name: "Landing Page API Key",
        keyHash: keyHash,
        keyPrefix: apiKey.slice(0, 12),
        createdBy: userId,
        allowedIps: null,
        allowedOrigins: allowedOrigins.join(","),
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 năm
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      console.log("✅ Đăng ký API Key thành công.");
    } else {
      console.log("🔑 API Key đã tồn tại trên hệ thống.");
    }

    console.log("🎉 Hoàn tất thiết lập Tổ chức & Tài khoản cục bộ!");
  } catch (error) {
    console.error("❌ Lỗi thiết lập:", error);
    process.exit(1);
  } finally {
    await closeDb();
  }
}

main();
