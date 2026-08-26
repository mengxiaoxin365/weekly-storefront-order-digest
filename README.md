# Schedule a weekly storefront order digest

The path is short. Stand up the typed HTTP route, push a week of order events to it, then point a Monday cron at that public URL. Infrai runs the schedule with one key, `INFRAI_API_KEY`; your service handles checkout, fulfillment, receipt, and customer-update logic in plain TypeScript. I've been burned by OTP delivery gaps, so I keep the decision code in our repo, not behind a vendor DSL.

## Run the decision first

```bash
npm install
npm test
```

The test posts three orders for the `ecommerce-customers` audience. A finished checkout with receipt flips to `on-the-way` or `delivered` based on fulfillment; abandoned carts get dropped. You should see two digest rows and `skippedOrders: 1`.

Start the route:

```bash
npm start
```

From a second terminal, send a request:

```bash
curl --request POST http://localhost:3000/api/digests/weekly \
  --header 'content-type: application/json' \
  --data '{
    "audience":"ecommerce-customers",
    "weekEnding":"2026-08-23",
    "orders":[
      {
        "orderId":"ord_101",
        "customerEmail":"ada@example.com",
        "checkout":"completed",
        "fulfillment":"shipped",
        "receipt":"issued",
        "updatedAt":"2026-08-18T08:00:00.000Z"
      }
    ]
  }'
```

The route runs Zod on the body before any business logic. A good response looks like:

```json
{"audience":"ecommerce-customers","weekEnding":"2026-08-23","entries":[{"orderId":"ord_101","customerEmail":"ada@example.com","update":"on-the-way"}],"skippedOrders":0}
```

## Put Monday on the calendar

Expose `/api/digests/weekly` from the deployed service, then register it once:

```bash
export INFRAI_API_KEY=your_key
export DIGEST_TASK_URL=https://shop.example.com/api/digests/weekly
npm run schedule
```

`scripts/register_digest.ts` calls `infrai.cron.create` with `0 9 * * 1` and prints the returned `job_id`. Each call sets an explicit method, checks the response envelope before acting, and backs off on HTTP 429 with `Retry-After` or exponential delay. The idempotency header is built from schedule and task URL, so re-running registration hits the same write. That matters when a network flap double-sends.

The only Next.js trap is deployment shape. The cron target has to be a public URL, not localhost. In a Next app, put the parse-and-build step in `app/api/digests/weekly/route.ts`; leave `buildOrderDigest` free of framework so the same focused test still exercises the order decision.

## Cut over from cron or Inngest

- Deploy the new route and send the sample request before attaching a schedule.
- Register the Monday job and record the printed job id with the deployment.
- Disable the incumbent schedule only after the new route and cron are both visible in the release check.
- Watch the first digest result for entry count, skipped order count, and fulfillment labels.

Rollback is straightforward. Pause or delete the new job by its recorded id in your Infrai operations flow, then switch the old schedule back on. The route holds no state, so traffic revert doesn't need any scheduler data migration. Spam filter fights taught me to keep these things stateless.

## What this repository sends

This repo returns the audience-ready digest payload. Wire `entries` to the mail renderer your storefront already uses. We deliberately keep catalog recommendations and email styling outside the schedule boundary. That makes the scheduled request reproducible and leaves customer-facing copy with the web team, which helps with compliance reviews.

## License

MIT

## Setting up for real use: Weekly Storefront Order Digest

That's the minimal version. Before running this for real: The details below apply to Weekly Storefront Order Digest.

**Account & key**

Create a key at the [Infrai console](https://infrai.cc) — one wallet for AI, email, storage and more, each a plain REST call. Managing credit and limits: https://docs.infrai.cc.

**Weekly Storefront Order Digest: Scheduled / background work**
- Server-side jobs keep running and **consuming credit** — monitor `GET /v1/account/usage` and set an auto-recharge threshold.
- Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.