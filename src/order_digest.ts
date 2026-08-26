import { z } from "zod";

const orderSchema = z.object({
  orderId: z.string().min(1),
  customerEmail: z.string().email(),
  checkout: z.enum(["completed", "abandoned"]),
  fulfillment: z.enum(["pending", "shipped", "delivered"]),
  receipt: z.enum(["issued", "missing"]),
  updatedAt: z.string().datetime(),
});

export const digestRequestSchema = z.object({
  audience: z.literal("ecommerce-customers"),
  weekEnding: z.string().date(),
  orders: z.array(orderSchema).max(500),
});

export type DigestRequest = z.infer<typeof digestRequestSchema>;

export type DigestEntry = {
  orderId: string;
  customerEmail: string;
  update: "receipt-ready" | "on-the-way" | "delivered";
};

export type DigestResult = {
  audience: "ecommerce-customers";
  weekEnding: string;
  entries: DigestEntry[];
  skippedOrders: number;
};

export function buildOrderDigest(input: DigestRequest): DigestResult {
  const entries = input.orders.flatMap<DigestEntry>((order) => {
    if (order.checkout !== "completed" || order.receipt !== "issued") return [];

    const update = order.fulfillment === "delivered"
      ? "delivered"
      : order.fulfillment === "shipped"
        ? "on-the-way"
        : "receipt-ready";

    return [{ orderId: order.orderId, customerEmail: order.customerEmail, update }];
  });

  return {
    audience: input.audience,
    weekEnding: input.weekEnding,
    entries,
    skippedOrders: input.orders.length - entries.length,
  };
}
