import { createServer } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import worker from "./worker.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dataPath = resolve(process.env.RUSHLAB_DB_PATH || resolve(root, "data/rushlab.sqlite"));
mkdirSync(dirname(dataPath), { recursive: true });
const db = new DatabaseSync(dataPath);
for (const migration of ["0000_workspaces.sql", "0001_accounts.sql"]) {
  db.exec(readFileSync(resolve(root, "drizzle", migration), "utf8"));
}
const DB = {
  prepare(sql) {
    return {
      bind(...values) {
        const statement = db.prepare(sql);
        return {
          first: () => statement.get(...values),
          run: () => ({ meta: statement.run(...values) }),
        };
      },
    };
  },
};
const distIndex = resolve(root, "dist/index.html");
const server = createServer(async (incoming, outgoing) => {
  try {
    const method = incoming.method || "GET";
    const url = new URL(incoming.url || "/", `http://${incoming.headers.host || "localhost"}`);
    if (url.pathname.startsWith("/api/")) {
      const chunks = [];
      for await (const chunk of incoming) chunks.push(chunk);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const headers = new Headers();
      for (const [key, value] of Object.entries(incoming.headers)) {
        if (Array.isArray(value)) headers.set(key, value.join(", "));
        else if (value !== undefined) headers.set(key, value);
      }
      const protocol = incoming.headers["x-forwarded-proto"] || (incoming.socket.encrypted ? "https" : "http");
      const request = new Request(`${protocol}://${incoming.headers.host || "localhost"}${url.pathname}${url.search}`, {
        method,
        headers,
        ...(body ? { body: new Uint8Array(body) } : {}),
      });
      const response = await worker.fetch(request, { DB });
      outgoing.statusCode = response.status;
      for (const [key, value] of response.headers) outgoing.setHeader(key, value);
      const cookies = response.headers.getSetCookie?.();
      if (cookies?.length) outgoing.setHeader("Set-Cookie", cookies);
      outgoing.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    if (method !== "GET" && method !== "HEAD") {
      outgoing.writeHead(405, { "Allow": "GET, HEAD" });
      outgoing.end("Method not allowed");
      return;
    }
    try {
      let html = readFileSync(distIndex, "utf8");
      if (!html.includes('name="rushlab-cloud"')) html = html.replace("<head>", '<head><meta name="rushlab-cloud" content="enabled">');
      outgoing.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" });
      outgoing.end(method === "HEAD" ? undefined : html);
    } catch {
      outgoing.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" });
      outgoing.end("Build the app first with npm run build.");
    }
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    outgoing.end(JSON.stringify({ error: "RushLab server error." }));
  }
});
const port = Number(process.env.PORT || 8787);
server.listen(port, "0.0.0.0", () => console.log(`RushLab server listening on http://localhost:${port}`));
function stop() {
  server.close(() => { db.close(); process.exit(0); });
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
