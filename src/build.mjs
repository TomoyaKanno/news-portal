// Writes the whole site to a folder. Takes content that has already been checked,
// so the tests can build one with made-up content too.
import {createHash} from "node:crypto";
import {copyFile, mkdir, readdir, readFile, rm, writeFile} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {isModels, slug} from "./content.mjs";
import {current} from "./current.mjs";
import {frontPage} from "./pages/front.mjs";
import {logPage} from "./pages/log.mjs";
import {feed, newsPage} from "./pages/news.mjs";
import {sciencePage} from "./pages/science.mjs";
import {weatherPage} from "./pages/weather.mjs";
import {JOURNAL_NAMES} from "./papers.mjs";

const SITE_URL = process.env.SITE_URL ?? "https://tomoyakanno.github.io/news-portal/";
const own = (file) => fileURLToPath(new URL(file, import.meta.url));
const font = (file) => own(`../node_modules/${file}`);

const PAGES = {"index.html": frontPage, "news/index.html": newsPage, "science/index.html": sciencePage, "weather/index.html": weatherPage, "log/index.html": logPage};
const ASSETS = ["site.css", "board.js", "cards.js", "elsewhere.js", "front.js", "nav.js", "plane.js", "service.js", "sign.js", "site.js", "weather.js", "weather-page.js"];
const FILES = {
  "icon.svg": own("site/icon.svg"), "icon-180.png": own("site/icon-180.png"), "icon-512.png": own("site/icon-512.png"),
  "fonts/archivo.woff2": font("@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2"), "fonts/literata.woff2": font("@fontsource/literata/files/literata-latin-400-normal.woff2"),
};
// Added to a phone's home screen, the site opens like an app.
const APP = {
  name: "Stet", short_name: "Stet", start_url: "./", scope: "./", display: "standalone", background_color: "#18202f", theme_color: "#18202f",
  icons: [{src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable"}, {src: "icon.svg", sizes: "any", type: "image/svg+xml"}],
};

// Browsers keep files for ten minutes. An address that changes with the contents
// means a page never runs with a mix of old and new ones.
const stamp = (...contents) => contents.reduce((hash, content) => hash.update(content), createHash("sha256")).digest("hex").slice(0, 10);

export async function buildSite(content, out, logoFolder = own("site/logos")) {
  const {topics, science, log, note} = current(content);
  const pictures = [...JOURNAL_NAMES, "Philadelphia", ...topics.filter(({brief}) => brief.picture).map(({id}) => id)];
  const files = {...FILES};
  const art = {};
  for (const name of pictures) {
    const file = `art/${name.toLowerCase()}.avif`;
    files[file] = own(`site/${file}`);
    art[name] = `${file}?v=${stamp(await readFile(files[file]))}`;
  }
  // A logo is there if somebody put one in: see site/logos/README.md.
  const logos = {};
  const drawn = logoFolder ? (await readdir(logoFolder)).filter((file) => /\.(svg|png|webp)$/.test(file)) : [];
  for (const {lab} of topics.filter(isModels).flatMap(({blocks}) => blocks)) {
    const find = async (name) => {
      const file = drawn.find((one) => path.parse(one).name === name);
      if (!file) return null;
      files[`logos/${file}`] = path.join(logoFolder, file);
      return `logos/${file}?v=${stamp(await readFile(files[`logos/${file}`]))}`;
    };
    const light = await find(slug(lab));
    if (light) logos[lab] = {light, dark: await find(`${slug(lab)}-dark`)};
  }
  // The news page is only as fresh as the topic that was checked longest ago.
  const checkedAt = topics.map((topic) => topic.checkedAt).sort((a, b) => Date.parse(a) - Date.parse(b))[0];
  const assets = await Promise.all(ASSETS.map((file) => readFile(own(`site/${file}`), "utf8")));
  // The scripts that a script needs, and the ones that those need.
  const imports = (file) => [...assets[ASSETS.indexOf(file)].matchAll(/^import .* from "\.\/(.+)";$/gm)].flatMap(([, name]) => [name, ...imports(name)]);
  const site = {topics, science, log, note, checkedAt, art, logos, imports};

  const version = stamp(...assets);
  const versioned = (text) => ASSETS.reduce((result, file) => result.replaceAll(`${file}"`, `${file}?v=${version}"`), text);

  // Each page carries a stamp of its contents, so an open one can tell when it is old.
  const edition = (text) => text.replace("<html ", `<html data-edition="${stamp(text)}" `);
  const texts = {
    ...Object.fromEntries(Object.entries(PAGES).map(([file, page]) => [file, edition(versioned(page(site)))])),
    ...Object.fromEntries(ASSETS.map((file, i) => [file, versioned(assets[i])])),
    "feed.xml": feed(site, SITE_URL),
    "app.webmanifest": JSON.stringify(APP),
  };
  await rm(out, {recursive: true, force: true});
  const folders = new Set([...Object.keys(texts), ...Object.keys(files)].map((file) => path.dirname(path.join(out, file))));
  for (const folder of folders) await mkdir(folder, {recursive: true});
  await Promise.all([
    ...Object.entries(texts).map(([file, text]) => writeFile(path.join(out, file), text)),
    ...Object.entries(files).map(([file, from]) => copyFile(from, path.join(out, file))),
  ]);
  return site;
}
