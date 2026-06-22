import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// Money is stored as bigint of whole VND (no fractional unit). Mode "number"
// keeps the runtime value as a JS number; safe because realistic VND totals
// (~10^11 for a tỷ-scale order) stay well under Number.MAX_SAFE_INTEGER (~9*10^15).
const money = (name: string) => bigint(name, { mode: "number" });

// Better Auth tables
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id),
  activeOrganizationId: text("active_organization_id"),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
});

// Better Auth organization plugin tables
export const organization = pgTable("organization", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").unique(),
  logo: text("logo"),
  createdAt: timestamp("created_at").notNull(),
  metadata: jsonb("metadata"),
});

export const member = pgTable(
  "member",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    role: text("role").notNull(),
    createdAt: timestamp("created_at").notNull(),
  },
  (table) => [
    index("member_organization_id_idx").on(table.organizationId),
    index("member_user_id_idx").on(table.userId),
  ]
);

export const invitation = pgTable("invitation", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id")
    .notNull()
    .references(() => organization.id),
  email: text("email").notNull(),
  role: text("role").notNull(),
  departmentId: text("department_id").references(() => departments.id),
  jobRoleId: text("job_role_id").references(() => jobRoles.id),
  status: text("status").notNull(),
  teamId: text("team_id"),
  expiresAt: timestamp("expires_at").notNull(),
  inviterId: text("inviter_id")
    .notNull()
    .references(() => user.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const departments = pgTable(
  "departments",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    code: text("code"),
    name: text("name").notNull(),
    description: text("description"),
    parentDepartmentId: text("parent_department_id"),
    managerMemberId: text("manager_member_id").references(() => member.id),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("departments_organization_id_idx").on(table.organizationId),
    index("departments_parent_department_id_idx").on(table.parentDepartmentId),
    uniqueIndex("departments_org_name_uidx").on(table.organizationId, table.name),
  ]
);

export const jobRoles = pgTable(
  "job_roles",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    permissions: jsonb("permissions"),
    isSystem: boolean("is_system").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("job_roles_organization_id_idx").on(table.organizationId),
    uniqueIndex("job_roles_org_name_uidx").on(table.organizationId, table.name),
  ]
);

export const memberProfiles = pgTable(
  "member_profiles",
  {
    memberId: text("member_id")
      .primaryKey()
      .references(() => member.id, { onDelete: "cascade" }),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    avatarUrl: text("avatar_url"),
    memberCode: text("member_code"),
    employeeCode: text("employee_code"),
    jobTitle: text("job_title"),
    phone: text("phone"),
    address: text("address"),
    status: text("status").notNull().default("active"),
    departmentId: text("department_id").references(() => departments.id),
    jobRoleId: text("job_role_id").references(() => jobRoles.id),
    joinedAt: timestamp("joined_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("member_profiles_organization_id_idx").on(table.organizationId),
    index("member_profiles_department_id_idx").on(table.departmentId),
    index("member_profiles_job_role_id_idx").on(table.jobRoleId),
    uniqueIndex("member_profiles_org_member_code_uidx").on(
      table.organizationId,
      table.memberCode
    ),
    uniqueIndex("member_profiles_org_employee_code_uidx").on(
      table.organizationId,
      table.employeeCode
    ),
  ]
);

// Core thesis domain tables
export const categories = pgTable(
  "categories",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    parentCategoryId: text("parent_category_id"),
    createdBy: text("created_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("categories_organization_id_idx").on(table.organizationId),
    uniqueIndex("categories_org_name_uidx").on(table.organizationId, table.name),
  ]
);

export const suppliers = pgTable(
  "suppliers",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    code: text("code"),
    name: text("name").notNull(),
    contactPerson: text("contact_person"),
    phone: text("phone"),
    email: text("email"),
    address: text("address"),
    notes: text("notes"),
    createdBy: text("created_by").references(() => user.id),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("suppliers_organization_id_idx").on(table.organizationId),
    index("suppliers_code_idx").on(table.code),
    index("suppliers_name_idx").on(table.name),
    index("suppliers_phone_idx").on(table.phone),
    index("suppliers_email_idx").on(table.email),
    uniqueIndex("suppliers_org_code_uidx").on(table.organizationId, table.code),
  ]
);

export const promotions = pgTable(
  "promotions",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    discountType: text("discount_type").notNull().default("percentage"),
    discountValue: money("discount_value").notNull().default(0),
    minOrderSubtotal: money("min_order_subtotal").notNull().default(0),
    maxDiscountAmount: money("max_discount_amount"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    usageLimit: integer("usage_limit"),
    usedCount: integer("used_count").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdBy: text("created_by").references(() => user.id),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("promotions_organization_id_idx").on(table.organizationId),
    index("promotions_code_idx").on(table.code),
    index("promotions_name_idx").on(table.name),
    index("promotions_active_idx").on(table.isActive),
    uniqueIndex("promotions_org_code_uidx").on(table.organizationId, table.code),
  ]
);

export const products = pgTable(
  "products",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    categoryId: text("category_id").references(() => categories.id),
    name: text("name").notNull(),
    sku: text("sku"),
    barcode: text("barcode"),
    shortDescription: text("short_description"),
    description: text("description"),
    internalNote: text("internal_note"),
    brand: text("brand"),
    supplierRef: text("supplier_id").references(() => suppliers.id),
    salePrice: money("sale_price").notNull().default(0),
    listPrice: money("list_price").notNull().default(0),
    currentSellingPrice: money("current_selling_price")
      .notNull()
      .default(0),
    compareAtPrice: money("compare_at_price"),
    promoPrice: money("promo_price"),
    promoStartAt: timestamp("promo_start_at", { withTimezone: true }),
    promoEndAt: timestamp("promo_end_at", { withTimezone: true }),
    costPrice: money("cost_price").notNull().default(0),
    currentStock: integer("current_stock").notNull().default(0),
    unit: text("unit"),
    imageUrl: text("image_url"),
    minOrderQty: integer("min_order_qty").notNull().default(1),
    maxOrderQty: integer("max_order_qty"),
    orderQtyStep: integer("order_qty_step").notNull().default(1),
    packSize: integer("pack_size"),
    caseSize: integer("case_size"),
    reorderPoint: integer("reorder_point"),
    lowStockThreshold: integer("low_stock_threshold"),
    safetyStock: integer("safety_stock"),
    taxCode: text("tax_code"),
    isPublic: boolean("is_public").notNull().default(true),
    isFeatured: boolean("is_featured").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdBy: text("created_by").references(() => user.id),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("products_organization_id_idx").on(table.organizationId),
    index("products_category_id_idx").on(table.categoryId),
    index("products_supplier_id_idx").on(table.supplierRef),
    index("products_sku_idx").on(table.sku),
    index("products_barcode_idx").on(table.barcode),
    uniqueIndex("products_org_sku_uidx").on(table.organizationId, table.sku),
  ]
);

export const stockTransactions = pgTable(
  "stock_transactions",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    supplierId: text("supplier_id").references(() => suppliers.id),
    type: text("type").notNull(),
    quantity: integer("quantity").notNull(),
    referenceType: text("reference_type").notNull().default("manual"),
    referenceId: text("reference_id"),
    notes: text("notes"),
    createdBy: text("created_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("stock_tx_organization_id_idx").on(table.organizationId),
    index("stock_tx_product_id_idx").on(table.productId),
    index("stock_tx_supplier_id_idx").on(table.supplierId),
    index("stock_tx_reference_idx").on(table.referenceType, table.referenceId),
  ]
);

export const purchaseOrders = pgTable(
  "purchase_orders",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    supplierId: text("supplier_id")
      .notNull()
      .references(() => suppliers.id),
    purchaseNumber: text("purchase_number").notNull(),
    status: text("status").notNull().default("draft"),
    notes: text("notes"),
    totalCost: money("total_cost").notNull().default(0),
    orderedAt: timestamp("ordered_at", { withTimezone: true }),
    receivedAt: timestamp("received_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdBy: text("created_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("purchase_orders_organization_id_idx").on(table.organizationId),
    index("purchase_orders_supplier_id_idx").on(table.supplierId),
    index("purchase_orders_status_idx").on(table.status),
    uniqueIndex("purchase_orders_org_number_uidx").on(
      table.organizationId,
      table.purchaseNumber
    ),
  ]
);

export const purchaseOrderItems = pgTable(
  "purchase_order_items",
  {
    id: text("id").primaryKey(),
    purchaseOrderId: text("purchase_order_id")
      .notNull()
      .references(() => purchaseOrders.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id),
    productName: text("product_name").notNull(),
    productSku: text("product_sku"),
    productUnit: text("product_unit"),
    quantity: integer("quantity").notNull(),
    receivedQuantity: integer("received_quantity").notNull().default(0),
    unitCost: money("unit_cost").notNull().default(0),
    subtotal: money("subtotal").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("purchase_order_items_purchase_order_id_idx").on(table.purchaseOrderId),
    index("purchase_order_items_product_id_idx").on(table.productId),
  ]
);

export const customers = pgTable(
  "customers",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    customerCode: text("customer_code"),
    name: text("name").notNull(),
    customerType: text("customer_type").notNull().default("retail"),
    status: text("status").notNull().default("active"),
    phone: text("phone"),
    email: text("email"),
    address: text("address"),
    notes: text("notes"),
    companyName: text("company_name"),
    taxCode: text("tax_code"),
    contactPerson: text("contact_person"),
    avatarUrl: text("avatar_url"),
    sourceChannel: text("source_channel"),
    preferredPaymentMethod: text("preferred_payment_method"),
    paymentTermsDays: integer("payment_terms_days"),
    creditLimit: money("credit_limit").notNull().default(0),
    currentDebt: money("current_debt").notNull().default(0),
    loyaltyTier: text("loyalty_tier"),
    loyaltyPoints: integer("loyalty_points").notNull().default(0),
    lastPurchasedAt: timestamp("last_purchased_at", { withTimezone: true }),
    createdBy: text("created_by").references(() => user.id),
    assignedTo: text("assigned_to").references(() => member.id),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("customers_organization_id_idx").on(table.organizationId),
    index("customers_customer_code_idx").on(table.customerCode),
    index("customers_phone_idx").on(table.phone),
    index("customers_email_idx").on(table.email),
    index("customers_assigned_to_idx").on(table.assignedTo),
  ]
);

export const loyaltyLedger = pgTable(
  "loyalty_ledger",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    customerId: text("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    entryType: text("entry_type").notNull(),
    referenceType: text("reference_type"),
    referenceId: text("reference_id"),
    points: integer("points").notNull(),
    balanceAfter: integer("balance_after").notNull().default(0),
    note: text("note"),
    createdBy: text("created_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("loyalty_ledger_organization_id_idx").on(table.organizationId),
    index("loyalty_ledger_customer_id_idx").on(table.customerId),
    index("loyalty_ledger_entry_type_idx").on(table.entryType),
    index("loyalty_ledger_reference_idx").on(table.referenceType, table.referenceId),
  ]
);

export const orders = pgTable(
  "orders",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    customerId: text("customer_id").references(() => customers.id),
    orderNumber: text("order_number").notNull(),
    status: text("status").notNull().default("draft"),
    paymentStatus: text("payment_status").notNull().default("pending"),
    shippingStatus: text("shipping_status").notNull().default("pending"),
    paymentMethod: text("payment_method"),
    source: text("source").notNull().default("internal_pos"),
    salesChannel: text("sales_channel"),
    subtotal: money("subtotal").notNull().default(0),
    discountAmount: money("discount_amount").notNull().default(0),
    promotionCode: text("promotion_code"),
    promotionName: text("promotion_name"),
    itemDiscountTotal: money("item_discount_total")
      .notNull()
      .default(0),
    taxTotal: money("tax_total").notNull().default(0),
    shippingFee: money("shipping_fee").notNull().default(0),
    total: money("total").notNull().default(0),
    notes: text("notes"),
    packingNotes: text("packing_notes"),
    shippingNotes: text("shipping_notes"),
    cancelReason: text("cancel_reason"),
    refundReason: text("refund_reason"),
    isPublicOrder: boolean("is_public_order").notNull().default(false),
    deliveryInfo: jsonb("delivery_info"),
    createdBy: text("created_by").references(() => user.id),
    assignedTo: text("assigned_to").references(() => member.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("orders_organization_id_idx").on(table.organizationId),
    index("orders_customer_id_idx").on(table.customerId),
    index("orders_status_idx").on(table.status),
    index("orders_payment_status_idx").on(table.paymentStatus),
    index("orders_shipping_status_idx").on(table.shippingStatus),
    uniqueIndex("orders_org_order_number_uidx").on(
      table.organizationId,
      table.orderNumber
    ),
  ]
);

export const orderItems = pgTable(
  "order_items",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id),
    productName: text("product_name").notNull(),
    productSku: text("product_sku"),
    productUnit: text("product_unit"),
    productImageUrl: text("product_image_url"),
    quantity: integer("quantity").notNull(),
    unitPrice: money("unit_price").notNull(),
    listPrice: money("list_price").notNull().default(0),
    sellingPrice: money("selling_price").notNull().default(0),
    discountAmount: money("discount_amount").notNull().default(0),
    taxAmount: money("tax_amount").notNull().default(0),
    priceSource: text("price_source").notNull().default("sale_price"),
    subtotal: money("subtotal").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("order_items_order_id_idx").on(table.orderId),
    index("order_items_product_id_idx").on(table.productId),
  ]
);

export const paymentTransactions = pgTable(
  "payment_transactions",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    providerTransactionId: text("provider_transaction_id").notNull(),
    paymentToken: text("payment_token"),
    amount: money("amount").notNull(),
    currency: text("currency").notNull().default("VND"),
    status: text("status").notNull().default("pending"),
    requestPayload: jsonb("request_payload"),
    callbackPayload: jsonb("callback_payload"),
    initiatedAt: timestamp("initiated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    failedAt: timestamp("failed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("payment_tx_organization_id_idx").on(table.organizationId),
    index("payment_tx_order_id_idx").on(table.orderId),
    index("payment_tx_status_idx").on(table.status),
    uniqueIndex("payment_tx_provider_tx_uidx").on(
      table.provider,
      table.providerTransactionId
    ),
  ]
);

export const incomes = pgTable(
  "incomes",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    categoryId: text("category_id").notNull().default("orders"),
    referenceId: text("reference_id"),
    amount: money("amount").notNull(),
    expectedDate: timestamp("expected_date", { withTimezone: true }).notNull(),
    receivedDate: timestamp("received_date", { withTimezone: true }),
    notes: text("notes"),
    createdBy: text("created_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("incomes_organization_id_idx").on(table.organizationId),
    index("incomes_reference_id_idx").on(table.referenceId),
    index("incomes_expected_date_idx").on(table.expectedDate),
    index("incomes_received_date_idx").on(table.receivedDate),
  ]
);

export const receivables = pgTable(
  "receivables",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    customerId: text("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    orderId: text("order_id").references(() => orders.id, { onDelete: "set null" }),
    documentCode: text("document_code").notNull(),
    documentDate: timestamp("document_date", { withTimezone: true }).notNull(),
    dueDate: timestamp("due_date", { withTimezone: true }).notNull(),
    currency: text("currency").notNull().default("VND"),
    totalAmount: money("total_amount").notNull().default(0),
    paidAmount: money("paid_amount").notNull().default(0),
    outstandingAmount: money("outstanding_amount").notNull().default(0),
    status: text("status").notNull().default("unpaid"),
    notes: text("notes"),
    createdBy: text("created_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("receivables_organization_id_idx").on(table.organizationId),
    index("receivables_customer_id_idx").on(table.customerId),
    index("receivables_order_id_idx").on(table.orderId),
    index("receivables_status_idx").on(table.status),
    index("receivables_due_date_idx").on(table.dueDate),
    uniqueIndex("receivables_org_order_uidx").on(table.organizationId, table.orderId),
  ]
);

export const expenses = pgTable(
  "expenses",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    categoryId: text("category_id").notNull().default("stock_in"),
    referenceId: text("reference_id"),
    amount: money("amount").notNull(),
    dueDate: timestamp("due_date", { withTimezone: true }).notNull(),
    completedDate: timestamp("completed_date", { withTimezone: true }),
    notes: text("notes"),
    createdBy: text("created_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("expenses_organization_id_idx").on(table.organizationId),
    index("expenses_reference_id_idx").on(table.referenceId),
    index("expenses_due_date_idx").on(table.dueDate),
    index("expenses_completed_date_idx").on(table.completedDate),
  ]
);

export const payables = pgTable(
  "payables",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    supplierId: text("supplier_id")
      .notNull()
      .references(() => suppliers.id, { onDelete: "cascade" }),
    purchaseOrderId: text("purchase_order_id").references(() => purchaseOrders.id, {
      onDelete: "set null",
    }),
    documentCode: text("document_code").notNull(),
    documentDate: timestamp("document_date", { withTimezone: true }).notNull(),
    dueDate: timestamp("due_date", { withTimezone: true }).notNull(),
    currency: text("currency").notNull().default("VND"),
    totalAmount: money("total_amount").notNull().default(0),
    paidAmount: money("paid_amount").notNull().default(0),
    outstandingAmount: money("outstanding_amount").notNull().default(0),
    status: text("status").notNull().default("unpaid"),
    notes: text("notes"),
    createdBy: text("created_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("payables_organization_id_idx").on(table.organizationId),
    index("payables_supplier_id_idx").on(table.supplierId),
    index("payables_purchase_order_id_idx").on(table.purchaseOrderId),
    index("payables_status_idx").on(table.status),
    index("payables_due_date_idx").on(table.dueDate),
    uniqueIndex("payables_org_purchase_order_uidx").on(
      table.organizationId,
      table.purchaseOrderId
    ),
  ]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    actorUserId: text("actor_user_id").references(() => user.id),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    beforeData: jsonb("before_data"),
    afterData: jsonb("after_data"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("audit_logs_organization_id_idx").on(table.organizationId),
    index("audit_logs_entity_idx").on(table.entityType, table.entityId),
    index("audit_logs_action_idx").on(table.action),
    index("audit_logs_created_at_idx").on(table.createdAt),
  ]
);

export const apiKeys = pgTable(
  "api_keys",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    keyHash: text("key_hash").notNull(),
    keyPrefix: text("key_prefix").notNull(),
    createdBy: text("created_by").references(() => user.id),
    allowedIps: text("allowed_ips"),
    allowedOrigins: text("allowed_origins"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("api_keys_key_hash_uidx").on(table.keyHash),
    index("api_keys_organization_id_idx").on(table.organizationId),
    index("api_keys_key_prefix_idx").on(table.keyPrefix),
  ]
);

export const aiConversations = pgTable(
  "ai_conversations",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("ai_conversations_organization_id_idx").on(table.organizationId),
    index("ai_conversations_user_id_idx").on(table.userId),
    index("ai_conversations_last_message_at_idx").on(table.lastMessageAt),
  ]
);

export const aiMessages = pgTable(
  "ai_messages",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => aiConversations.id, { onDelete: "cascade" }),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    content: text("content").notNull(),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("ai_messages_conversation_id_idx").on(table.conversationId),
    index("ai_messages_organization_id_idx").on(table.organizationId),
    index("ai_messages_created_at_idx").on(table.createdAt),
  ]
);

export const aiToolCalls = pgTable(
  "ai_tool_calls",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => aiConversations.id, { onDelete: "cascade" }),
    messageId: text("message_id")
      .notNull()
      .references(() => aiMessages.id, { onDelete: "cascade" }),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    toolName: text("tool_name").notNull(),
    input: jsonb("input"),
    output: jsonb("output"),
    status: text("status").notNull(),
    error: text("error"),
    durationMs: integer("duration_ms"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("ai_tool_calls_conversation_id_idx").on(table.conversationId),
    index("ai_tool_calls_message_id_idx").on(table.messageId),
    index("ai_tool_calls_organization_id_idx").on(table.organizationId),
    index("ai_tool_calls_tool_name_idx").on(table.toolName),
  ]
);

export const aiFeedback = pgTable(
  "ai_feedback",
  {
    id: text("id").primaryKey(),
    messageId: text("message_id")
      .notNull()
      .references(() => aiMessages.id, { onDelete: "cascade" }),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    rating: text("rating").notNull(),
    comment: text("comment"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("ai_feedback_message_user_uidx").on(
      table.messageId,
      table.userId
    ),
    index("ai_feedback_organization_id_idx").on(table.organizationId),
  ]
);

// Soft stock reservation cho public/gateway orders đang chờ thanh toán.
// Order create → INSERT reservation (không trừ stock thật).
// Payment paid → mark consumed_at + actual stock-out.
// Timeout/cancel → mark released_at (không cần stock-in ngược).
// Available stock = currentStock - SUM(active reservations) trong các view/POS.
export const stockReservations = pgTable(
  "stock_reservations",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    releasedAt: timestamp("released_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("stock_reservations_organization_id_idx").on(table.organizationId),
    index("stock_reservations_product_id_idx").on(table.productId),
    index("stock_reservations_order_id_idx").on(table.orderId),
    index("stock_reservations_active_idx").on(
      table.productId,
      table.consumedAt,
      table.releasedAt,
      table.expiresAt
    ),
  ]
);

// Outbox pattern cho payment callback: payment confirm chỉ update payment +
// orders + INSERT 1 row event ở đây. Worker async đọc event → execute side
// effects (income, loyalty) với retry độc lập. Đảm bảo payment status không
// bao giờ lệch với reality (trừ tiền khách rồi nhưng order pending).
export const paymentEvents = pgTable(
  "payment_events",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    paymentTransactionId: text("payment_transaction_id").references(
      () => paymentTransactions.id,
      { onDelete: "set null" }
    ),
    eventType: text("event_type").notNull(), // 'payment.paid' | 'payment.failed'
    payload: jsonb("payload"),
    status: text("status").notNull().default("pending"), // pending | processed | failed
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("payment_events_organization_id_idx").on(table.organizationId),
    index("payment_events_order_id_idx").on(table.orderId),
    index("payment_events_status_idx").on(table.status),
    index("payment_events_created_at_idx").on(table.createdAt),
  ]
);

// Denormalized daily rollup of orders/cashflow/customer metrics per org.
// The dashboard reads from this table instead of running ~26 aggregate queries
// against orders/order_items/customers/incomes/expenses on every page load.
// Rows are refreshed eagerly on order mutations via refreshOrderDailyMetrics()
// (see lib/order-daily-metrics.ts). When the user has "own" scope, the
// dashboard falls back to raw queries because this table is org-wide.
export const orderDailyMetrics = pgTable(
  "order_daily_metrics",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    metricDate: date("metric_date").notNull(),
    orderCount: integer("order_count").notNull().default(0),
    unitsSold: integer("units_sold").notNull().default(0),
    revenue: money("revenue").notNull().default(0),
    paidRevenue: money("paid_revenue").notNull().default(0),
    refundAmount: money("refund_amount").notNull().default(0),
    costAmount: money("cost_amount").notNull().default(0),
    pendingPaymentCount: integer("pending_payment_count").notNull().default(0),
    processingOrderCount: integer("processing_order_count").notNull().default(0),
    newCustomers: integer("new_customers").notNull().default(0),
    buyers: integer("buyers").notNull().default(0),
    cashIn: money("cash_in").notNull().default(0),
    cashOut: money("cash_out").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.organizationId, table.metricDate] }),
    index("order_daily_metrics_date_idx").on(table.metricDate),
  ]
);
