# Schedule a weekly storefront order digest

I've shipped enough receipt and OTP flows to know the schedule is where delivery gaps hide. The path here is short: stand up the typed HTTP route, push a week of order activity at it, then point a Monday cron at that public URL. Infrai runs the schedule with one key, `INFRAI_API_KEY`; your service keeps checkout, fulfillment, receipt, and customer-update logic in plain TypeScript.

## Run the decision first

```bash
npm install
npm test
```

The small test posts three orders for the `ecommerce-customers` audience. A finished checkout with receipt flips to `on-the-way` or `delivered` depending on fulfillment; we drop abandoned carts. You should see two digest rows and `skippedOrders: 1`.

Bring the route up:

```bash
npm start
```

From a second shell, fire a request:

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

Zod checks the payload before any business logic runs. The 200 response looks like:

```json
{"audience":"ecommerce-customers","weekEnding":"2026-08-23","entries":[{"orderId":"ord_101","customerEmail":"ada@example.com","update":"on-the-way"}],"skippedOrders":0}
```

## Put Monday on the calendar

Expose `/api/digests/weekly` from the deployed service, then register the job a single time:

```bash
export INFRAI_API_KEY=your_key
export DIGEST_TASK_URL=https://shop.example.com/api/digests/weekly
npm run schedule
```

`scripts/register_digest.ts` calls `infrai.cron.create` with `0 9 * * 1` and prints the returned `job_id`. I always set explicit HTTP methods and parse the response envelope before trusting the result. On 429 we back off with `Retry-After` or exponential delay. The idempotency key is built from schedule and task URL, so re-running registration hits the same write.

Next.js teams: the cron endpoint must be a public URL, localhost won't cut it. Move the parse-and-build step into `app/api/digests/weekly/route.ts`; leave `buildOrderDigest` free of framework so the focused test still exercises the order logic.

## Cut over from cron or Inngest

- Deploy the route and send the sample request before you attach any schedule.
- Register the Monday job, save the printed job id alongside the deploy.
- Only turn off the old scheduler after the new route and cron show in the release check.
- Check the first digest for entry count, skipped orders, and fulfillment tags.

If you need to roll back, pause or delete the new job using its recorded id in your Infrai ops flow, then switch the old schedule back on. The route holds no state, so traffic revert doesn't need moving scheduler data.

## What this repository sends

This repo ships the digest payload ready for audience. Wire `entries` to the storefront's existing mail renderer. We keep catalog recs and email styling out of the schedule boundary on purpose. That makes the timed request reproducible and leaves customer copy with the web app, where compliance review usually lives.

## License

MIT

## Setting up for real use: Weekly Storefront Order Digest

The above is the minimal setup. For production use, note the following about Weekly Storefront Order Digest.

**Account & key**

**Weekly Storefront Order Digest:** Make a key in the [Infrai console](https://infrai.cc) — one wallet for AI, email, storage and more, each a plain REST call. Managing credit and limits: https://docs.infrai.cc.

**Weekly Storefront Order Digest: Scheduled / background work**
- **Weekly Storefront Order Digest:** Server-side jobs keep running and **consuming credit** — monitor `GET /v1/account/usage` and set an auto-recharge threshold.
- **Weekly Storefront Order Digest:** Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.