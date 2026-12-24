// Opens the built site in a real browser. Runs before each publish, so a broken
// build never replaces the site.
//   SMOKE_BROWSER      chrome (the default), webkit for Safari's engine, or firefox
//   SMOKE_SCREENSHOTS  a folder to keep a picture of each page in
import {mkdtemp, readFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import playwright from "playwright-core";
import {buildSite} from "../src/build.mjs";
import {busySite, NOW} from "../test/busy-site.mjs";
import {behaviourChecks} from "./smoke/behaviour.mjs";
import {serve} from "./smoke/browser.mjs";
import {checkFiles, pageChecks} from "./smoke/pages.mjs";

process.env.TZ = "UTC"; // as on GitHub, so a check that depends on the clock fails here first
const AT_ONCE = 4;
const TALLEST = 12_000; // browsers refuse to draw a picture of 32,768 pixels, and phones have two per point
const engine = process.env.SMOKE_BROWSER ?? "chrome";
const pictures = process.env.SMOKE_SCREENSHOTS;
const started = Date.now();

const dist = fileURLToPath(new URL("../dist", import.meta.url));
const temporary = await mkdtemp(path.join(tmpdir(), "stet-"));
const content = await buildSite(busySite(), temporary, fileURLToPath(new URL("../test/logos", import.meta.url))); // as readers get it, without what has aged out
const checkedAt = Date.parse(/data-checked="([^"]+)"/.exec(await readFile(path.join(dist, "index.html"), "utf8"))[1]);

const browser = await (engine === "chrome" ? playwright.chromium.launch({channel: "chrome"}) : playwright[engine].launch());
const open = async (name, folder, now) => {
  const shot = async (page, label) => {
    if (!pictures) return;
    const {width, height} = await page.evaluate(() => ({width: innerWidth, height: document.documentElement.scrollHeight}));
    const clip = {x: 0, y: 0, width, height: Math.min(height, TALLEST)};
    await page.screenshot({path: path.join(pictures, `${name}-${label}.png`), fullPage: true, clip});
  };
  return {name, folder, now, browser, shot, ...await serve(folder)};
};
const real = await open("real", dist, checkedAt + 3_600_000);
const busy = {...await open("busy", temporary, NOW), content};

const everyCheck = (expect) => [
  () => checkFiles({...real, expect}),
  ...pageChecks({...real, expect}), ...pageChecks({...busy, expect}), ...behaviourChecks({...busy, expect}),
];
async function problemsOf(number) {
  const found = [];
  const check = everyCheck((ok, message) => ok || found.push(message))[number];
  await check().catch((error) => found.push(`${check.name || "a page"}: ${error.message.split("\n")[0]}`));
  return found;
}
// A slow machine can trip a check by chance, and that must not cost a morning's
// edition. So a check that fails gets a second try. What is really broken fails twice.
const problems = [];
const total = everyCheck(() => {}).length;
const waiting = [...Array(total).keys()];
await Promise.all(Array.from({length: AT_ONCE}, async () => {
  while (waiting.length > 0) {
    const number = waiting.shift();
    const first = await problemsOf(number);
    if (first.length === 0) continue;
    const second = await problemsOf(number);
    problems.push(...second);
    if (second.length === 0) console.log(`Passed only on a second try:\n  ${first.join("\n  ")}`);
  }
}));

await browser.close();
real.close();
busy.close();
await rm(temporary, {recursive: true, force: true});
if (problems.length > 0) {
  console.error(`Browser check failed in ${engine}:\n  ${[...new Set(problems)].join("\n  ")}`);
  process.exit(1);
}
console.log(`Browser check passed in ${engine}: ${total} checks in ${Math.round((Date.now() - started) / 1000)} seconds.`);
