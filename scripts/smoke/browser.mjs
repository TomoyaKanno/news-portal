// Serves the built site and opens pages the way a reader would, with a clock and a
// weather service that do what the test says.
import {readFile} from "node:fs/promises";
import {createServer} from "node:http";
import path from "node:path";
import {ABROAD, QUIET} from "../../test/weather-fixture.mjs";

const TYPES = {".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".avif": "image/avif", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json", ".xml": "application/xml"};
const PREFIX = "/news-portal/"; // a subfolder, as on GitHub Pages, so root-relative links fail here too

export async function serve(folder) {
  let edition = 0;
  const server = createServer(async (request, response) => {
    const {pathname} = new URL(request.url, "http://localhost");
    try {
      if (!pathname.startsWith(PREFIX)) throw new Error("outside the site");
      const file = path.join(folder, pathname.slice(PREFIX.length).replace(/(^|\/)$/, "$1index.html"));
      let body = await readFile(file);
      if (edition > 0 && file.endsWith(".html")) body = String(body).replace('data-edition="', `data-edition="${edition}-`);
      response.writeHead(200, {"content-type": TYPES[path.extname(file)] ?? "application/octet-stream"}).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {origin: `http://127.0.0.1:${server.address().port}${PREFIX}`, close: () => server.close(), publish: () => { edition += 1; }};
}

export const alert = (event, now) => ({properties: {event, status: "Actual", severity: "Severe", description: "Test.", expires: new Date(now + 7_200_000).toISOString()}});
export const iso = (time) => new Date(time).toISOString();

export const PHONE = {viewport: {width: 375, height: 812}, deviceScaleFactor: 2, isMobile: true, hasTouch: true};

// A reader with their own memory. `at` sets the time, `weather` what the service says
// (null for an outage, or for one part of it). Tests never meet the real service: they must not fail because
// of an outage, or pass because today happens to be calm.
export async function reader({browser, origin, expect}, name, settings = {}) {
  const {isMobile, ...common} = settings;
  const mobile = isMobile && browser.browserType().name() !== "firefox" ? {isMobile} : {}; // Firefox has no such mode
  const context = await browser.newContext({timezoneId: "America/New_York", ...common, ...mobile});
  const page = await context.newPage();
  let answers = null;
  let place = name;
  await page.route("https://api.weather.gov/**", (route) => {
    const url = route.request().url();
    const kind = ["points", "alerts", "hourly"].find((part) => url.includes(`/${part}`)) ?? "forecast";
    if (!answers?.[kind]) return route.fulfill({status: 503, body: "{}", headers: {"access-control-allow-origin": "*"}});
    return route.fulfill({json: answers[kind], headers: {"access-control-allow-origin": "*"}});
  });
  await page.route("https://api.open-meteo.com/**", (route) => route.fulfill({...(answers?.abroad === null ? {status: 503, body: "{}"} : {json: ABROAD}), headers: {"access-control-allow-origin": "*"}}));
  page.on("pageerror", (error) => expect(false, `${place}: ${error.message}`));
  page.on("console", (message) => {
    const text = message.text();
    // To take a picture in WebKit, Playwright itself adds an empty style to the page.
    if (browser.browserType().name() === "webkit" && text.startsWith("Refused to apply a stylesheet")) return;
    expect(!/Content Security Policy|violates/i.test(text), `${place}: ${text}`);
  });
  page.on("response", (response) => response.status() >= 400 && !/api\.weather\.gov|api\.open-meteo\.com/.test(response.url()) && !response.url().endsWith("favicon.ico") && expect(false, `${place}: ${response.status()} for ${response.url()}`));
  const self = {
    page,
    count: (selector) => page.locator(`${selector}:visible`).count(),
    at: (time) => page.clock.setFixedTime(new Date(time)),
    weather: (next) => { answers = next; },
    calm: (time, alerts = [], more = {}) => { answers = {...QUIET(iso(time)), alerts: {features: alerts}, ...more}; },
    async open(file) {
      place = `${name} /${file}`;
      await page.goto("about:blank"); // so that a link within the same page loads it again
      await page.goto(origin + file, {waitUntil: "load"});
      await page.evaluate(() => document.fonts.ready.then(() => null));
      return self;
    },
    forget: (ids, shown = "{}") => page.evaluate(([names, days]) => {
      localStorage.setItem("stet-seen-blocks", JSON.stringify(JSON.parse(localStorage.getItem("stet-seen-blocks")).filter((id) => !names.includes(id))));
      localStorage.setItem("stet-shown", days);
    }, [ids, shown]),
    close: () => context.close(),
  };
  return self;
}
