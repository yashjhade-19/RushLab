import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";

const db = new DatabaseSync(":memory:");
for (const file of ["0000_workspaces.sql", "0001_accounts.sql"])
  db.exec(readFileSync(new URL("../drizzle/" + file, import.meta.url), "utf8"));
const env = { DB: { prepare(sql) { return { bind(...args) { const q = db.prepare(sql); return { first: () => q.get(...args), run: () => ({ meta: q.run(...args) }) }; } }; } } };
const origin = "https://rushlab.example";
async function request(path, method = "GET", content, headers = {}) {
  const body = content === undefined ? undefined : JSON.stringify(content);
  const h = { Origin: origin, ...(body ? { "Content-Type": "application/json" } : {}), ...headers };
  return worker.fetch(new Request(origin + path, { method, body, headers: h }), env);
}
const account = { username: "Sam", email: "sam@example.com", password: "correct horse battery staple" };

test("email/password registration, login, logout and private workspace sync", async () => {
  const unauthenticated = await request("/api/workspace");
  assert.equal(unauthenticated.status, 401);

  const registered = await request("/api/auth/register", "POST", account);
  assert.equal(registered.status, 200);
  assert.match(registered.headers.get("Set-Cookie"), /HttpOnly; Secure; SameSite=Strict/);
  const cookie = registered.headers.get("Set-Cookie").split(";")[0];
  const me = await request("/api/auth/me", "GET", undefined, { Cookie: cookie });
  assert.equal((await me.json()).name, "Sam");

  const created = await request("/api/workspace", "POST", { name: "Sam" }, { Cookie: cookie, "X-RushLab": "workspace" });
  const initial = await created.json();
  assert.equal(created.status, 201);
  const change = { revision: initial.revision, data: { "rushlab.v3.Sam": { name: "private" } } };
  assert.equal((await request("/api/workspace", "PUT", change, { Cookie: cookie, "X-RushLab": "workspace" })).status, 200);
  assert.equal((await request("/api/workspace", "PUT", change, { Cookie: cookie, "X-RushLab": "workspace" })).status, 409);

  const duplicate = await request("/api/auth/register", "POST", account);
  assert.equal(duplicate.status, 409);
  const badLogin = await request("/api/auth/login", "POST", { email: account.email, password: "incorrect password" });
  assert.equal(badLogin.status, 401);
  const loggedIn = await request("/api/auth/login", "POST", { email: account.email, password: account.password });
  assert.equal(loggedIn.status, 200);
  const logoutCookie = loggedIn.headers.get("Set-Cookie").split(";")[0];
  assert.equal((await request("/api/auth/logout", "POST", {}, { Cookie: logoutCookie })).status, 200);
  assert.equal((await request("/api/auth/me", "GET", undefined, { Cookie: logoutCookie })).status, 401);
});
test("credential writes reject cross-origin requests", async () => {
  const response = await worker.fetch(new Request(origin + "/api/auth/register", { method: "POST", headers: { Origin: "https://other.example", "Content-Type": "application/json" }, body: JSON.stringify(account) }), env);
  assert.equal(response.status, 403);
});
