import { chromium } from "playwright";
import { strict as assert } from "node:assert";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.TEST_URL || "http://localhost:4173");
  const click = (s) => page.getByText(s, { exact: true }).first().click();
  const btn = (s) => page.getByTitle(s, { exact: true }).first().click();
  const includes = async (s) =>
    assert.ok((await page.locator("body").innerText()).includes(s), s);
  await click("Open studio");
  await includes("4.20");
  await click("Browse vs buy");
  await includes("1,020");
  await btn("Close");
  const db = () => page.locator('.node[aria-label="Database"]').click();
  const edit = async (v) => {
    await db();
    await page.locator("input[type=number]").fill(v);
    await btn("Close inspector");
  };
  const run = async () => {
    await click("Run simulation");
    await click("Finish run");
  };
  await edit("1200");
  await run();
  await includes("36.1");
  await click("Compare");
  await includes("1,650");
  await btn("Close");
  const download = page.waitForEvent("download");
  await btn("Download run data");
  assert.equal((await download).suggestedFilename(), "rushlab-run.json");
  await page.reload();
  await db();
  assert.equal(await page.locator("input[type=number]").inputValue(), "1200");
  await btn("Close inspector");
  const workspace = async (name) => {
    await page.locator(".project").click();
    await page.locator(".choice").filter({ hasText: name }).click();
  };
  await includes("Challenge passed");
  await click("Challenges");
  await includes("100%");
  await btn("Close");
  await workspace("Uneven servers");
  await page.locator('.node[aria-label="Load balancer"]').click();
  await click("Compare policies");
  await click("Use weighted");
  await run();
  await includes("Challenge passed");
  await workspace("Email burst");
  await page.locator('.node[aria-label="Email queue"]').click();
  await page.getByLabel("Waiting jobs limit").fill("3900");
  await run();
  await includes("Challenge passed");
  await workspace("Server outage");
  await page.getByLabel("Replay second").focus();
  await page.keyboard.press("Home");
  for (let i = 1; i < 15; i++) await page.keyboard.press("ArrowRight");
  await includes("OFFLINE");
  await click("Finish run");
  await page.locator('.node[aria-label="API server 2"]').click();
  await page.locator("input[type=number]").fill("1900");
  await run();
  await includes("Challenge passed");
  await page.locator(".project").click();
  const design = page.waitForEvent("download");
  await click("Export design");
  const exported = await design;
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "design.json",
      mimeType: "application/json",
      buffer: await (
        await import("node:fs/promises")
      ).readFile(await exported.path()),
    });
  await page
    .locator(".project")
    .filter({ hasText: "Imported system" })
    .waitFor();
  await page.locator(".project").click();
  await click("Delete workspace");
  await click("Confirm deletion");
  await workspace("Blank canvas");
  await click("Run simulation");
  await includes("Add users");
  await btn("Close");
  for (const kind of ["Users", "API server", "Database"])
    await page.locator(".palette").getByText(kind, {exact:true}).click();
  await btn("Connect");
  for (const i of [0, 1, 1, 2]) await page.locator(".node").nth(i).click();
  await run();
  await btn("Undo");
  await click("Run simulation");
  await includes("Check your architecture");
  await btn("Close");
  await btn("Redo");
  await run();
  for (const width of [1280, 980, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 800 });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
  }
  assert.deepEqual(errors, []);
  console.log("Browser smoke checks passed");
} finally {
  await browser.close();
}
