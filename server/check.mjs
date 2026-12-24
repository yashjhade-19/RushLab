import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";
const db = new DatabaseSync(":memory:");
db.exec(
  readFileSync(
    new URL("../drizzle/0000_workspaces.sql", import.meta.url),
    "utf8",
  ),
);
const env = {
  DB: {
    prepare(sql) {
      return {
        bind(...args) {
          const q = db.prepare(sql);
          return {
            first: () => q.get(...args),
            run: () => ({ meta: q.run(...args) }),
          };
        },
      };
    },
  },
};
const origin = "https://rushlab.example";
async function request(user, method = "GET", content, from = origin) {
  const body = JSON.stringify(content);
  const headers = {
    "X-RushLab": "workspace",
    Origin: from,
    "Content-Type": "application/json",
  };
  if (user) headers["oai-authenticated-user-id"] = user;
  if (body) headers["Content-Length"] = String(Buffer.byteLength(body));
  return worker.fetch(
    new Request(origin + "/api/workspace", { method, body, headers }),
    env,
  );
}
test("Account boundaries, registration and sync", async () => {
  for (const method of ["GET", "PUT", "POST"])
    assert.equal((await request("", method)).status, 401);
  assert.equal(
    (await request("a", "POST", { name: "Sam" }, "https://other.example"))
      .status,
    403,
  );
  const a = await (await request("a", "POST", { name: "Sam" })).json();
  const b = await (await request("b", "POST", { name: "Sam" })).json();
  assert.ok(a.revision && b.revision);
  assert.equal((await request("a", "POST", { name: "Duplicate" })).status, 409);
  const change = {
    revision: a.revision,
    data: { "rushlab.v3.Sam": { name: "private" } },
  };
  assert.equal((await request("b", "PUT", change)).status, 409);
  assert.equal((await request("a", "PUT", change)).status, 200);
  assert.equal((await request("a", "PUT", change)).status, 409);
  assert.deepEqual((await (await request("b")).json()).data, {});
  assert.deepEqual((await (await request("a")).json()).data, change.data);
  assert.equal(
    (await request("a", "PUT", { ...change, padding: "x".repeat(1000000) }))
      .status,
    413,
  );
});
