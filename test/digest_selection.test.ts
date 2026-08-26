import assert from "node:assert/strict";
import test from "node:test";
import { buildOrderDigest, digestRequestSchema } from "../src/order_digest";

test("includes paid orders with receipts and maps fulfillment to customer updates", () => {
  const input = digestRequestSchema.parse({
    audience: "ecommerce-customers",
    weekEnding: "2026-08-23",
    orders: [
      { orderId: "ord_101", customerEmail: "ada@example.com", checkout: "completed", fulfillment: "shipped", receipt: "issued", updatedAt: "2026-08-18T08:00:00.000Z" },
      { orderId: "ord_102", customerEmail: "lin@example.com", checkout: "abandoned", fulfillment: "pending", receipt: "missing", updatedAt: "2026-08-18T09:00:00.000Z" },
      { orderId: "ord_103", customerEmail: "sam@example.com", checkout: "completed", fulfillment: "delivered", receipt: "issued", updatedAt: "2026-08-18T10:00:00.000Z" },
    ],
  });

  assert.deepEqual(buildOrderDigest(input), {
    audience: "ecommerce-customers",
    weekEnding: "2026-08-23",
    entries: [
      { orderId: "ord_101", customerEmail: "ada@example.com", update: "on-the-way" },
      { orderId: "ord_103", customerEmail: "sam@example.com", update: "delivered" },
    ],
    skippedOrders: 1,
  });
});
