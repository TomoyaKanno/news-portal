// Checks all content, then writes the whole site to dist/.
import {copyFile, mkdir, rm, writeFile} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {loadContent} from "../src/content.mjs";
import {feed, homePage, logPage, weatherPage} from "../src/render.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = path.join(root, "dist");
const siteUrl = process.env.SITE_URL ?? "https://tomoyakanno.github.io/news-portal/";

const {topics, log} = await loadContent(root);
// The page is only as fresh as the topic that was checked longest ago.
const checkedAt = topics.map((topic) => topic.checkedAt).sort((a, b) => Date.parse(a) - Date.parse(b))[0];
const site = {topics, log, checkedAt};

await rm(out, {recursive: true, force: true});
await mkdir(path.join(out, "log"), {recursive: true});
await mkdir(path.join(out, "weather"));
await mkdir(path.join(out, "fonts"));
await writeFile(path.join(out, "index.html"), homePage(site));
await writeFile(path.join(out, "log/index.html"), logPage(site));
await writeFile(path.join(out, "weather/index.html"), weatherPage());
await writeFile(path.join(out, "feed.xml"), feed(site, siteUrl));
const fonts = path.join(root, "node_modules/@fontsource-variable");
await copyFile(path.join(fonts, "archivo/files/archivo-latin-wdth-normal.woff2"), path.join(out, "fonts/archivo.woff2"));
await copyFile(path.join(fonts, "literata/files/literata-latin-wght-normal.woff2"), path.join(out, "fonts/literata.woff2"));
for (const file of ["site.css", "site.js", "weather.js", "weather-page.js", "icon.svg"]) await copyFile(path.join(root, "src", file), path.join(out, file));
console.log(`Built ${topics.map((topic) => `${topic.brief.name} (${topic.blocks.length} blocks)`).join(", ")}, last checked ${checkedAt}`);
