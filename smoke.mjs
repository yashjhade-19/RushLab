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
  await page.evaluate(() => document.fonts.ready);
  if (process.env.RUSHLAB_SCREENSHOT)
    await page.screenshot({ path: "RushLab.png", animations: "disabled" });
  await includes("Welcome back");
  assert.equal(await page.locator("nav").count(), 0);
  await click("Register");
  await includes("Create your workspace");
  assert.ok(
    (await page.locator(".accessPrimary").getAttribute("href")).includes(
      "enter=register",
    ),
  );
  await page.setViewportSize({ width: 360, height: 740 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    360,
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await click("Log in");
  await click("Continue as guest");
  const bubble = page.getByLabel("Open RushBot");
  const old = await bubble.boundingBox();
  await page.mouse.move(old.x + 24, old.y + 24);
  await page.mouse.down();
  await page.mouse.move(316, 230, { steps: 10 });
  await page.mouse.up();
  await bubble.waitFor();
  assert.ok(Math.abs((await bubble.boundingBox()).x - 292) < 2);
  await page.reload();
  await bubble.waitFor();
  assert.ok(Math.abs((await bubble.boundingBox()).y - 206) < 2);
  await bubble.press("ArrowRight");
  assert.ok(Math.abs((await bubble.boundingBox()).x - 304) < 2);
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
  await btn("Reset launcher position");
  await btn("Close RushBot");
  await page.reload();
  await bubble.waitFor();
  assert.ok(Math.abs((await bubble.boundingBox()).x - old.x) < 2);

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
  await page.locator("input[type=file]").setInputFiles({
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
    await page.locator(".palette").getByText(kind, { exact: true }).click();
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
  await page.setViewportSize({ width: 1440, height: 900 });
  await btn("Home");
  await page.getByLabel("Open RushBot").click();
  await click("How do I start?");
  await click("Try a guided example");
  await click("Analyze my design");
  await click("Apply trial and compare");
  await includes("Compare runs");
  await includes("1,650");
  await btn("Close");
  await btn("Generate");
  await page
    .locator("textarea")
    .fill("Photo gallery with 1,500 requests per second");
  await includes("Media library");
  await click("Create in studio");
  await includes("Media library");
  await btn("Planner");
  await includes("2,400 req/s");
  await click("Test capacity");
  await page.getByText("Inspect target in a copy").waitFor({ timeout: 20000 });
  await btn("Costs");
  const price = page.getByLabel("CDN hourly rate");
  await price.fill("2");
  await includes("over budget");
  await page.reload();
  assert.equal(await price.inputValue(), "2");
  await btn("Share");
  for (const label of ["PNG", "SVG", "Mermaid", "JSON"]) {
    const d = page.waitForEvent("download");
    await click(label);
    const path = await (await d).path();
    const data = await (await import("node:fs/promises")).readFile(path);
    assert.ok(data.length > 100);
    if (label === "PNG") assert.equal(data.toString("ascii", 1, 4), "PNG");
  }
  const link = await page.getByLabel("Design URL").inputValue();
  await btn("Close");
  await page.goto(link);
  await click("Open a copy");
  await includes("Shared design");
  await run();
  await btn("History");
  await click("Compare with current");
  await includes("Compare runs");
  await btn("Close");
  await btn("Learn");
  await click("95% of completed requests finish within 80 ms");
  await click("Next question");
  await includes("Which change helps a short burst");
  await btn("Interview");
  await click("Start interview");
  await edit("1200");
  await click("Submit design");
  await includes("100/100");
  await btn("Profile · Guest");
  await page.getByLabel("Profile name").fill("New student");
  await click("Create");
  await btn("Studio");
  await db();
  assert.equal(await page.locator("input[type=number]").inputValue(), "800");
  await btn("Close inspector");
  await btn("Profile · New student");
  await page.locator("dialog button").filter({ hasText: "Guest" }).click();
  await includes("Interview · Protect checkout");
  for (const target of [
    "Home",
    "Costs",
    "Generate",
    "Planner",
    "Learn",
    "Interview",
    "Projects",
  ]) {
    await btn(target);
    await page.setViewportSize({ width: 360, height: 800 });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      360,
      target,
    );
    await page.setViewportSize({ width: 1280, height: 800 });
  }
  assert.deepEqual(errors, []);
  console.log("Browser smoke checks passed");
} finally {
  await browser.close();
}
