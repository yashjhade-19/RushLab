import { chromium } from "playwright";
import { strict as assert } from "node:assert";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(process.env.TEST_URL || "http://localhost:4173");
  const click = (text) => page.getByText(text, { exact: true }).first().click();
  const titleButton = (text) => page.getByTitle(text, { exact: true }).first().click();
  const includes = async (text) => assert.ok((await page.locator("body").innerText()).includes(text), text);
  await includes("Welcome back");
  await click("Register");
  await includes("Create your workspace");
  assert.equal(await page.getByLabel("Username").count(), 1);
  assert.equal(await page.getByLabel("Email").count(), 1);
  assert.equal(await page.getByLabel("Password").count(), 1);
  await page.setViewportSize({ width: 360, height: 740 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
  await page.setViewportSize({ width: 1440, height: 900 });
  await click("Log in");
  assert.equal(await page.getByLabel("Username").count(), 0);
  assert.equal(await page.getByLabel("Email").count(), 1);
  assert.equal(await page.getByLabel("Password").count(), 1);
  await click("Continue as guest");
  const bubble = page.getByLabel("Open RushBot");
  const original = await bubble.boundingBox();
  await page.mouse.move(original.x + 24, original.y + 24);
  await page.mouse.down();
  await page.mouse.move(316, 230, { steps: 10 });
  await page.mouse.up();
  assert.ok(Math.abs((await bubble.boundingBox()).x - 292) < 2);
  await page.reload();
  await bubble.waitFor();
  await bubble.click();
  const ask = async (text) => {
    const input = page.getByLabel("Ask RushBot");
    await input.fill(text);
    await input.press("Enter");
  };
  await ask("Why is the database red?");
  await includes("1,650");
  await ask("What if I increase it to 1,200?");
  await includes("1,650 → 0");
  await titleButton("Close RushBot");
  await click("Open studio");
  await includes("4.20");
  await click("Run simulation");
  await click("Finish run");
  await includes("285.8");
  assert.deepEqual(errors, []);
  console.log("Credential form, guest entry, RushBot and studio smoke checks passed");
} finally {
  await browser.close();
}
