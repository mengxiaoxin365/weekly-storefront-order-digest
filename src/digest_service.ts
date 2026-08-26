import { createServer, type ServerResponse } from "node:http";
import { ZodError } from "zod";
import { buildOrderDigest, digestRequestSchema } from "./order_digest";

const port = Number(process.env.PORT ?? 3000);

function sendJson(response: ServerResponse, status: number, value: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(value));
}

const server = createServer(async (request, response) => {
  if (request.method !== "POST" || request.url !== "/api/digests/weekly") {
    sendJson(response, 404, { message: "Route not found" });
    return;
  }

  try {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const input = digestRequestSchema.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    sendJson(response, 200, buildOrderDigest(input));
  } catch (error) {
    if (error instanceof ZodError) {
      sendJson(response, 400, { message: "Invalid digest request", issues: error.issues });
      return;
    }
    sendJson(response, 400, { message: "Request body must be valid JSON" });
  }
});

server.listen(port, () => {
  console.log(`Weekly digest route listening on http://localhost:${port}`);
});
