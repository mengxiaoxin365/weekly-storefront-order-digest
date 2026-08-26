import { createHash } from "node:crypto";
import { infrai } from "../src/infrai";

const task = process.env.DIGEST_TASK_URL;
if (!task) throw new Error("Set DIGEST_TASK_URL to the public weekly digest route");

const cron_expr = "0 9 * * 1";
const idempotencyKey = createHash("sha256")
  .update(`weekly-storefront-digest:${cron_expr}:${task}`)
  .digest("hex");

const result = await infrai.cron.create({ cron_expr, task }, idempotencyKey);
console.log(JSON.stringify({ scheduled: true, jobId: result.job_id }, null, 2));
