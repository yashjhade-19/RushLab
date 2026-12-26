import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { strict as assert } from "node:assert";

const dir = mkdtempSync(join(tmpdir(), "rushlab-node-"));
const port = 18787 + Math.floor(Math.random() * 1000);
const child = spawn(process.execPath, ["server/node.mjs"], {
  env: { ...process.env, PORT: String(port), RUSHLAB_DB_PATH: join(dir, "account.sqlite") },
  stdio: ["ignore", "pipe", "pipe"],
});
let output = "";
child.stdout.on("data", (chunk) => { output += chunk.toString(); });
child.stderr.on("data", (chunk) => { output += chunk.toString(); });
const base = `http://127.0.0.1:${port}`;
async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null) throw Error(output);
    try { return await fetch(base + "/api/auth/me"); } catch { await new Promise((resolve) => setTimeout(resolve, 100)); }
  }
  throw Error("Node account server did not start. " + output);
}
try {
  const headers = { Origin: base, "Content-Type": "application/json" };
  const first = await waitForServer();
  assert.equal(first.status, 401);
  const registered = await fetch(base + "/api/auth/register", { method: "POST", headers, body: JSON.stringify({ username: "Local", email: "local@example.com", password: "correct horse battery staple" }) });
  assert.equal(registered.status, 200);
  const session = registered.headers.get("set-cookie").split(";")[0];
  const me = await fetch(base + "/api/auth/me", { headers: { Cookie: session } });
  assert.equal((await me.json()).name, "Local");
  const logout = await fetch(base + "/api/auth/logout", { method: "POST", headers: { ...headers, Cookie: session } });
  assert.equal(logout.status, 200);
  assert.equal((await fetch(base + "/api/auth/me", { headers: { Cookie: session } })).status, 401);
} finally {
  child.kill();
  await new Promise((resolve) => child.once("exit", resolve));
  rmSync(dir, { recursive: true, force: true });
}
