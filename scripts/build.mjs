// Checks all content, then writes the whole site to dist/.
import path from "node:path";
import {fileURLToPath} from "node:url";
import {buildSite} from "../src/build.mjs";
import {loadContent} from "../src/content.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const {topics, science, checkedAt} = await buildSite(await loadContent(root), path.join(root, "dist"));
console.log(`Built ${topics.map(({brief, blocks}) => `${brief.name} (${blocks.length} stories on the page)`).join(", ")}, ${science.total} papers in all, last checked ${checkedAt}`);
