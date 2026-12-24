// Opens every page on a phone, a tablet and a computer, in light and dark, closed
// and with everything open. Nothing may be missing, spill sideways or be unreadable.
import {readdir, readFile} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {ageOf} from "../../src/site/cards.js";
import {PHONE, reader} from "./browser.mjs";

const SETTINGS = {
  "phone-light": {...PHONE, colorScheme: "light"},
  "phone-dark": {...PHONE, colorScheme: "dark"},
  "tablet-light": {viewport: {width: 834, height: 1112}, colorScheme: "light"},
  "desktop-light": {viewport: {width: 1280, height: 900}, colorScheme: "light"},
};
const MUST_HAVE = {
  "": [".sky #advice", ".latest li a[href^='news/#']", ".latest time", ".board h3 a[href^='science/#']", ".board li[data-short]", ".board .age time"],
  "news/": [".topic h2", ".topic .banner", ".block summary time", ".block summary h3", ".block .inside .cites a", ".story p"],
  "science/": [".topic .banner", ".week .pick h4", ".papers .title a", ".papers .who", ".others li a", ".issue a"],
  "weather/": ["h1", "#title", "#retry", ".note[data-level] h2", "#text"],
  "log/": [".checks > li", ".verdict"],
};
const PICKS = 5;
const AXE = await readFile(fileURLToPath(import.meta.resolve("axe-core/axe.min.js")), "utf8");
const AXE_RULES = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"];

// These run in the page.
const sideways = () => document.documentElement.scrollWidth - window.innerWidth;
const offScreen = () => [...document.querySelectorAll(".masthead *, main *")].filter((element) => element.checkVisibility() && !element.closest(".sr") && element.getBoundingClientRect().right > innerWidth + 1).slice(0, 3).map((element) => element.className || element.tagName);
const spilling = () => [...document.querySelectorAll("main :is(h1, h2, h3, h4, p, summary, li, td, a)")].filter((element) => element.checkVisibility() && !element.closest(".sr") && element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1).slice(0, 3).map((element) => `"${element.textContent.trim().slice(0, 40)}"`);
// Short words that the page had to break, because their column got too narrow.
const broken = () => {
  const found = [];
  const texts = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT);
  while (texts.nextNode() && found.length < 3) {
    const {currentNode: text} = texts;
    if (!text.parentElement.checkVisibility() || text.parentElement.closest(".sr")) continue;
    for (const {0: word, index} of text.data.matchAll(/(?<!\p{L})\p{L}{3,11}(?!\p{L})/gu)) {
      const range = document.createRange();
      range.setStart(text, index);
      range.setEnd(text, index + word.length);
      if (new Set([...range.getClientRects()].map(({top}) => Math.round(top))).size > 1) found.push(`"${word}"`);
    }
  }
  return found;
};
function titleOnPicture(element) {
  const image = element.querySelector("img");
  const words = document.createRange();
  words.selectNodeContents(element.querySelector("h1, h2"));
  const frame = image.getBoundingClientRect();
  const box = words.getBoundingClientRect();
  const scale = image.naturalWidth / frame.width;
  const canvas = Object.assign(document.createElement("canvas"), {width: Math.ceil(box.width * scale), height: Math.ceil(box.height * scale)});
  const context = canvas.getContext("2d");
  context.drawImage(image, (frame.left - box.left) * scale, (frame.top - box.top) * scale);
  const {data} = context.getImageData(0, 0, canvas.width, canvas.height);
  const linear = (value) => (value / 255 <= .04045 ? value / 255 / 12.92 : ((value / 255 + .055) / 1.055) ** 2.4);
  let brightest = 0;
  for (let i = 0; i < data.length; i += 4) brightest = Math.max(brightest, .2126 * linear(data[i]) + .7152 * linear(data[i + 1]) + .0722 * linear(data[i + 2]));
  return {title: words.toString(), contrast: 1.05 / (brightest + .05), fits: box.right <= frame.right && box.height <= frame.height};
}

export async function checkFiles({folder, expect}) {
  const files = (await readdir(folder, {recursive: true})).filter((file) => /\.(html|js)$/.test(file));
  expect(files.filter((file) => file.endsWith(".html")).length === Object.keys(MUST_HAVE).length, `built ${files.length} pages and scripts, not the ones the checks know`);
  for (const file of files) {
    const loose = (await readFile(path.join(folder, file), "utf8")).match(/[\w./-]+\.(?:css|js)"/g);
    expect(!loose, `${file}: loads ${loose?.join(", ")} without a version, so browsers may mix old and new`);
  }
}

async function checkPage(session, file, name, {expect, shot}) {
  const where = `${name} /${file}`;
  const {page} = session;
  for (const selector of MUST_HAVE[file]) expect(await page.locator(selector).count() > 0, `${where}: nothing matches ${selector}`);
  expect(await page.evaluate(sideways) <= 0, `${where}: wider than the screen`);
  const spilled = await page.evaluate(spilling);
  expect(spilled.length === 0, `${where}: ${spilled.join(", ")} is wider than its place`);
  expect(await session.count(".checked.late") === 0, `${where}: warns that the check is late when it is not`);
  for (const banner of await page.locator(".banner").all()) {
    await banner.scrollIntoViewIfNeeded(); // some load only when they are near
    expect(await banner.evaluate((image) => image.decode().then(() => image.naturalWidth > 0, () => false)), `${where}: the picture "${await banner.getAttribute("alt")}" does not load`);
  }
  // White letters on a picture need a dark part of it behind them, all the way along.
  for (const header of await page.locator(".titled").all()) {
    const {title, contrast, fits} = await header.evaluate(titleOnPicture);
    expect(fits, `${where}: the title "${title}" does not fit on its picture`);
    expect(contrast >= 4.5, `${where}: "${title}" is hard to read on its picture (contrast ${contrast.toFixed(1)})`);
  }
  await page.evaluate(() => scrollTo(0, 0));
  await shot(page, `${name}-${file.replace("/", "") || "today"}`);
  // Some readers set their text much larger, on a phone up to twice the size.
  await page.evaluate((size) => { document.documentElement.style.fontSize = size; }, name.startsWith("phone") ? "200%" : "150%");
  const large = [...await page.evaluate(offScreen), ...await page.evaluate(spilling)];
  expect(large.length === 0, `${where}: with large text, ${large.join(", ")} does not fit`);
  const parts = await page.evaluate(broken);
  expect(parts.length === 0, `${where}: with large text, ${parts.join(", ")} is broken over two lines`);
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
}

// Contrast, names, headings, order: what someone needs who cannot see the page well
// or uses it by voice or keyboard. With everything open, so nothing is skipped.
async function checkAccess(session, file, name, {expect}) {
  const {page} = session;
  await page.evaluate(() => document.querySelectorAll("details").forEach((details) => { details.open = true; }));
  await page.evaluate(AXE);
  const problems = await page.evaluate(async (rules) => (await window.axe.run(document, {runOnly: rules, resultTypes: ["violations"]})).violations.map(({help, nodes}) => `${help} (${nodes[0].target.join(" ")})`), AXE_RULES);
  for (const problem of problems) expect(false, `${name} /${file}: ${problem}`);
}

// How many lamps are lit on each board, counted on the glass itself: a board can believe
// that it shows something and be dark. A lit lamp is much redder than a dark one.
export const litBoards = () => [...document.querySelectorAll(".board .rows canvas")].map((canvas) => {
  if (canvas.width === 0) return 0;
  const {data} = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
  let lit = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i] > 200) lit++;
  return lit;
});
export const LIT = 1500; // points, for five short headlines on the coarsest screen

async function checkFront(session, name, {expect}) {
  const where = `${name} /`;
  const {page} = session;
  const boards = await page.evaluate(litBoards);
  expect(boards.length > 1 && boards.every((lit) => lit > LIT), `${where}: a board is dark (${boards.join(", ")} points are lit)`);
  expect(await page.locator(".board").evaluateAll((all) => all.every((board) => board.querySelectorAll("li").length === 5)), `${where}: a board does not have five papers`);
  const {tops, bottoms} = await page.locator(".board").evaluateAll((all) => ({tops: all.map((board) => Math.round(board.getBoundingClientRect().top)), bottoms: all.map((board) => Math.round(board.getBoundingClientRect().bottom))}));
  if (name.startsWith("desktop")) expect(tops[0] === tops[1], `${where}: the boards are not side by side (${tops.join(", ")})`);
  else expect(tops[1] >= bottoms[0], `${where}: the boards lie on each other`);
}

async function checkSections(session, file, name, {expect, shot}) {
  const where = `${name} /${file}`;
  const {page} = session;
  expect(await page.locator(":is(.block, .model)[open]").count() === 0, `${where}: a block is open before anyone opened it`);
  const tops = await page.locator(".topic").evaluateAll((topics) => topics.map((topic) => Math.round(topic.getBoundingClientRect().top)));
  if (name.startsWith("desktop") && tops.length > 1) expect(tops[0] === tops[1], `${where}: the sections are not side by side (${tops.join(", ")})`);
  for (const topic of await page.locator(".topic").all()) {
    const id = await topic.getAttribute("id");
    const list = await topic.locator(".launch").count() > 0;
    const rows = await topic.locator(".model").count(); // a tile for each lab: this reader wants less motion, so every model's card is in sight
    if (rows > 0) {
      const tiles = await topic.locator(".model").evaluateAll((all) => all.map((tile) => ({days: [...tile.querySelectorAll("[data-since]")].map((count) => count.checkVisibility() && count.textContent), lines: [...tile.querySelectorAll("summary strong")].map((line) => line.getClientRects().length > 1 ? 99 : line.getBoundingClientRect().height)})));
      expect(tiles.every(({days}) => days.length > 0 && days.every((count) => /^\d+$/.test(count))), `${where}: ${id} has a model out of sight, or without a number of days`);
      const cards = await topic.locator(".card").evaluateAll((all) => all.map((card) => ({days: Number(card.querySelector("[data-since]").textContent), age: card.dataset.age, hidden: getComputedStyle(card).opacity !== "1", cut: card.scrollWidth > card.clientWidth})));
      expect(cards.length > 0 && cards.every(({days, age, hidden, cut}) => age === ageOf(days) && !hidden && !cut), `${where}: a card of ${id} is hidden, cut off or of the wrong age (${cards.map(({days, age}) => `${days} ${age}`).join(", ")})`);
      expect(tiles.every(({lines}) => lines.every((height) => height < 60)), `${where}: ${id} has a name on three lines (${tiles.map(({lines}) => lines.map(Math.round).join("+")).join(", ")})`);
      expect(await topic.locator(".logo").evaluateAll((all) => all.every((logo) => logo.naturalWidth > 0)), `${where}: a logo does not load`);
      continue;
    }
    const total = await topic.locator(".block, .launch").count();
    const visible = () => topic.locator(":is(.block, .launch):visible").count();
    const shown = file === "news/" ? Math.min(total, list ? 5 : 3) : total; // every week of papers is in sight
    expect(await visible() === shown, `${where}: ${id} shows ${await visible()} of ${total} blocks before "Show more", not ${shown}`);
    if (!list) expect(total <= (file === "news/" ? 10 : 3), `${where}: ${id} holds ${total} blocks, so old ones do not leave`);
    if (file === "science/") expect(await topic.locator(".week h4:visible").count() >= PICKS, `${where}: ${id} shows fewer than five picks without a tap`);
    if (total === shown) continue;
    await topic.locator(".more > summary").click();
    expect(await visible() === total, `${where}: "Show more" does not show every block of ${id}`);
  }
  await page.evaluate(() => document.querySelectorAll("details").forEach((details) => { details.open = true; }));
  expect(await page.evaluate(sideways) <= 0, `${where}: wider than the screen with everything open`);
  await shot(page, `${name}-${file.replace("/", "") || "today"}-open`);
  const crowded = await page.locator(".papers").evaluateAll((lists) => Math.max(0, ...lists.map((list) => list.children.length)));
  expect(crowded <= PICKS, `${where}: a week shows ${crowded} picks`);
}

export const pageChecks = (site) => Object.entries(SETTINGS).map(([name, settings]) => async () => {
  const session = await reader(site, `${site.name} ${name}`, {...settings, reducedMotion: "reduce"});
  await session.at(site.now);
  session.calm(site.now);
  for (const file of Object.keys(MUST_HAVE)) {
    await session.open(file);
    await checkPage(session, file, name, site);
    if (file === "") await checkFront(session, name, site);
    if (file === "news/" || file === "science/") await checkSections(session, file, name, site);
    if (settings.isMobile) await checkAccess(session, file, name, site);
  }
  await session.close();
});
