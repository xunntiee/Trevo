import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "../db";
import { products, stockReservations } from "../db/schema";

type DbClient = Pick<typeof db, "select" | "insert" | "update" | "query">;

/**
 * Tính "available qty" cho một danh sách sản phẩm:
 *   available = currentStock - SUM(active reservations)
 *
 * Active reservation = chưa consumed AND chưa released AND chưa expired.
 *
 * Trả về Map<productId, available>. Các sản phẩm không có reservation
 * sẽ trả nguyên currentStock.
 */
export async function getAvailableStock(
  client: DbClient,
  organizationId: string,
  productIds: string[]
): Promise<Map<string, number>> {
  if (productIds.length === 0) {
    return new Map();
  }

  // Lấy currentStock + active reservation sum cho mỗi sản phẩm trong 1 query.
  const rows = await client
    .select({
      productId: products.id,
      currentStock: products.currentStock,
      reserved: sql<number>`COALESCE(SUM(
        CASE WHEN ${stockReservations.consumedAt} IS NULL
              AND ${stockReservations.releasedAt} IS NULL
              AND ${stockReservations.expiresAt} > NOW()
        THEN ${stockReservations.quantity} ELSE 0 END
      ), 0)`,
    })
    .from(products)
    .leftJoin(
      stockReservations,
      eq(stockReservations.productId, products.id)
    )
    .where(
      and(
        eq(products.organizationId, organizationId),
        inArray(products.id, productIds)
      )
    )
    .groupBy(products.id, products.currentStock);

  const result = new Map<string, number>();
  for (const row of rows) {
    const available = Math.max(0, Number(row.currentStock) - Number(row.reserved));
    result.set(row.productId, available);
  }
  return result;
}

/**
 * Tạo reservations cho một order. Phải gọi TRONG transaction để check available
 * và INSERT atomic. Throw nếu thiếu hàng.
 *
 * Lưu ý: không lock products row — race vẫn có thể xảy ra giữa check available
 * và insert. Đối với scale của Trevo (1-10 đơn online cùng giây), race xác suất
 * thấp + tác hại nhỏ (chỉ overshoot 1 chút, không phải catastrophic).
 */
export async function createReservationsTx(
  tx: DbClient,
  input: {
    organizationId: string;
    orderId: string;
    items: Array<{ productId: string; quantity: number }>;
    expiresAt: Date;
  }
) {
  const productIds = input.items.map((it) => it.productId);
  const availableMap = await getAvailableStock(tx, input.organizationId, productIds);

  for (const item of input.items) {
    const available = availableMap.get(item.productId) ?? 0;
    if (available < item.quantity) {
      const product = await tx.query.products.findFirst({
        where: eq(products.id, item.productId),
        columns: { name: true },
      });
      throw new Error(
        `Hết hàng: ${product?.name ?? item.productId}. Tồn khả dụng ${available}, yêu cầu ${item.quantity}.`
      );
    }
  }

  const now = new Date();
  await tx.insert(stockReservations).values(
    input.items.map((item) => ({
      id: randomUUID(),
      organizationId: input.organizationId,
      productId: item.productId,
      orderId: input.orderId,
      quantity: item.quantity,
      expiresAt: input.expiresAt,
      consumedAt: null,
      releasedAt: null,
      createdAt: now,
      updatedAt: now,
    }))
  );
}

/**
 * Mark reservations của 1 order đã được consumed (chuyển sang stock-out thật).
 * Gọi khi payment paid.
 */
export async function consumeReservationsTx(
  tx: DbClient,
  input: { organizationId: string; orderId: string }
) {
  const now = new Date();
  await tx
    .update(stockReservations)
    .set({ consumedAt: now, updatedAt: now })
    .where(
      and(
        eq(stockReservations.organizationId, input.organizationId),
        eq(stockReservations.orderId, input.orderId),
        isNull(stockReservations.consumedAt),
        isNull(stockReservations.releasedAt)
      )
    );
}

/**
 * Release reservations (vd order cancel hoặc payment timeout). Stock chưa từng
 * bị trừ thật → chỉ cần mark released_at, không cần stock-in ngược.
 */
export async function releaseReservationsTx(
  tx: DbClient,
  input: { organizationId: string; orderId: string }
) {
  const now = new Date();
  await tx
    .update(stockReservations)
    .set({ releasedAt: now, updatedAt: now })
    .where(
      and(
        eq(stockReservations.organizationId, input.organizationId),
        eq(stockReservations.orderId, input.orderId),
        isNull(stockReservations.consumedAt),
        isNull(stockReservations.releasedAt)
      )
    );
}

/**
 * Lấy danh sách reservation của order — dùng để consume thật sự stock-out
 * (caller sẽ tạo stock_transactions tương ứng).
 */
export async function listReservationsForOrder(
  client: DbClient,
  input: { organizationId: string; orderId: string }
) {
  return client.query.stockReservations.findMany({
    where: and(
      eq(stockReservations.organizationId, input.organizationId),
      eq(stockReservations.orderId, input.orderId)
    ),
  });
}

/**
 * Sweep: tự release các reservation đã quá hạn nhưng chưa được release.
 * Gọi từ cleanup job mỗi 60s.
 */
export async function sweepExpiredReservationsTx(tx: DbClient) {
  const now = new Date();
  await tx
    .update(stockReservations)
    .set({ releasedAt: now, updatedAt: now })
    .where(
      and(
        isNull(stockReservations.consumedAt),
        isNull(stockReservations.releasedAt),
        sql`${stockReservations.expiresAt} <= NOW()`
      )
    );
}
