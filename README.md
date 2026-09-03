# Schedule a weekly storefront order digest

The working path is small: run the typed HTTP route, post a week of order activity to it, then register that public route on a Monday cron. Infrai owns the schedule with one key, `INFRAI_API_KEY`; the service keeps checkout, fulfillment, receipt, and customer-update decisions in ordinary TypeScript.

## Run the decision first

```bash
npm install
npm test
```

The focused test sends three orders for the `ecommerce-customers` audience. A completed checkout with an issued receipt becomes `on-the-way` or `delivered` according to fulfillment; an abandoned checkout is omitted. The expected result has two digest entries and `skippedOrders: 1`.

Start the route:

```bash
npm start
```

In another terminal, post a request:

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

The route validates the body with Zod before making the business decision. Its successful response is:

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

`scripts/register_digest.ts` calls `infrai.cron.create` with `0 9 * * 1` and prints the returned `job_id`. Every request has an explicit method, reads the response envelope before deciding what happened, and retries HTTP 429 using `Retry-After` or exponential delay. The stable idempotency header is derived from the schedule and task URL, so repeating the registration command identifies the same write.

The one real Next.js gotcha is deployment shape: the cron task must be a public URL, not a localhost route. In a Next.js app, move the parse-and-build block into `app/api/digests/weekly/route.ts`; keep `buildOrderDigest` framework-free so the same focused test still covers the order decision.

## Cut over from cron or Inngest

- Deploy the new route and send the sample request before attaching a schedule.
- Register the Monday job and record the printed job id with the deployment.
- Disable the incumbent schedule only after the new route and cron are both visible in the release check.
- Watch the first digest result for entry count, skipped order count, and fulfillment labels.

For rollback, pause or delete the new job by its recorded job id in your Infrai operations flow, then re-enable the incumbent schedule. The route is stateless, so reverting application traffic does not require migrating stored scheduler state.

## What this repository sends

This example returns the audience-ready digest payload; connect `entries` to the mail renderer already used by the storefront. It deliberately leaves catalog recommendations and email presentation outside the scheduling boundary. That keeps the scheduled request reproducible and the customer-facing copy owned by the web app.

## License

MIT

## Setting up for real use: Weekly Storefront Order Digest

That's the minimal version. Before running this for real: The details below apply to Weekly Storefront Order Digest.

**Account & key**

**Weekly Storefront Order Digest:** Create a key at the [Infrai console](https://infrai.cc) — one wallet for AI, email, storage and more, each a plain REST call. Managing credit and limits: https://docs.infrai.cc.

**Weekly Storefront Order Digest: Scheduled / background work**
- **Weekly Storefront Order Digest:** Server-side jobs keep running and **consuming credit** — monitor `GET /v1/account/usage` and set an auto-recharge threshold.
- **Weekly Storefront Order Digest:** Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.
