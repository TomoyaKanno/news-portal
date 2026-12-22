// Checks all content, then writes the whole site to dist/.
import {copyFile, mkdir, rm, writeFile} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {loadContent} from "../src/content.mjs";
import {feed, homePage, logPage, storyPage} from "../src/render.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = path.join(root, "dist");
const siteUrl = process.env.SITE_URL ?? "https://tomoyakanno.github.io/news-portal/";

const {stories, log} = await loadContent(root);
const site = {stories, log, checkedAt: stories.map((story) => story.checkedAt).sort((a, b) => Date.parse(a) - Date.parse(b))[0]};

const write = async (file, text) => {
  await mkdir(path.dirname(path.join(out, file)), {recursive: true});
  await writeFile(path.join(out, file), text);
};

await rm(out, {recursive: true, force: true});
await write("index.html", homePage(site));
await write("log/index.html", logPage(site));
await write("feed.xml", feed(site, siteUrl));
for (const story of stories) {
  for (const version of story.versions) {
    await write(`stories/${story.id}/${version === story.current ? "" : `${version.slug}/`}index.html`, storyPage(story, version));
  }
}
await mkdir(path.join(out, "fonts"));
const fonts = path.join(root, "node_modules/@fontsource-variable");
await copyFile(path.join(fonts, "archivo/files/archivo-latin-wdth-normal.woff2"), path.join(out, "fonts/archivo.woff2"));
await copyFile(path.join(fonts, "literata/files/literata-latin-wght-normal.woff2"), path.join(out, "fonts/literata.woff2"));
for (const file of ["site.css", "site.js", "icon.svg"]) await copyFile(path.join(root, "src", file), path.join(out, file));
console.log(`Built ${stories.length} stories, last checked ${site.checkedAt}`);
