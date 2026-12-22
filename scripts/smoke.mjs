// Opens every page of the built site in Chrome at phone and desktop size. Fails
// on script errors, missing content, missing files or sideways scrolling. Runs
// before each deploy, so a broken build never replaces the published site.
// Set SMOKE_SCREENSHOTS to a folder to keep a picture of each page.
import {createServer} from "node:http";
import {readFile, readdir} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright-core";

const dist = fileURLToPath(new URL("../dist", import.meta.url));
const TYPES = {".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".xml": "application/xml"};
const server = createServer(async (request, response) => {
  // Served from a subfolder, as GitHub Pages does, so root-relative links fail here too.
  const {pathname} = new URL(request.url, "http://localhost");
  const file = path.join(dist, pathname.replace(/^\/news-portal\//, "").replace(/(^|\/)$/, "$1index.html"));
  try {
    if (!pathname.startsWith("/news-portal/")) throw new Error("outside the site");
    const body = await readFile(file);
    response.writeHead(200, {"content-type": TYPES[path.extname(file)] ?? "application/octet-stream"}).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}/news-portal/`;

const pages = (await readdir(dist, {recursive: true})).filter((file) => file.endsWith("index.html")).map((file) => file.replace(/index\.html$/, "").replaceAll("\\", "/")).sort();
const expected = (page) => (page === "" ? [".story h2 a", ".edit del", ".edit ins", ".stands time"]
  : page === "log/" ? [".checks > li", ".verdict"] : [".full h1", ".edit ins", ".prose p .cites a", ".timeline li"]);
const checkedAt = /data-checked="([^"]+)"/.exec(await readFile(path.join(dist, "index.html"), "utf8"))[1];
const screenshots = process.env.SMOKE_SCREENSHOTS;
const problems = [];
const browser = await chromium.launch({channel: "chrome"});

for (const {name, scheme, ...device} of [
  {name: "phone", scheme: "light", viewport: {width: 375, height: 812}, deviceScaleFactor: 2, isMobile: true, hasTouch: true},
  {name: "phone", scheme: "dark", viewport: {width: 375, height: 812}, deviceScaleFactor: 2, isMobile: true, hasTouch: true},
  {name: "desktop", scheme: "light", viewport: {width: 1280, height: 900}},
]) {
  const context = await browser.newContext({...device, colorScheme: scheme});
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(Date.parse(checkedAt) + 3_600_000));
  let where = "";
  page.on("pageerror", (error) => problems.push(`${where}: ${error.message}`));
  page.on("response", (response) => response.status() >= 400 && !response.url().endsWith("favicon.ico") && problems.push(`${where}: ${response.status()} for ${response.url()}`));
  for (const file of pages) {
    where = `${name} ${scheme} /${file}`;
    await page.goto(origin + file, {waitUntil: "load"});
    for (const selector of expected(file)) if (await page.locator(selector).count() === 0) problems.push(`${where}: nothing matches ${selector}`);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (extra > 0) problems.push(`${where}: ${extra}px wider than the screen`);
    const above = await page.evaluate(() => {
      const {top} = document.querySelector("main h1").getBoundingClientRect();
      return [...document.querySelectorAll("main h2")].filter((heading) => heading.getBoundingClientRect().bottom <= top).map((heading) => heading.textContent);
    });
    if (above.length > 0) problems.push(`${where}: "${above[0]}" is laid out above the headline`);
    if (await page.locator(".checked.late").count() > 0) problems.push(`${where}: warns that the check is late when it is not`);
    if (screenshots) await page.screenshot({path: path.join(screenshots, `${name}-${scheme}-${file.replace(/\W+/g, "-").replace(/-$/, "") || "home"}.png`), fullPage: true});
  }
  await context.close();
}

// When the mornings stop, the page must say so.
const late = await browser.newPage();
await late.clock.setFixedTime(new Date(Date.parse(checkedAt) + 4 * 86_400_000));
await late.goto(origin);
if (await late.locator(".checked.late").count() === 0) problems.push("home: no warning four days after the last check");

// A story that moved on since the last visit is pointed out until it is opened.
await late.evaluate(() => localStorage.setItem("stet-seen", JSON.stringify({...JSON.parse(localStorage.getItem("stet-seen")), "rapidus-2nm": "2000-01-01"})));
await late.reload();
if (await late.locator(".fresh:visible").count() !== 1) problems.push("home: a changed story is not pointed out");
await late.goto(`${origin}stories/rapidus-2nm/`);
await late.goto(origin);
if (await late.locator(".fresh:visible").count() !== 0) problems.push("home: a story that was read is still marked as changed");

await browser.close();
server.close();
if (problems.length > 0) {
  console.error(`Browser check failed:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(`Browser check passed: ${pages.length} pages at three settings.`);
