import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage();
  const errors = [];
  const requests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (/^https?:/.test(request.url())) requests.push(request.url());
  });
  page.setDefaultTimeout(6000);
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(resolve("RushLab.html")).href);
  const click = (text) => page.getByText(text, { exact: true }).first().click();
  await click("Continue as guest");
  await click("Open studio");
  await click("Run simulation");
  await click("Finish run");
  await page.getByTitle("Share", { exact: true }).click();
  await page.getByText(/share an editable copy offline/).waitFor();
  const downloaded = page.waitForEvent("download");
  await click("JSON");
  assert.equal((await downloaded).suggestedFilename(), "rushlab-design.json");
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log("Standalone app passed without an internet connection");
} finally {
  await browser.close();
}
