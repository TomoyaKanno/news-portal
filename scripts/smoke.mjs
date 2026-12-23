// Opens every page of the built site in Chrome at phone and desktop size. Fails
// on script errors, missing content, missing files or sideways scrolling. Runs
// before each deploy, so a broken build never replaces the published site.
// Set SMOKE_SCREENSHOTS to a folder to keep a picture of each page.
import {createServer} from "node:http";
import {readFile, readdir} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright-core";
import {QUIET, SNOWY} from "../test/weather-fixture.mjs";

const dist = fileURLToPath(new URL("../dist", import.meta.url));
const TYPES = {".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json", ".xml": "application/xml"};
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
const expected = (page) => (page === "science/" ? ["#nature .week .pick h4", "#science .week .pick h4", "#cell .week .pick h4", ".papers .title a", ".papers .who", ".others li a", ".issue a", "#nature .banner", "#science .banner", "#cell .banner"] : page === "weather/" ? ["#title", "#retry", ".note[data-level] h2", "#text"] : page === "log/" ? [".checks > li", ".verdict"] : [".topic h2", ".topic .banner", ".block summary time", ".block summary h3", ".block .inside .cites a"]);
const checkedAt = /data-checked="([^"]+)"/.exec(await readFile(path.join(dist, "index.html"), "utf8"))[1];
const screenshots = process.env.SMOKE_SCREENSHOTS;
const problems = [];

// Every script and style must carry its version, or browsers mix old and new.
for (const file of ["index.html", "science/index.html", "log/index.html", "weather/index.html", "weather-page.js", "site.js"]) {
  const loose = (await readFile(path.join(dist, file), "utf8")).match(/[\w./-]+\.(?:css|js)"/g);
  if (loose) problems.push(`${file}: loads ${loose.join(", ")} without a version`);
}
const browser = await chromium.launch({channel: "chrome"});

// The weather page never meets the real service here: a test must not fail
// because of an outage, or pass because today happens to be calm.
const serveWeather = (page, answers) => page.route("https://api.weather.gov/**", (route) => {
  const url = route.request().url();
  if (!answers) return route.fulfill({status: 503, body: "{}"});
  const name = url.includes("/points/") ? "points" : url.includes("/alerts/") ? "alerts" : url.includes("/hourly") ? "hourly" : "forecast";
  return route.fulfill({json: answers[name], headers: {"access-control-allow-origin": "*"}});
});

for (const {name, scheme, ...device} of [
  {name: "phone", scheme: "light", viewport: {width: 375, height: 812}, deviceScaleFactor: 2, isMobile: true, hasTouch: true},
  {name: "phone", scheme: "dark", viewport: {width: 375, height: 812}, deviceScaleFactor: 2, isMobile: true, hasTouch: true},
  {name: "tablet", scheme: "light", viewport: {width: 834, height: 1112}},
  {name: "desktop", scheme: "light", viewport: {width: 1280, height: 900}},
]) {
  const context = await browser.newContext({...device, colorScheme: scheme, reducedMotion: "reduce"});
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(Date.parse(checkedAt) + 3_600_000));
  await serveWeather(page, QUIET());
  let where = "";
  page.on("pageerror", (error) => problems.push(`${where}: ${error.message}`));
  page.on("response", (response) => response.status() >= 400 && !response.url().endsWith("favicon.ico") && problems.push(`${where}: ${response.status()} for ${response.url()}`));
  for (const file of pages) {
    where = `${name} ${scheme} /${file}`;
    await page.goto(origin + file, {waitUntil: "load"});
    for (const selector of expected(file)) if (await page.locator(selector).count() === 0) problems.push(`${where}: nothing matches ${selector}`);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (extra > 0) problems.push(`${where}: ${extra}px wider than the screen`);
    // Some readers set their text half as large again.
    const large = await page.evaluate(() => {
      document.documentElement.style.fontSize = "150%";
      const wide = [...document.querySelectorAll(".masthead, .masthead *, main *")].filter((element) => element.checkVisibility() && !element.closest(".sr") && element.getBoundingClientRect().right > innerWidth + 1);
      document.documentElement.style.fontSize = "";
      return wide.slice(0, 3).map((element) => element.className || element.tagName);
    });
    if (large.length > 0) problems.push(`${where}: with large text, ${large.join(", ")} runs off the screen`);
    if (await page.locator(".checked.late").count() > 0) problems.push(`${where}: warns that the check is late when it is not`);
    // A section's picture is part of its heading, and on the science page all of it.
    for (const banner of await page.locator(".banner").all()) {
      await banner.scrollIntoViewIfNeeded();
      const loaded = await banner.evaluate((image) => image.decode().then(() => image.naturalWidth > 0, () => false));
      if (!loaded) problems.push(`${where}: the ${await banner.getAttribute("alt")} header does not load`);
    }
    // White letters on a picture need a dark part of it behind them, all the way along.
    for (const header of await page.locator(".titled").all()) {
      const {title, contrast, overflow} = await header.evaluate((element) => {
        const image = element.querySelector("img"), words = document.createRange();
        words.selectNodeContents(element.querySelector("h1, h2"));
        const frame = image.getBoundingClientRect(), box = words.getBoundingClientRect(), scale = image.naturalWidth / frame.width;
        const canvas = Object.assign(document.createElement("canvas"), {width: Math.ceil(box.width * scale), height: Math.ceil(box.height * scale)});
        const context = canvas.getContext("2d");
        context.drawImage(image, (frame.left - box.left) * scale, (frame.top - box.top) * scale);
        const {data} = context.getImageData(0, 0, canvas.width, canvas.height);
        const linear = (value) => (value / 255 <= .04045 ? value / 255 / 12.92 : ((value / 255 + .055) / 1.055) ** 2.4);
        let brightest = 0;
        for (let i = 0; i < data.length; i += 4) brightest = Math.max(brightest, .2126 * linear(data[i]) + .7152 * linear(data[i + 1]) + .0722 * linear(data[i + 2]));
        return {title: words.toString(), contrast: 1.05 / (brightest + .05), overflow: box.right > frame.right || box.height > frame.height};
      });
      if (overflow) problems.push(`${where}: the title "${title}" does not fit on its picture`);
      if (contrast < 4.5) problems.push(`${where}: "${title}" is hard to read on its picture (contrast ${contrast.toFixed(1)})`);
      if (process.env.SMOKE_VERBOSE) console.log(where, title, contrast.toFixed(2));
    }
    await page.evaluate(() => scrollTo(0, 0));
    const shot = async (label) => screenshots && page.screenshot({path: path.join(screenshots, `${name}-${scheme}-${label}.png`), fullPage: true});
    await shot(file.replace(/\W+/g, "") || "home");
    if (file !== "" && file !== "science/") continue;
    const label = file === "" ? "home" : "science";
    const tops = await page.locator(".topic").evaluateAll((topics) => topics.map((topic) => Math.round(topic.getBoundingClientRect().top)));
    if (name === "desktop" && new Set(tops).size > 1) problems.push(`${where}: the sections are not side by side (${tops.join(", ")})`);
    if (await page.locator(".block[open]").count() > 0) problems.push(`${where}: a block is open before anyone opened it`);
    for (const topic of await page.locator(".topic").all()) {
      const total = await topic.locator(".block").count();
      const visible = await topic.locator(".block:visible").count();
      const shown = file === "science/" ? 2 : 3;
      if (file === "science/" && await topic.locator(".week h4:visible").count() < 5) problems.push(`${where}: ${await topic.getAttribute("id")} shows fewer than five picks without a tap`);
      if (visible !== Math.min(total, shown)) problems.push(`${where}: ${await topic.getAttribute("id")} shows ${visible} of ${total} blocks before "Show more"`);
      if (total <= shown) continue;
      await topic.locator(".more > summary").click();
      if (await topic.locator(".block:visible").count() !== total) problems.push(`${where}: "Show more" does not show every block of ${await topic.getAttribute("id")}`);
    }
    await shot(`${label}-more`);
    await page.evaluate(() => document.querySelectorAll(".block, .pick").forEach((block) => { block.open = true; }));
    if (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) > 0) problems.push(`${where}: wider than the screen with every block open`);
    await shot(`${label}-open`);
    // The page promises five picks at most, and that the rest are only titles behind one more tap.
    const crowded = await page.evaluate(() => [...document.querySelectorAll(".block, .week")].filter((block) => block.querySelectorAll(".papers > li").length > 5 || block.querySelector(".others[open]")).map((block) => block.id));
    if (crowded.length > 0) problems.push(`${where}: ${crowded.join(", ")} shows more than its picks`);
  }
  for (const [label, now, answers, wanted] of [
    ["snowy", "2027-01-12T11:20:00-05:00", SNOWY(), {title: "Today", warnings: 1}],
    ["evening", "2027-01-12T20:10:00-05:00", SNOWY("2027-01-12T20:10:00-05:00"), {title: "Tonight", warnings: 1}],
    ["quiet", "2027-01-12T11:20:00-05:00", QUIET(), {title: "Today", warnings: 0}],
  ]) {
    where = `${name} ${scheme} weather, ${label}`;
    await page.unroute("https://api.weather.gov/**");
    await serveWeather(page, answers);
    await page.clock.setFixedTime(new Date(now));
    await page.goto(`${origin}weather/`);
    await page.waitForSelector('[data-state="ready"]', {timeout: 10_000}).catch(() => problems.push(`${where}: the forecast never appears`));
    const found = {title: await page.locator("#title").textContent(), warnings: await page.locator(".warning").count()};
    if (JSON.stringify(found) !== JSON.stringify(wanted)) problems.push(`${where}: expected ${JSON.stringify(wanted)}, found ${JSON.stringify(found)}`);
    if (await page.locator("#hours td").count() !== (label === "quiet" ? 14 : 21)) problems.push(`${where}: the hours are incomplete`);
    if (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) > 0) problems.push(`${where}: wider than the screen`);
    if (screenshots) await page.screenshot({path: path.join(screenshots, `${name}-${scheme}-weather-${label}.png`), fullPage: true});
  }
  await context.close();
}

// The note follows the day it was written for. Each level is drawn from the real
// page with only its level changed, so the pictures show all three.
{
  const written = JSON.parse(await readFile(new URL("../weather/note.json", import.meta.url), "utf8"));
  const at = Date.parse(written.written_at) + 3_600_000;
  const page = await browser.newPage({viewport: {width: 375, height: 812}, deviceScaleFactor: 2});
  const open = async (time, alerts) => {
    await page.unroute("https://api.weather.gov/**");
    const answers = QUIET(new Date(time).toISOString());
    await serveWeather(page, {...answers, alerts: {features: alerts.map((event) => ({properties: {event, status: "Actual", severity: "Severe", description: "Test.", expires: new Date(time + 7_200_000).toISOString()}}))}});
    await page.clock.setFixedTime(new Date(time));
    await page.goto(`${origin}weather/`);
    await page.waitForSelector('[data-state="ready"]', {timeout: 10_000});
    return page.locator("#note").getAttribute("data-level");
  };
  if (await open(at, written.official_warnings) !== written.level) problems.push("weather note: loses its level on the day it was written");
  if (await open(at, [...written.official_warnings, "Made-up Warning"]) !== "none") problems.push("weather note: keeps its color when a newer warning is out");
  if (screenshots) await page.screenshot({path: path.join(screenshots, "note-overtaken.png")});
  if (await open(at + 40 * 3_600_000, []) !== "none" || await page.locator("#text").count() !== 0) problems.push("weather note: yesterday's advice is still shown");
  for (const scheme of ["light", "dark"]) {
    await page.emulateMedia({colorScheme: scheme});
    for (const [level, label] of [["green", "All clear"], ["yellow", "Plan around it"], ["red", "Be careful"]]) {
      await open(at, []);
      await page.evaluate(([to, words]) => { document.getElementById("note").dataset.level = to; document.getElementById("level").textContent = words; }, [level, label]);
      if (screenshots) await page.locator("#note").screenshot({path: path.join(screenshots, `note-${scheme}-${level}.png`)});
    }
  }
  await page.close();
}

// When the service is down the page says so, and recovers when asked.
const outage = await browser.newPage();
await serveWeather(outage, null);
await outage.goto(`${origin}weather/`);
await outage.waitForSelector('[data-state="failed"] .failed', {timeout: 20_000}).catch(() => problems.push("weather: an outage is not explained"));
if (screenshots) await outage.screenshot({path: path.join(screenshots, "desktop-light-weather-outage.png")});
await outage.unroute("https://api.weather.gov/**");
await serveWeather(outage, QUIET(new Date().toISOString()));
await outage.locator("#retry").click();
await outage.waitForSelector('[data-state="ready"]', {timeout: 10_000}).catch(() => problems.push("weather: does not recover after an outage"));
await outage.close();

// When the mornings stop, the page must say so.
const late = await browser.newPage();
await late.clock.setFixedTime(new Date(Date.parse(checkedAt) + 4 * 86_400_000));
await late.goto(origin);
if (await late.locator(".checked.late").count() === 0) problems.push("home: no warning four days after the last check");

// A block added since the last visit is marked as new until it is opened, and a
// link to a block opens it.
const newest = await late.locator(".block").first().getAttribute("id");
await late.evaluate((id) => localStorage.setItem("stet-seen-blocks", JSON.stringify(JSON.parse(localStorage.getItem("stet-seen-blocks")).filter((item) => item !== id))), newest);
await late.reload();
if (await late.locator(".fresh:visible").count() !== 1) problems.push("home: a new block is not marked");
await late.locator(".block summary").first().click();
await late.waitForFunction((id) => JSON.parse(localStorage.getItem("stet-seen-blocks")).includes(id), newest, {timeout: 5000}).catch(() => problems.push("home: opening a block is not remembered"));
await late.reload();
if (await late.locator(".fresh:visible").count() !== 0) problems.push("home: a block that was read is still marked as new");
await late.goto("about:blank");
await late.goto(`${origin}#${newest}`);
if (await late.locator(".block[open]").count() !== 1) problems.push("home: a link to a block does not open it");
const oldest = await late.locator(".more .block").last().getAttribute("id").catch(() => null);
if (oldest) {
  await late.goto("about:blank");
  await late.goto(`${origin}#${oldest}`);
  if (await late.locator(`[id="${oldest}"][open]:visible`).count() !== 1) problems.push('home: a link to an older block does not open it behind "Show more"');
  const at = await late.locator(`[id="${oldest}"]`).evaluate((block) => ({top: block.getBoundingClientRect().top, end: scrollY + innerHeight >= document.documentElement.scrollHeight - 2}));
  if (Math.abs(at.top) > 20 && !at.end) problems.push(`home: a link to an older block lands ${Math.round(at.top)}px away from it`);
}

// A pick added since the last visit is marked for one visit, in the week that is
// always open and in one that is closed. Reading one page never changes what is
// new on the other.
await late.goto(`${origin}science/`);
const forget = (selector) => late.evaluate((css) => {
  const {mark} = document.querySelector(css).dataset;
  localStorage.setItem("stet-seen-blocks", JSON.stringify(JSON.parse(localStorage.getItem("stet-seen-blocks")).filter((item) => item !== mark)));
}, selector);
await forget(".week .pick");
await late.reload();
if (await late.locator(".fresh:visible").count() !== 1) problems.push("science: a new pick this week is not marked");
await late.reload();
if (await late.locator(".fresh:visible").count() !== 0) problems.push("science: a pick that was seen is still marked as new");
await forget(".block .pick");
await late.reload();
if (await late.locator(".block > summary .fresh:visible").count() !== 1) problems.push("science: an older week with a new pick is not marked");
await late.goto(origin);
if (await late.locator(".fresh:visible").count() !== 0) problems.push("home: visiting the science page changed what is new here");

// A headline that was on screen stops being new the day after, opened or not.
const browserForgets = (id) => late.evaluate((name) => {
  localStorage.setItem("stet-seen-blocks", JSON.stringify(JSON.parse(localStorage.getItem("stet-seen-blocks")).filter((item) => item !== name)));
  localStorage.setItem("stet-shown", "{}");
}, id);
const tabs = async (page) => late.goto(`${origin}${page}`).then(() => late.locator("header .dot:visible").count());
await browserForgets(newest);
if (await tabs("science/") !== 1) problems.push("science: the News tab has no dot when a block is new");
if (await tabs("weather/") !== 1) problems.push("weather: the News tab has no dot when a block is new");
await late.goto(origin);
if (await late.locator(".fresh:visible").count() !== 1) problems.push("home: the new block is not marked on the first look");
if (await tabs("science/") !== 0) problems.push("science: the News tab keeps its dot after the headline was seen");
if (oldest) {
  await browserForgets(oldest);
  await late.goto(origin);
  if (await late.locator(".more > summary .fresh:visible").count() !== 1) problems.push('home: "Show more" does not say that something behind it is new');
  if (await tabs("science/") !== 0) problems.push('science: the News tab keeps its dot for a block behind "Show more"');
}
await late.clock.setFixedTime(new Date(Date.parse(checkedAt) + 5 * 86_400_000));
await late.goto(origin);
if (await late.locator(".fresh:visible").count() !== 0) problems.push("home: a headline seen yesterday is still marked as new");
const pick = await late.evaluate(() => JSON.parse(localStorage.getItem("stet-seen-blocks")).find((id) => document.querySelector('a[data-holds^="10."]').dataset.holds.split(" ").includes(id)));
await browserForgets(pick);
if (await tabs("") !== 1) problems.push("home: the Science tab has no dot when a pick is new");
await tabs("science/");
if (await tabs("") !== 0) problems.push("home: the Science tab keeps its dot after a visit");
{
  const stranger = await browser.newPage();
  await stranger.goto(origin);
  if (await stranger.locator(".dot:visible").count() !== 0) problems.push("home: a first visit shows a dot for a page never opened");
  await stranger.close();
}

// The weather note's first sentence on the news page: on a day that calls for it,
// until it is read, never when it is old, and never over a newer warning.
{
  const written = JSON.parse(await readFile(new URL("../weather/note.json", import.meta.url), "utf8"));
  const at = Date.parse(written.written_at) + 3_600_000;
  const page = await browser.newPage({viewport: {width: 375, height: 812}, deviceScaleFactor: 2});
  const level = async (time, alerts) => {
    await page.unroute("https://api.weather.gov/**");
    await serveWeather(page, {...QUIET(new Date(time).toISOString()), alerts: {features: alerts.map((event) => ({properties: {event, status: "Actual", severity: "Severe", description: "Test.", expires: new Date(time + 7_200_000).toISOString()}}))}});
    await page.clock.setFixedTime(new Date(time));
    await page.goto(origin, {waitUntil: "networkidle"});
    return await page.locator(".heads-up:visible").count() === 0 ? "hidden" : page.locator(".heads-up").getAttribute("data-level");
  };
  const wanted = written.level === "green" ? "hidden" : written.level;
  if (await level(at, written.official_warnings) !== wanted) problems.push("home: the weather note is not shown on the day it was written");
  if (screenshots) await page.screenshot({path: path.join(screenshots, "home-heads-up.png")});
  if (wanted !== "hidden" && await level(at, ["Made-up Warning"]) !== "none") problems.push("home: the weather note is shown over a newer warning");
  if (await level(at + 40 * 3_600_000, []) !== "hidden") problems.push("home: yesterday's weather note is still shown");
  await level(at, written.official_warnings);
  await page.goto(`${origin}weather/`, {waitUntil: "networkidle"});
  if (await level(at, written.official_warnings) !== "hidden") problems.push("home: the weather note is repeated after it was read");
  await page.close();
}

// "Coming up" shows the next date only, moves on when it has passed, and then goes.
{
  const topics = (await readdir(new URL("../topics", import.meta.url), {withFileTypes: true})).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  const page = await browser.newPage();
  for (const id of topics) {
    const {coming_up: ahead} = JSON.parse(await readFile(new URL(`../topics/${id}/now.json`, import.meta.url), "utf8"));
    for (const day of [...ahead.map(({until}) => until), "2099-01-01"]) {
      await page.clock.setFixedTime(new Date(`${day}T12:00:00-05:00`));
      await page.goto(origin);
      const shown = await page.locator(`#${id} .ahead:visible`).evaluateAll((lines) => lines.map((line) => line.dataset.until));
      const wanted = ahead.map(({until}) => until).filter((until) => until >= day).slice(0, 1);
      if (shown.join() !== wanted.join()) problems.push(`home: on ${day}, ${id} shows "${shown.join()}" as coming up, not "${wanted.join()}"`);
    }
  }
  await page.close();
}

// The two layouts. The lead story opens the first pick of each week, and the
// choice is still there on the next visit.
for (const scheme of ["light", "dark"]) {
  const science = await browser.newPage({viewport: {width: 375, height: 812}, deviceScaleFactor: 2, colorScheme: scheme});
  await science.goto(`${origin}science/`);
  const open = () => science.locator(".week .pick[open]").count();
  const weeks = await science.locator(".week").count();
  if (await open() !== 0) problems.push("science: five lines starts with a paper open");
  await science.getByRole("button", {name: "Lead story"}).click();
  if (await open() !== weeks) problems.push("science: the lead story does not open");
  await science.reload();
  if (await open() !== weeks || await science.locator('.views [aria-pressed="true"]').textContent() !== "Lead story") problems.push("science: the chosen layout is not remembered");
  if (await science.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) > 0) problems.push("science: the lead story is wider than the screen");
  if (screenshots) await science.screenshot({path: path.join(screenshots, `science-lead-${scheme}.png`), fullPage: true});
  await science.getByRole("button", {name: "Five lines"}).click();
  if (await open() !== 0) problems.push("science: going back to five lines leaves a paper open");
  await science.close();
}

await browser.close();
server.close();
if (problems.length > 0) {
  console.error(`Browser check failed:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(`Browser check passed: ${pages.length} pages at four settings.`);
