// Exercise the production client and Worker with native RushLab sessions.
import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "../dist/server/index.js";

const db = new DatabaseSync(":memory:");
for (const file of ["0000_workspaces.sql", "0001_accounts.sql"])
  db.exec(readFileSync("drizzle/" + file, "utf8"));
const DB = { prepare(sql) { return { bind(...args) { const q = db.prepare(sql); return { first: () => q.get(...args), run: () => ({ meta: q.run(...args) }) }; } }; } };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const origin = "https://rushlab.example";
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(7000);
  let sessionCookie = "";
  await page.route(origin + "/**", async (route) => {
    const r = route.request();
    const headers = await r.allHeaders();
    const body = r.postData();
    if (sessionCookie) headers.cookie = sessionCookie;
    if (body) headers["content-length"] = String(Buffer.byteLength(body));
    const response = await worker.fetch(new Request(r.url(), { headers, method: r.method(), body }), { DB });
    const setCookie = response.headers.get("Set-Cookie");
    if (setCookie) sessionCookie = setCookie.includes("Max-Age=0") ? "" : setCookie.split(";")[0];
    await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() });
  });
  const click = (name) => page.getByText(name, { exact: true }).first().click();
  await page.goto(origin);
  await click("Register");
  await page.getByLabel("Username").fill("Sam");
  await page.getByLabel("Email").fill("sam@example.com");
  await page.getByLabel("Password").fill("correct horse battery staple");
  await click("Create account");
  try { await page.getByText("Open studio", { exact: true }).waitFor(); } catch { throw Error("Account did not enter the app: " + await page.locator(".accessPanel").innerText()); }
  await click("Open studio");
  await page.locator('.node[aria-label="Database"]').click();
  const capacity = page.locator("input[type=number]");
  assert.equal(await capacity.inputValue(), "800");
  await capacity.fill("1400");
  await page.waitForFunction(() => document.querySelector(".saved")?.textContent === "Synced");
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  await page.getByTitle("Profile · Sam").click();
  await click("Log out");
  await page.getByText("Welcome back").waitFor();
  await click("Log in");
  await page.getByLabel("Email").fill("sam@example.com");
  await page.getByLabel("Password").fill("correct horse battery staple");
  await page.locator("form .primary").click();
  await click("Open studio");
  await page.locator('.node[aria-label="Database"]').click();
  assert.equal(await page.locator("input[type=number]").inputValue(), "1400");
  console.log("Native account registration, login, workspace sync and logout passed");
} finally { await browser.close(); }
