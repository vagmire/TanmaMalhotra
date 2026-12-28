import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const html = await readFile(new URL("../index.html", import.meta.url));
const server = createServer((req, res) => {
  if (req.url === "/" || req.url === "/index.html") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(html);
  } else {
    res.writeHead(404);
    res.end("Not found");
  }
});
await new Promise(resolve => server.listen(4173, "127.0.0.1", resolve));

let browser;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--enable-webgl", "--use-gl=angle", "--use-angle=swiftshader"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  for (const [entry, fighter, lift] of [["enter","VULKAR",/FLY ON/], ["waterEnter","AQUORO",/WATER LIFT ON/]]) {
    await page.goto("http://127.0.0.1:4173", { waitUntil: "networkidle", timeout: 45000 });
    await page.waitForSelector("canvas", { timeout: 15000 });
    const canvasSize = await page.locator("canvas").evaluate(canvas => ({ width: canvas.width, height: canvas.height }));
    assert.ok(canvasSize.width > 0 && canvasSize.height > 0, "3D renderer canvas has a real drawing size");

    await page.locator("#" + entry).click();
    await page.waitForFunction(() => document.querySelector("#start").style.display === "none");
    assert.equal(await page.locator("#playerName").textContent(), fighter);
    await page.waitForFunction(() => document.querySelector("#msg").textContent.includes("BATTLE START"), null, {timeout: 90000});

    await page.locator("#fly").click();
    assert.match(await page.locator("#fly").textContent(), lift);
    await page.locator("#shield").click();
    assert.match(await page.locator("#shield").textContent(), /SHIELD ON/);
    await page.locator("#shield").click();
    await page.locator("#fly").click();

    const enemyBefore = await page.locator("#eht").textContent();
    await page.locator("#fire").hover();
    await page.mouse.down();
    await page.waitForFunction(() => parseInt(document.querySelector("#eht").textContent, 10) < 250);
    await page.mouse.up();
    const enemyAfter = Number.parseInt(await page.locator("#eht").textContent(), 10);
    assert.ok(enemyAfter < Number.parseInt(enemyBefore, 10), "held attack damages opponent");

    await page.locator("#reset").click();
    assert.equal(await page.locator("#pht").textContent(), "250 / 250 · Energy 100%");
    assert.equal(await page.locator("#eht").textContent(), "250 / 250");
    assert.ok(pageErrors.length === 0, `browser runtime has no uncaught errors: ${pageErrors.join("; ")}`);

  }
  console.log("Elemental Clash browser checks passed: renderer, arena start, flight, shield, fire damage and reset.");
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
