// Checks all content, then writes the whole site to dist/.
import {createHash} from "node:crypto";
import {copyFile, mkdir, readFile, rm, writeFile} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {loadContent} from "../src/content.mjs";
import {JOURNAL_NAMES} from "../src/papers.mjs";
import {feed, homePage, logPage, sciencePage, weatherPage} from "../src/render.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = path.join(root, "dist");
const siteUrl = process.env.SITE_URL ?? "https://tomoyakanno.github.io/news-portal/";

const {topics, science, log, note} = await loadContent(root);
// The news page is only as fresh as the topic that was checked longest ago.
const checkedAt = topics.map((topic) => topic.checkedAt).sort((a, b) => Date.parse(a) - Date.parse(b))[0];
// Each picture's address changes with its contents, so a new one shows at once.
const pictures = [...JOURNAL_NAMES, "Philadelphia", ...topics.filter((topic) => topic.brief.picture).map((topic) => topic.id)];
const art = Object.fromEntries(await Promise.all(pictures.map(async (name) => {
  const file = `${name.toLowerCase()}.webp`;
  return [name, `art/${file}?v=${createHash("sha256").update(await readFile(path.join(root, "src/art", file))).digest("hex").slice(0, 10)}`];
})));
const site = {topics, science, log, note, checkedAt, art};

// Browsers keep files for ten minutes. A stamp that changes with their contents
// means a page never runs with a mix of old and new ones.
const ASSETS = ["site.css", "nav.js", "site.js", "weather.js", "weather-page.js"];
const assets = Object.fromEntries(await Promise.all(ASSETS.map(async (file) => [file, await readFile(path.join(root, "src", file), "utf8")])));
const stamp = createHash("sha256").update(Object.values(assets).join("\0")).digest("hex").slice(0, 10);
const stamped = (text) => ASSETS.reduce((result, file) => result.replaceAll(`${file}"`, `${file}?v=${stamp}"`), text);

await rm(out, {recursive: true, force: true});
await mkdir(path.join(out, "log"), {recursive: true});
await mkdir(path.join(out, "science"));
await mkdir(path.join(out, "weather"));
await mkdir(path.join(out, "fonts"));
await mkdir(path.join(out, "art"));
await writeFile(path.join(out, "index.html"), stamped(homePage(site)));
await writeFile(path.join(out, "log/index.html"), stamped(logPage(site)));
await writeFile(path.join(out, "science/index.html"), stamped(sciencePage(site)));
await writeFile(path.join(out, "weather/index.html"), stamped(weatherPage(site)));
await writeFile(path.join(out, "feed.xml"), feed(site, siteUrl));
const fonts = path.join(root, "node_modules/@fontsource-variable");
await copyFile(path.join(fonts, "archivo/files/archivo-latin-wdth-normal.woff2"), path.join(out, "fonts/archivo.woff2"));
await copyFile(path.join(fonts, "literata/files/literata-latin-wght-normal.woff2"), path.join(out, "fonts/literata.woff2"));
for (const file of ["icon.svg", "icon-180.png", "icon-512.png"]) await copyFile(path.join(root, "src", file), path.join(out, file));
// Added to a phone's home screen, the site opens like an app.
await writeFile(path.join(out, "app.webmanifest"), JSON.stringify({
  name: "Stet", short_name: "Stet", start_url: "./", scope: "./", display: "standalone", background_color: "#18202f", theme_color: "#18202f",
  icons: [{src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable"}, {src: "icon.svg", sizes: "any", type: "image/svg+xml"}],
}));
for (const name of pictures) await copyFile(path.join(root, "src/art", `${name.toLowerCase()}.webp`), path.join(out, "art", `${name.toLowerCase()}.webp`));
for (const [file, text] of Object.entries(assets)) await writeFile(path.join(out, file), stamped(text));
console.log(`Built ${topics.map((topic) => `${topic.brief.name} (${topic.blocks.length} blocks)`).join(", ")}, ${science.total} papers, last checked ${checkedAt}`);
