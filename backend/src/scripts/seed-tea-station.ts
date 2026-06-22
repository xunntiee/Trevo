import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { auth } from "../lib/auth";
import { closeDb, db } from "../db";
import {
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
  paymentEvents,
  paymentTransactions,
  products,
  promotions,
  purchaseOrderItems,
  purchaseOrders,
  suppliers,
  categories,
  user,
} from "../db/schema";
import { refreshOrderDailyMetricsTx } from "../lib/order-daily-metrics";
import { createStockTransactionTx } from "../modules/stock/stock.shared";
import { resetTeaStationData } from "./reset-tea-station";
import {
  teaStationCategories,
  teaStationCustomerNames,
  teaStationDepartments,
  teaStationExpenseTemplates,
  teaStationJobRoles,
  teaStationLogoUrl,
  teaStationOrgName,
  teaStationOrgSlug,
  teaStationProducts,
  teaStationPromotions,
  teaStationStorefrontOrigins,
  teaStationSuppliers,
  teaStationTeamAccounts,
  teaStationTeamPassword,
} from "./tea-station-fixtures";

type TeamContext = {
  userId: string;
  memberId: string;
  email: string;
  role: string;
  key: string;
  name: string;
};

type ProductContext = {
  id: string;
  name: string;
  sku: string;
  unit: string;
  salePrice: number;
  listPrice: number;
  currentSellingPrice: number;
  costPrice: number;
  imageUrl: string;
  categoryKey: string;
};

function dateAt(value: string) {
  return new Date(value);
}

function addHours(date: Date, hours: number) {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

function money(value: number) {
  return Math.round(value);
}

const teaStationImageBaseUrl =
  process.env.TEA_STATION_IMAGE_BASE_URL?.trim().replace(/\/$/, "") ||
  "http://127.0.0.1:3200/assets/products";

function buildProductDescription(name: string, categoryLabel: string, actualDescription?: string) {
  return {
    shortDescription: actualDescription || `${name} là dòng sản phẩm ${categoryLabel.toLowerCase()} cao cấp từ Tea Station.`,
    description: actualDescription || `${name} thuộc bộ sưu tập ${categoryLabel}, mang hương vị tinh tế tự nhiên.`,
    internalNote: `Seed local Tea Station cho ${categoryLabel}.`,
  };
}

function buildImageUrl(imageName: string) {
  return `${teaStationImageBaseUrl}/${imageName}`;
}

function buildSku(categoryKey: string, index: number) {
  return `TS-${categoryKey.slice(0, 3).toUpperCase()}-${String(index + 1).padStart(3, "0")}`;
}

function buildCustomer(customerName: string, index: number) {
  return {
    id: randomUUID(),
    customerCode: `CUS-TS-${String(index + 1).padStart(3, "0")}`,
    name: customerName,
    customerType: index % 4 === 0 ? "wholesale" : "retail",
    phone: `0909${String(100000 + index).slice(-6)}`,
    email: `customer${index + 1}@tea-station.local`,
    address: `${index + 10} Nguyễn Huệ, Quận ${((index % 7) + 1).toString()}, TP.HCM`,
    notes:
      index % 3 === 0
        ? "Khách hàng đặt lại theo chu kỳ 2 tuần."
        : "Khách hàng retail/corporate được tạo để test dashboard và CRM.",
    companyName: index % 4 === 0 ? customerName : null,
    contactPerson: index % 4 === 0 ? `Người mua ${index + 1}` : null,
    preferredPaymentMethod: index % 4 === 0 ? "bank_transfer" : "cash",
    paymentTermsDays: index % 4 === 0 ? 7 : 0,
    creditLimit: index % 4 === 0 ? 5_000_000 : 0,
    loyaltyTier: index % 5 === 0 ? "gold" : index % 2 === 0 ? "silver" : "standard",
    loyaltyPoints: (index + 1) * 7,
    sourceChannel: index % 3 === 0 ? "zalo" : "walk_in",
  };
}

async function ensureTeamUsers() {
  const result = new Map<string, { userId: string; email: string; name: string }>();

  for (const accountItem of teaStationTeamAccounts) {
    let existingUser = await db.query.user.findFirst({
      where: eq(user.email, accountItem.email),
      columns: { id: true, email: true, name: true },
    });

    if (!existingUser) {
      await auth.api.signUpEmail({
        body: {
          name: accountItem.name,
          email: accountItem.email,
          password: teaStationTeamPassword,
        },
      });

      existingUser = await db.query.user.findFirst({
        where: eq(user.email, accountItem.email),
        columns: { id: true, email: true, name: true },
      });
    }

    if (!existingUser) {
      throw new Error(`Failed to create Tea Station team user ${accountItem.email}`);
    }

    result.set(accountItem.key, {
      userId: existingUser.id,
      email: existingUser.email,
      name: existingUser.name,
    });
  }

  return result;
}

async function resolveTeaStationContext() {
  const org = await db.query.organization.findFirst({
    where: eq(organization.slug, teaStationOrgSlug),
    columns: { id: true, slug: true, name: true },
  });

  if (!org) {
    throw new Error(
      `Organization slug "${teaStationOrgSlug}" not found. Create owner + org in Trevo first.`
    );
  }

  const ownerMembership = await db.query.member.findFirst({
    where: eq(member.organizationId, org.id),
    columns: { id: true, userId: true, role: true },
  });

  if (!ownerMembership?.userId || ownerMembership.role !== "owner") {
    throw new Error(`No owner membership found for organization "${teaStationOrgSlug}"`);
  }

  return {
    organizationId: org.id,
    ownerUserId: ownerMembership.userId,
    ownerMemberId: ownerMembership.id,
  };
}

async function main() {
  try {
    const ctx = await resolveTeaStationContext();
    await resetTeaStationData({ quiet: true });
    const teamUsers = await ensureTeamUsers();

    const metricDates = new Set<string>();

    await db.transaction(async (tx) => {
      await tx
        .update(organization)
        .set({
          name: teaStationOrgName,
          slug: teaStationOrgSlug,
          logo: teaStationLogoUrl,
          metadata: {
            publicStorefrontOrigins: teaStationStorefrontOrigins,
            payment: {
              provider: "sepay",
              bankCode: "",
              bankAccount: "",
              accountName: "",
              qrTemplate: "compact",
              webhookSecret: "",
            },
          },
        })
        .where(eq(organization.id, ctx.organizationId));

      await tx.insert(departments).values(
        teaStationDepartments.map((item, index) => ({
          id: item.id,
          organizationId: ctx.organizationId,
          code: item.code,
          name: item.name,
          description: `${item.name} - Tea Station local seed`,
          parentDepartmentId: null,
          managerMemberId: null,
          isActive: true,
          createdAt: dateAt(
            `2026-06-01T${String(index + 8).padStart(2, "0")}:00:00+07:00`
          ),
          updatedAt: dateAt(
            `2026-06-01T${String(index + 8).padStart(2, "0")}:00:00+07:00`
          ),
        }))
      );

      await tx.insert(jobRoles).values(
        teaStationJobRoles.map((item, index) => ({
          id: item.id,
          organizationId: ctx.organizationId,
          name: item.name,
          description: item.description,
          permissions: null,
          isSystem: false,
          isActive: true,
          createdAt: dateAt(`2026-06-01T1${index}:00:00+07:00`),
          updatedAt: dateAt(`2026-06-01T1${index}:00:00+07:00`),
        }))
      );

      const insertedTeamMembers: TeamContext[] = [];

      for (const accountItem of teaStationTeamAccounts) {
        const linkedUser = teamUsers.get(accountItem.key);
        if (!linkedUser) {
          throw new Error(`Missing linked user for ${accountItem.key}`);
        }

        const memberId = `tea-station-member-${accountItem.key}`;
        await tx.insert(member).values({
          id: memberId,
          organizationId: ctx.organizationId,
          userId: linkedUser.userId,
          role: accountItem.role,
          createdAt: dateAt(accountItem.joinedAt),
        });

        insertedTeamMembers.push({
          userId: linkedUser.userId,
          memberId,
          email: linkedUser.email,
          role: accountItem.role,
          key: accountItem.key,
          name: linkedUser.name,
        });
      }

      await tx.insert(memberProfiles).values(
        insertedTeamMembers.map((teamMember) => {
          const source = teaStationTeamAccounts.find((item) => item.key === teamMember.key)!;
          const departmentRecord = teaStationDepartments.find(
            (item) => item.key === source.departmentKey
          )!;
          const jobRoleRecord = teaStationJobRoles.find(
            (item) => item.key === source.jobRoleKey
          )!;

          return {
            memberId: teamMember.memberId,
            organizationId: ctx.organizationId,
            avatarUrl: null,
            memberCode: source.memberCode,
            employeeCode: source.employeeCode,
            jobTitle: source.jobTitle,
            phone: source.phone,
            address: source.address,
            status: source.status,
            departmentId: departmentRecord.id,
            jobRoleId: jobRoleRecord.id,
            joinedAt: dateAt(source.joinedAt),
            createdAt: dateAt(source.joinedAt),
            updatedAt: dateAt(source.joinedAt),
          };
        })
      );

      await tx.insert(suppliers).values(
        teaStationSuppliers.map((item, index) => ({
          id: item.id,
          organizationId: ctx.organizationId,
          code: item.code,
          name: item.name,
          contactPerson: item.contactPerson,
          phone: item.phone,
          email: item.email,
          address: item.address,
          notes: item.notes,
          createdBy: ctx.ownerUserId,
          deletedAt: null,
          createdAt: dateAt(
            `2026-06-02T${String(index + 8).padStart(2, "0")}:00:00+07:00`
          ),
          updatedAt: dateAt(
            `2026-06-02T${String(index + 8).padStart(2, "0")}:00:00+07:00`
          ),
        }))
      );

      await tx.insert(categories).values(
        teaStationCategories.map((item, index) => ({
          id: item.id,
          organizationId: ctx.organizationId,
          name: item.name,
          description: item.description,
          parentCategoryId: null,
          createdBy: ctx.ownerUserId,
          createdAt: dateAt(`2026-06-02T1${index}:00:00+07:00`),
          updatedAt: dateAt(`2026-06-02T1${index}:00:00+07:00`),
        }))
      );

      await tx.insert(promotions).values(
        teaStationPromotions.map((item, index) => ({
          id: item.id,
          organizationId: ctx.organizationId,
          code: item.code,
          name: item.name,
          description: item.description,
          discountType: item.discountType,
          discountValue: item.discountValue,
          minOrderSubtotal: item.minOrderSubtotal,
          maxDiscountAmount: item.maxDiscountAmount,
          startsAt: dateAt(item.startsAt),
          endsAt: dateAt(item.endsAt),
          usageLimit: item.usageLimit,
          usedCount: 0,
          isActive: true,
          createdBy: ctx.ownerUserId,
          deletedAt: null,
          createdAt: dateAt(`2026-06-02T1${index}:30:00+07:00`),
          updatedAt: dateAt(`2026-06-02T1${index}:30:00+07:00`),
        }))
      );

      const productRows: ProductContext[] = teaStationProducts.map((item, index) => {
        const categoryRecord = teaStationCategories.find(
          (category) => category.key === item.categoryKey
        )!;
        const { shortDescription, description, internalNote } = buildProductDescription(
          item.name,
          categoryRecord.name,
          item.description
        );

        return {
          id: item.id,
          name: item.name,
          sku: buildSku(item.categoryKey, index),
          unit: "hop",
          salePrice: item.salePrice,
          listPrice: item.salePrice,
          currentSellingPrice: item.salePrice,
          costPrice: item.costPrice,
          imageUrl: buildImageUrl(item.imageName),
          categoryKey: item.categoryKey,
        };
      });

      await tx.insert(products).values(
        teaStationProducts.map((item, index) => {
          const categoryRecord = teaStationCategories.find(
            (category) => category.key === item.categoryKey
          )!;
          const productRecord = productRows[index];
          const { shortDescription, description, internalNote } = buildProductDescription(
            item.name,
            categoryRecord.name,
            item.description
          );

          return {
            id: item.id,
            organizationId: ctx.organizationId,
            categoryId: categoryRecord.id,
            name: item.name,
            sku: productRecord.sku,
            barcode: null,
            shortDescription,
            description,
            internalNote,
            brand: teaStationOrgName,
            supplierRef: item.supplierId,
            salePrice: item.salePrice,
            listPrice: item.salePrice,
            currentSellingPrice: item.salePrice,
            compareAtPrice: null,
            promoPrice: null,
            promoStartAt: null,
            promoEndAt: null,
            costPrice: item.costPrice,
            currentStock: 0,
            unit: "hop",
            imageUrl: buildImageUrl(item.imageName),
            minOrderQty: 1,
            maxOrderQty: null,
            orderQtyStep: 1,
            packSize: 1,
            caseSize: null,
            reorderPoint: item.reorderPoint,
            lowStockThreshold: item.lowStockThreshold,
            safetyStock: item.safetyStock,
            taxCode: "VAT10",
            isPublic: true,
            isFeatured: item.isFeatured,
            isActive: true,
            createdBy: ctx.ownerUserId,
            deletedAt: null,
            createdAt: addHours(dateAt("2026-06-03T08:00:00+07:00"), index),
            updatedAt: addHours(dateAt("2026-06-03T08:00:00+07:00"), index),
          };
        })
      );

      const supplierBuckets = new Map<
        string,
        Array<(typeof teaStationProducts)[number]>
      >();
      for (const product of teaStationProducts) {
        const bucket = supplierBuckets.get(product.supplierId) ?? [];
        bucket.push(product);
        supplierBuckets.set(product.supplierId, bucket);
      }

      let poIndex = 1;
      for (const supplierItem of teaStationSuppliers) {
        const supplierProducts = supplierBuckets.get(supplierItem.id) ?? [];
        if (!supplierProducts.length) {
          continue;
        }

        const purchaseOrderId = `tea-station-po-${poIndex}`;
        const receivedAt = dateAt(
          `2026-06-${String(Math.min(3 + poIndex, 9)).padStart(2, "0")}T09:30:00+07:00`
        );
        const purchaseItems = supplierProducts.map((productItem) => ({
          id: randomUUID(),
          purchaseOrderId,
          productId: productItem.id,
          productName: productItem.name,
          productSku: productRows.find((row) => row.id === productItem.id)?.sku ?? null,
          productUnit: "hop",
          quantity: productItem.initialStock,
          receivedQuantity: productItem.initialStock,
          unitCost: productItem.costPrice,
          subtotal: productItem.initialStock * productItem.costPrice,
          createdAt: receivedAt,
        }));
        const totalCost = purchaseItems.reduce((sum, item) => sum + item.subtotal, 0);

        await tx.insert(purchaseOrders).values({
          id: purchaseOrderId,
          organizationId: ctx.organizationId,
          supplierId: supplierItem.id,
          purchaseNumber: `PO-TS-${String(poIndex).padStart(4, "0")}`,
          status: "received",
          notes: `Nhập kho seed local cho ${supplierItem.name}`,
          totalCost,
          orderedAt: addHours(receivedAt, -2),
          receivedAt,
          cancelledAt: null,
          createdBy: ctx.ownerUserId,
          createdAt: addHours(receivedAt, -4),
          updatedAt: receivedAt,
        });

        await tx.insert(purchaseOrderItems).values(purchaseItems);

        for (const productItem of supplierProducts) {
          await createStockTransactionTx(tx, {
            organizationId: ctx.organizationId,
            userId: ctx.ownerUserId,
            productId: productItem.id,
            supplierId: supplierItem.id,
            type: "in",
            quantity: productItem.initialStock,
            referenceType: "purchase_order",
            referenceId: purchaseOrderId,
            notes: `Nhập kho ${productItem.name} từ ${supplierItem.name}`,
            createdAt: receivedAt,
          });
        }

        await tx.insert(expenses).values({
          id: randomUUID(),
          organizationId: ctx.organizationId,
          name: `Nhập hàng ${supplierItem.name}`,
          categoryId: "stock_in",
          referenceId: purchaseOrderId,
          amount: totalCost,
          dueDate: addHours(receivedAt, -1),
          completedDate: receivedAt,
          notes: `Chi phí nhập hàng cho ${supplierProducts.length} sản phẩm`,
          createdBy: ctx.ownerUserId,
          createdAt: receivedAt,
          updatedAt: receivedAt,
        });

        metricDates.add(receivedAt.toISOString().slice(0, 10));
        poIndex += 1;
      }

      const customerRows = teaStationCustomerNames.map((customerName, index) => {
        const source = buildCustomer(customerName, index);
        const assignee =
          insertedTeamMembers[index % insertedTeamMembers.length] ?? insertedTeamMembers[0];
        const createdAt = addHours(addDays(dateAt("2026-06-04T08:00:00+07:00"), index % 6), index);

        return {
          ...source,
          organizationId: ctx.organizationId,
          createdBy: assignee.userId,
          assignedTo: assignee.memberId,
          deletedAt: null,
          lastPurchasedAt: null,
          createdAt,
          updatedAt: createdAt,
        };
      });

      await tx.insert(customers).values(customerRows);

      const orderBaseDate = dateAt("2026-06-05T09:00:00+07:00");
      const statusCycle = ["completed", "completed", "processing", "pending", "completed", "cancelled"] as const;
      const paymentCycle = ["paid", "paid", "paid", "pending", "paid", "refunded"] as const;
      const shippingCycle = ["completed", "completed", "processing", "pending", "completed", "returned"] as const;
      const productCount = teaStationProducts.length;
      const teamCount = insertedTeamMembers.length;

      for (let index = 0; index < 54; index += 1) {
        const createdAt = addHours(addDays(orderBaseDate, Math.floor(index / 4)), (index % 4) * 2);
        const assignee = insertedTeamMembers[index % teamCount] ?? insertedTeamMembers[0];
        const customerRecord = customerRows[index % customerRows.length];
        const productA = teaStationProducts[index % productCount];
        const productB = teaStationProducts[(index * 3 + 5) % productCount];
        const productARow = productRows.find((item) => item.id === productA.id)!;
        const productBRow = productRows.find((item) => item.id === productB.id)!;
        const quantityA = (index % 3) + 1;
        const quantityB = index % 4 === 0 ? 2 : 1;
        const source = index % 3 === 0 ? "public_storefront" : "internal_pos";
        const isPublicOrder = source === "public_storefront";
        const status = statusCycle[index % statusCycle.length];
        const paymentStatus = paymentCycle[index % paymentCycle.length];
        const shippingStatus = shippingCycle[index % shippingCycle.length];
        const promotion =
          index % 5 === 0
            ? teaStationPromotions[index % teaStationPromotions.length]
            : null;
        const shippingFee = isPublicOrder ? 25_000 + (index % 3) * 10_000 : 0;
        const itemSubtotalA = quantityA * productARow.salePrice;
        const itemSubtotalB = quantityB * productBRow.salePrice;
        const subtotal = itemSubtotalA + itemSubtotalB;
        const discountAmount = promotion
          ? promotion.discountType === "percentage"
            ? Math.min(
                Math.round((subtotal * promotion.discountValue) / 100),
                promotion.maxDiscountAmount ?? Number.MAX_SAFE_INTEGER
              )
            : promotion.discountValue
          : 0;
        const total = subtotal - discountAmount + shippingFee;
        const orderId = `tea-station-order-${String(index + 1).padStart(3, "0")}`;
        const orderNumber = `TS-${String(1000 + index + 1)}`;
        const updatedAt = addHours(createdAt, 1);
        const items = [
          {
            id: randomUUID(),
            orderId,
            productId: productARow.id,
            productName: productARow.name,
            productSku: productARow.sku,
            productUnit: productARow.unit,
            productImageUrl: productARow.imageUrl,
            quantity: quantityA,
            unitPrice: productARow.salePrice,
            listPrice: productARow.listPrice,
            sellingPrice: productARow.currentSellingPrice,
            discountAmount: 0,
            taxAmount: 0,
            priceSource: "sale_price",
            subtotal: itemSubtotalA,
            createdAt,
          },
          {
            id: randomUUID(),
            orderId,
            productId: productBRow.id,
            productName: productBRow.name,
            productSku: productBRow.sku,
            productUnit: productBRow.unit,
            productImageUrl: productBRow.imageUrl,
            quantity: quantityB,
            unitPrice: productBRow.salePrice,
            listPrice: productBRow.listPrice,
            sellingPrice: productBRow.currentSellingPrice,
            discountAmount: 0,
            taxAmount: 0,
            priceSource: "sale_price",
            subtotal: itemSubtotalB,
            createdAt,
          },
        ];

        await tx.insert(orders).values({
          id: orderId,
          organizationId: ctx.organizationId,
          customerId: customerRecord.id,
          orderNumber,
          status,
          paymentStatus,
          shippingStatus,
          paymentMethod:
            paymentStatus === "paid"
              ? isPublicOrder
                ? "sepay"
                : index % 2 === 0
                  ? "cash"
                  : "bank_transfer"
              : "pending",
          source,
          salesChannel: isPublicOrder ? "online" : "store",
          subtotal,
          discountAmount,
          promotionCode: promotion?.code ?? null,
          promotionName: promotion?.name ?? null,
          itemDiscountTotal: 0,
          taxTotal: 0,
          shippingFee,
          total,
          notes:
            index % 7 === 0
              ? "Khách đặt qua landing page Tea Station."
              : "Đơn seed local để test POS + dashboard.",
          packingNotes: isPublicOrder ? "Đóng gói cẩn thận, tránh móp hộp." : null,
          shippingNotes: isPublicOrder ? "Giao trong ngày nếu có thể." : null,
          cancelReason: status === "cancelled" ? "Khách đổi lịch nhận hàng." : null,
          refundReason: paymentStatus === "refunded" ? "Khách hủy sau khi đặt cọc." : null,
          isPublicOrder,
          deliveryInfo: isPublicOrder
            ? {
                customerName: customerRecord.name,
                phone: customerRecord.phone,
                address: customerRecord.address,
              }
            : null,
          createdBy: assignee.userId,
          assignedTo: assignee.memberId,
          createdAt,
          updatedAt,
        });

        await tx.insert(orderItems).values(items);

        if (paymentStatus === "paid") {
          await tx.insert(incomes).values({
            id: randomUUID(),
            organizationId: ctx.organizationId,
            name: orderNumber,
            categoryId: "orders",
            referenceId: orderId,
            amount: total,
            expectedDate: createdAt,
            receivedDate: updatedAt,
            notes: isPublicOrder ? "Thu tiền đơn public storefront" : "Thu tiền đơn bán hàng",
            createdBy: assignee.userId,
            createdAt: updatedAt,
            updatedAt,
          });
        }

        if (shippingStatus === "completed") {
          for (const item of items) {
            await createStockTransactionTx(tx, {
              organizationId: ctx.organizationId,
              userId: assignee.userId,
              productId: item.productId,
              type: "out",
              quantity: item.quantity,
              referenceType: "order",
              referenceId: orderId,
              notes: `Xuất kho cho ${orderNumber}`,
              createdAt: updatedAt,
            });
          }
        }

        if (isPublicOrder) {
          const paymentTransactionId = `tea-station-pay-${String(index + 1).padStart(3, "0")}`;
          await tx.insert(paymentTransactions).values({
            id: paymentTransactionId,
            organizationId: ctx.organizationId,
            orderId,
            provider: "sepay",
            providerTransactionId: `SEPAY-${orderNumber}`,
            paymentToken: null,
            amount: total,
            currency: "VND",
            status:
              paymentStatus === "paid"
                ? "paid"
                : paymentStatus === "refunded"
                  ? "failed"
                  : "pending",
            requestPayload: {
              orderNumber,
              source,
            },
            callbackPayload:
              paymentStatus === "paid"
                ? {
                    orderNumber,
                    result: "paid",
                  }
                : paymentStatus === "refunded"
                  ? {
                      orderNumber,
                      result: "failed",
                    }
                  : null,
            initiatedAt: createdAt,
            completedAt: paymentStatus === "paid" ? updatedAt : null,
            failedAt: paymentStatus === "refunded" ? updatedAt : null,
            createdAt,
            updatedAt,
          });

          await tx.insert(paymentEvents).values({
            id: randomUUID(),
            organizationId: ctx.organizationId,
            orderId,
            paymentTransactionId,
            eventType: paymentStatus === "paid" ? "payment.paid" : "payment.failed",
            payload: {
              orderNumber,
              source,
            },
            status: paymentStatus === "paid" ? "processed" : "failed",
            attempts: paymentStatus === "paid" ? 1 : 3,
            lastError:
              paymentStatus === "paid" ? null : "Payment not completed by customer",
            processedAt: paymentStatus === "paid" ? updatedAt : null,
            createdAt: updatedAt,
            updatedAt,
          });
        }

        metricDates.add(createdAt.toISOString().slice(0, 10));
      }

      for (const [index, template] of teaStationExpenseTemplates.entries()) {
        const expenseDate = addDays(dateAt("2026-06-06T10:00:00+07:00"), index);
        const actor = insertedTeamMembers[index % insertedTeamMembers.length] ?? insertedTeamMembers[0];

        await tx.insert(expenses).values({
          id: randomUUID(),
          organizationId: ctx.organizationId,
          name: template.name,
          categoryId: template.categoryId,
          referenceId: null,
          amount: template.amount,
          dueDate: expenseDate,
          completedDate: expenseDate,
          notes: "Khoản chi seed local cho Tea Station",
          createdBy: actor.userId,
          createdAt: expenseDate,
          updatedAt: expenseDate,
        });

        metricDates.add(expenseDate.toISOString().slice(0, 10));
      }
    });

    for (const metricDate of [...metricDates].sort()) {
      await refreshOrderDailyMetricsTx(db, {
        organizationId: ctx.organizationId,
        date: metricDate,
      });
    }

    console.log("Seed Tea Station data completed");
    console.log(`Org slug: ${teaStationOrgSlug}`);
    console.log(`Storefront origins: ${teaStationStorefrontOrigins.join(", ")}`);
    console.log(`Team password: ${teaStationTeamPassword}`);
    console.log(`Customers seeded: ${teaStationCustomerNames.length}`);
    console.log(`Products seeded: ${teaStationProducts.length}`);
    console.log(`Promotions seeded: ${teaStationPromotions.length}`);
    console.log("Suggested next step: open app.trevo.local + tea station storefront and validate dashboard/public order flow.");
  } finally {
    await closeDb();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("Seed Tea Station data failed");
    console.error(error);
    process.exit(1);
  });
}
