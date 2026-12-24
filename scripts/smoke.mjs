import path from "node:path"; import {fileURLToPath} from "node:url"; import http from "node:http"; import {readFile} from "node:fs/promises"; import playwright from "playwright-core";
const engine = process.env.SMOKE_BROWSER, root = fileURLToPath(new URL("../proto", import.meta.url)), T = {".html": "text/html", ".json": "application/json", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2"};
const s = http.createServer(async (q, r) => { const p = q.url.split("?")[0]; try { const b = await readFile(path.join(root, p === "/" ? "index.html" : p)); r.setHeader("content-type", T[path.extname(p)] ?? "text/html"); r.end(b); } catch { r.statusCode = 404; r.end(); } }).listen(0); await new Promise((d) => s.once("listening", d));
const browser = await playwright[engine].launch();
for (const colorScheme of ["light", "dark"]) {
  const page = await (await browser.newContext({viewport: {width: 390, height: 1500}, deviceScaleFactor: 2, colorScheme})).newPage(); page.on("pageerror", (e) => console.log("PAGE ERROR", e.message)); page.on("console", (m) => m.type() === "error" && console.log("CONSOLE", m.text()));
  await page.goto(`http://localhost:${s.address().port}/`); await page.waitForFunction(() => document.querySelectorAll(".nine .card").length === 9); await page.click("#go"); await page.waitForTimeout(2500);
  const send = async (label, what = page) => { const data = (await what.screenshot({type: "jpeg", quality: 70})).toString("base64"); for (let i = 0; i < data.length; i += 3000) console.log(`PIC ${colorScheme}-${label} ${data.slice(i, i + 3000)}`); };
  await send("page"); await page.click("#slow");
  const tile = page.locator(".tile");
  const freeze = (ms) => page.evaluate((ms) => { for (const a of document.querySelector("#tiles").getAnimations({subtree: true})) { a.pause(); a.currentTime = ms * 4; } }, ms);
  for (const [n, set] of [["mix", 1], ["cotton", 4], ["enamel", 6], ["plastic", 7]]) { await page.click(`#pick button:nth-child(${set})`); await page.waitForTimeout(700); for (let i = 0; i < 3; i++) await tile.nth(i).click(); for (const ms of [450, 560, 900]) { await freeze(ms); await page.waitForTimeout(80); await send(`${n}-${ms}`, page.locator("#tiles")); } await page.waitForTimeout(8200); }
  if (colorScheme === "light") { await page.click("#slow"); await page.click("#go"); console.log("FRAMES", await page.evaluate(() => new Promise((done) => { let n = 0, long = 0, last = performance.now(); const start = last; const f = (t) => { n++; if (t - last > 34) long++; last = t; t - start < 8000 ? requestAnimationFrame(f) : done(JSON.stringify({perSecond: n / 8, long})); }; requestAnimationFrame(f); }))); }
}
await browser.close(); s.close();
