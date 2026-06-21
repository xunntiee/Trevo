import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { auth } from "../lib/auth";
import { closeDb, db } from "../db";
import {
  apiKeys,
  categories,
  customers,
  departments,
  expenses,
  incomes,
  jobRoles,
  member,
  memberProfiles,
  orderItems,
  orders,
  organization,
  products,
  user,
} from "../db/schema";
import { createAuditLogTx } from "../lib/audit-log";
import { hashApiKey } from "../lib/api-key";
import {
  createEmptyStoredPermissionMatrix,
  serializeStoredPermissionMatrix,
} from "../lib/permission-matrix";
import { createStockTransactionTx } from "../modules/stock/stock.shared";
import {
  demoAccounts,
  demoApiKey,
  demoCategories,
  demoCustomers,
  demoDate,
  demoOrders,
  demoOrganization,
  demoProducts,
  demoRootCategory,
  resolveOrderTotal,
} from "./demo-fixtures";
import { resetDemoData } from "./reset-demo";

type SeedUsers = {
  ownerUserId: string;
  memberUserId: string;
};

const demoDepartmentIds = {
  leadership: "trevo-demo-dept-leadership",
  sales: "trevo-demo-dept-sales",
} as const;

const demoJobRoleIds = {
  salesStaff: "trevo-demo-role-sales-staff",
} as const;

function createSalesStaffPermissions() {
  const matrix = createEmptyStoredPermissionMatrix();

  matrix.category.view = true;
  matrix.product.view = true;
  matrix.stock.view = true;
  matrix.customer.view = true;
  matrix.customer.create = true;
  matrix.customer.update = true;
  matrix.order.view = true;
  matrix.order.create = true;
  matrix.order.update = true;

  return serializeStoredPermissionMatrix(matrix);
}

async function createDemoUsers() {
  await auth.api.signUpEmail({
    body: {
      name: demoAccounts.owner.name,
      email: demoAccounts.owner.email,
      password: demoAccounts.owner.password,
    },
  });

  await auth.api.signUpEmail({
    body: {
      name: demoAccounts.member.name,
      email: demoAccounts.member.email,
      password: demoAccounts.member.password,
    },
  });

  const ownerUser = await db.query.user.findFirst({
    where: eq(user.email, demoAccounts.owner.email),
    columns: { id: true },
  });
  const memberUser = await db.query.user.findFirst({
    where: eq(user.email, demoAccounts.member.email),
    columns: { id: true },
  });

  if (!ownerUser || !memberUser) {
    throw new Error("Failed to create Better Auth demo users");
  }

  return {
    ownerUserId: ownerUser.id,
    memberUserId: memberUser.id,
  } satisfies SeedUsers;
}

async function seedOrganizationAndMembers(users: SeedUsers) {
  const createdAt = demoDate("2026-05-01T08:30:00+07:00");
  await db.transaction(async (tx) => {
    await tx.insert(organization).values({
      id: demoOrganization.id,
      name: demoOrganization.name,
      slug: demoOrganization.slug,
      logo: null,
      createdAt,
      metadata: {
        payment: {
          provider: "sepay",
          bankCode: "MB",
          bankAccount: "0123456789",
          accountName: "Trevo Demo Store",
          qrTemplate: "compact",
          webhookSecret: "trevo-demo-sepay-secret",
        },
        publicStorefrontOrigins: ["http://localhost:3000", "http://localhost:5173"],
      },
    });

    await tx.insert(member).values([
      {
        id: demoAccounts.owner.memberId,
        organizationId: demoOrganization.id,
        userId: users.ownerUserId,
        role: "owner",
        createdAt,
      },
      {
        id: demoAccounts.member.memberId,
        organizationId: demoOrganization.id,
        userId: users.memberUserId,
        role: "member",
        createdAt,
      },
    ]);
  });
}

async function seedWorkspaceStructure(users: SeedUsers) {
  const createdAt = demoDate("2026-05-01T11:00:00+07:00");

  await db.transaction(async (tx) => {
    await tx.insert(departments).values([
      {
        id: demoDepartmentIds.leadership,
        organizationId: demoOrganization.id,
        code: "BGD",
        name: "Ban dieu hanh",
        description: "Bo phan quan tri va ra quyet dinh",
        managerMemberId: demoAccounts.owner.memberId,
        isActive: true,
        createdAt,
        updatedAt: createdAt,
      },
      {
        id: demoDepartmentIds.sales,
        organizationId: demoOrganization.id,
        code: "KD",
        name: "Kinh doanh",
        description: "Bo phan xu ly ban hang va cham soc khach hang",
        managerMemberId: demoAccounts.owner.memberId,
        isActive: true,
        createdAt,
        updatedAt: createdAt,
      },
    ]);

    await tx.insert(jobRoles).values({
      id: demoJobRoleIds.salesStaff,
      organizationId: demoOrganization.id,
      name: "Nhan vien ban hang",
      description: "Vai tro demo cho nhan vien xu ly khach hang, don hang va theo doi ton kho",
      permissions: createSalesStaffPermissions(),
      isSystem: false,
      isActive: true,
      createdAt,
      updatedAt: createdAt,
    });

    await tx.insert(memberProfiles).values([
      {
        memberId: demoAccounts.owner.memberId,
        organizationId: demoOrganization.id,
        memberCode: "TV-0001",
        employeeCode: "EMP-0001",
        jobTitle: "Chu cua hang",
        phone: "0909000001",
        address: "TP.HCM",
        status: "active",
        departmentId: demoDepartmentIds.leadership,
        jobRoleId: null,
        joinedAt: createdAt,
        createdAt,
        updatedAt: createdAt,
      },
      {
        memberId: demoAccounts.member.memberId,
        organizationId: demoOrganization.id,
        memberCode: "TV-0002",
        employeeCode: "EMP-0002",
        jobTitle: "Nhan vien ban hang",
        phone: "0909000002",
        address: "TP.HCM",
        status: "active",
        departmentId: demoDepartmentIds.sales,
        jobRoleId: demoJobRoleIds.salesStaff,
        joinedAt: createdAt,
        createdAt,
        updatedAt: createdAt,
      },
    ]);
  });
}

async function seedCatalog(users: SeedUsers) {
  const categoryCreatedAt = demoDate("2026-05-01T09:00:00+07:00");
  const productCreatedAt = demoDate("2026-05-01T10:00:00+07:00");

  await db.transaction(async (tx) => {
    await tx.insert(categories).values([
      {
        id: demoRootCategory.id,
        organizationId: demoOrganization.id,
        name: demoRootCategory.name,
        description: demoRootCategory.description,
        parentCategoryId: null,
        createdBy: users.ownerUserId,
        createdAt: categoryCreatedAt,
        updatedAt: categoryCreatedAt,
      },
      ...demoCategories.map((category, index) => ({
        id: category.id,
        organizationId: demoOrganization.id,
        name: category.name,
        description: category.description,
        parentCategoryId: category.parentCategoryId,
        createdBy: users.ownerUserId,
        createdAt: new Date(categoryCreatedAt.getTime() + (index + 1) * 60_000),
        updatedAt: new Date(categoryCreatedAt.getTime() + (index + 1) * 60_000),
      })),
    ]);

    await tx.insert(products).values(
      demoProducts.map((product, index) => ({
        id: product.id,
        organizationId: demoOrganization.id,
        categoryId: product.categoryId,
        name: product.name,
        sku: product.sku,
        barcode: null,
        salePrice: product.salePrice,
        costPrice: product.costPrice,
        currentStock: 0,
        unit: product.unit,
        isActive: true,
        createdBy: users.ownerUserId,
        deletedAt: null,
        createdAt: new Date(productCreatedAt.getTime() + index * 60_000),
        updatedAt: new Date(productCreatedAt.getTime() + index * 60_000),
      }))
    );
  });
}

async function seedStockAndExpenses(users: SeedUsers) {
  const stockStartedAt = demoDate("2026-05-02T08:00:00+07:00");

  await db.transaction(async (tx) => {
    for (const [index, product] of demoProducts.entries()) {
      const createdAt = new Date(stockStartedAt.getTime() + index * 15 * 60_000);
      const stockResult = await createStockTransactionTx(tx, {
        organizationId: demoOrganization.id,
        userId: users.ownerUserId,
        productId: product.id,
        type: "in",
        quantity: product.initialStock,
        referenceType: "manual",
        notes: `Nhap kho demo cho ${product.name}`,
        createdAt,
      });

      await createAuditLogTx(tx, {
        organizationId: demoOrganization.id,
        actorUserId: users.ownerUserId,
        action: "stock.manual_adjustment",
        entityType: "stock_transaction",
        entityId: stockResult.transaction.id,
        beforeData: {
          productId: product.id,
          currentStock: stockResult.previousStock,
        },
        afterData: {
          productId: product.id,
          currentStock: stockResult.currentStock,
          quantityDelta: stockResult.transaction.quantity,
          type: "in",
          notes: stockResult.transaction.notes,
        },
        createdAt,
      });

      await tx.insert(expenses).values({
        id: randomUUID(),
        organizationId: demoOrganization.id,
        name: `Nhap kho: ${product.name}`,
        categoryId: "stock_in",
        referenceId: stockResult.transaction.id,
        amount: product.initialStock * product.costPrice,
        dueDate: createdAt,
        completedDate: createdAt,
        notes: stockResult.transaction.notes,
        createdBy: users.ownerUserId,
        createdAt,
        updatedAt: createdAt,
      });
    }
  });
}

async function seedCustomers(users: SeedUsers) {
  const customerCreatedAt = demoDate("2026-05-03T09:00:00+07:00");

  await db.insert(customers).values(
    demoCustomers.map((customer, index) => ({
      id: customer.id,
      organizationId: demoOrganization.id,
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      address: customer.address,
      notes: customer.notes,
      createdBy:
        customer.assignee === "owner" ? users.ownerUserId : users.memberUserId,
      assignedTo:
        customer.assignee === "owner"
          ? demoAccounts.owner.memberId
          : demoAccounts.member.memberId,
      deletedAt: null,
      createdAt: new Date(customerCreatedAt.getTime() + index * 45 * 60_000),
      updatedAt: new Date(customerCreatedAt.getTime() + index * 45 * 60_000),
    }))
  );
}

async function seedOrdersAndIncomes(users: SeedUsers) {
  await db.transaction(async (tx) => {
    for (const order of demoOrders) {
      const createdAt = demoDate(order.createdAt);
      const updatedAt = new Date(createdAt.getTime() + 45 * 60_000);
      const assignedTo =
        order.assignedTo === "owner"
          ? demoAccounts.owner.memberId
          : order.assignedTo === "member"
            ? demoAccounts.member.memberId
            : null;
      const createdBy =
        order.createdBy === "owner"
          ? users.ownerUserId
          : order.createdBy === "member"
            ? users.memberUserId
            : null;
      const { subtotal, total } = resolveOrderTotal(order);

      await tx.insert(orders).values({
        id: order.id,
        organizationId: demoOrganization.id,
        customerId: order.customerId,
        orderNumber: order.orderNumber,
        status: order.status,
        paymentStatus: order.paymentStatus,
        shippingStatus: order.shippingStatus,
        paymentMethod: order.paymentMethod,
        subtotal,
        discountAmount: order.discountAmount,
        shippingFee: order.shippingFee,
        total,
        notes: order.notes,
        isPublicOrder: order.isPublicOrder,
        deliveryInfo: order.deliveryInfo,
        createdBy,
        assignedTo,
        createdAt,
        updatedAt,
      });

      await tx.insert(orderItems).values(
        order.items.map((item) => ({
          id: randomUUID(),
          orderId: order.id,
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          subtotal: item.quantity * item.unitPrice,
          createdAt,
        }))
      );

      if (
        order.status !== "pending" ||
        order.paymentStatus !== "pending" ||
        order.shippingStatus !== "pending"
      ) {
        await createAuditLogTx(tx, {
          organizationId: demoOrganization.id,
          actorUserId: createdBy,
          action: "order.status_changed",
          entityType: "order",
          entityId: order.id,
          beforeData: {
            status: "pending",
            paymentStatus: "pending",
            shippingStatus: "pending",
          },
          afterData: {
            status: order.status,
            paymentStatus: order.paymentStatus,
            shippingStatus: order.shippingStatus,
          },
          createdAt: updatedAt,
        });
      }

      if (order.paymentStatus === "paid") {
        await tx.insert(incomes).values({
          id: randomUUID(),
          organizationId: demoOrganization.id,
          name: order.orderNumber,
          categoryId: "orders",
          referenceId: order.id,
          amount: total,
          expectedDate: createdAt,
          receivedDate: updatedAt,
          notes: order.notes,
          createdBy,
          createdAt,
          updatedAt,
        });
      }

      if (order.shippingStatus === "completed") {
        for (const item of order.items) {
          await createStockTransactionTx(tx, {
            organizationId: demoOrganization.id,
            userId: createdBy ?? users.ownerUserId,
            productId: item.productId,
            type: "out",
            quantity: item.quantity,
            referenceType: "order",
            referenceId: order.id,
            notes: `Xuat kho cho ${order.orderNumber}`,
            createdAt: updatedAt,
          });
        }
      }
    }
  });
}

async function seedApiKey(users: SeedUsers) {
  const createdAt = demoDate("2026-05-04T11:00:00+07:00");
  await db.insert(apiKeys).values({
    id: demoApiKey.id,
    organizationId: demoOrganization.id,
    name: demoApiKey.name,
    keyHash: hashApiKey(demoApiKey.rawKey),
    keyPrefix: demoApiKey.rawKey.slice(0, 12),
    createdBy: users.ownerUserId,
    allowedIps: null,
    allowedOrigins: demoApiKey.allowedOrigins.join(","),
    expiresAt: demoDate("2027-12-31T23:59:59+07:00"),
    lastUsedAt: demoDate("2026-05-06T09:45:00+07:00"),
    revokedAt: null,
    createdAt,
    updatedAt: createdAt,
  });
}

async function main() {
  try {
    await resetDemoData({ quiet: true });
    const users = await createDemoUsers();
    await seedOrganizationAndMembers(users);
    await seedWorkspaceStructure(users);
    await seedCatalog(users);
    await seedStockAndExpenses(users);
    await seedCustomers(users);
    await seedOrdersAndIncomes(users);
    await seedApiKey(users);

    console.log("Seed demo data completed");
    console.log(`Owner: ${demoAccounts.owner.email} / ${demoAccounts.owner.password}`);
    console.log(`Member: ${demoAccounts.member.email} / ${demoAccounts.member.password}`);
    console.log(`Public order URL: /${demoOrganization.slug}/order`);
    console.log(`External API key: ${demoApiKey.rawKey}`);
  } finally {
    await closeDb();
  }
}

main().catch((error) => {
  console.error("Seed demo data failed");
  console.error(error);
  process.exit(1);
});
