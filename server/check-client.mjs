// Exercise the production client and Worker against separate simulated Sites
// identities. Only the test harness injects headers, never the browser.
import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "../dist/server/index.js";

const db = new DatabaseSync(":memory:");
db.exec(readFileSync("drizzle/0000_workspaces.sql", "utf8"));
const DB = {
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
};
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
const origin = "https://rushlab.example";
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(7000);
  let principal = "";
  await page.route(origin + "/**", async (route) => {
    const r = route.request();
    const headers = await r.allHeaders();
    const body = r.postData();
    if (principal) headers["oai-authenticated-user-id"] = principal;
    if (body) headers["content-length"] = String(Buffer.byteLength(body));
    const response = await worker.fetch(
      new Request(r.url(), { headers, method: r.method(), body }),
      { DB },
    );
    await route.fulfill({
      status: response.status,
      headers: Object.fromEntries(response.headers),
      body: await response.text(),
    });
  });
  const click = (name) => page.getByText(name, { exact: true }).first().click();
  await page.goto(origin);
  await click("Register");
  assert.ok(
    (await page.locator(".accessPrimary").getAttribute("href")).startsWith(
      "/signin-with-chatgpt",
    ),
  );
  for (const user of ["first", "second"]) {
    principal = user;
    await page.goto(origin + "/");
    await page.getByLabel("Display name").fill("Sam");
    await click("Create workspace");
    await click("Open studio");
    await page.locator('.node[aria-label="Database"]').click();
    const capacity = page.locator("input[type=number]");
    assert.equal(await capacity.inputValue(), "800");
    await capacity.fill(user === "first" ? "1400" : "900");
    await page.waitForFunction(
      () => document.querySelector(".saved")?.textContent === "Synced",
    );
    assert.equal(await page.evaluate(() => localStorage.length), 0);
  }
  principal = "first";
  await page.reload();
  await page.locator('.node[aria-label="Database"]').click();
  assert.equal(await page.locator("input[type=number]").inputValue(), "1400");
  await page.getByTitle("Profile · Sam").click();
  assert.ok(
    (
      await page.getByText("Log out", { exact: true }).getAttribute("href")
    ).startsWith("/signout-with-chatgpt"),
  );
  principal = "";
  await page.reload();
  await page.getByText("Welcome back").waitFor();
  assert.equal(await page.locator("nav").count(), 0);
  console.log(
    "Account registration, isolation, sync and sign-out state passed with simulated identities",
  );
} finally {
  await browser.close();
}
