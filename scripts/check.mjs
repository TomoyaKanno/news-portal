// Checks the content rules, and that no published block was rewritten or
// removed. A topic moves on by adding a block; the only edit a published block
// can receive is a correction.
// BASE is the commit to compare with; the default is the last commit.
import {execFileSync} from "node:child_process";
import {existsSync} from "node:fs";
import {readFile} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {isDeepStrictEqual} from "node:util";
import {loadContent} from "../src/content.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const base = process.env.BASE || "HEAD";
const git = (...args) => execFileSync("git", args, {cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"]});

// What a correction may touch: its own text, and the sources it cites.
const withoutCorrection = ({correction, sources, ...rest}) => {
  const cited = new Set([...rest.body, rest.edit].filter(Boolean).flatMap((item) => item.sources));
  return {...rest, sources: Object.fromEntries(Object.entries(sources).filter(([id]) => cited.has(id)))};
};

try {
  const {topics, science} = await loadContent(root);
  let known = true;
  try {
    git("rev-parse", "--verify", `${base}^{commit}`);
  } catch {
    known = false; // the first commit has nothing to compare with
  }
  const touched = known ? git("diff", "--name-only", "--no-renames", "--diff-filter=MD", base, "--", "topics/*/blocks/*.json").split("\n").filter(Boolean) : [];
  const problems = [];
  for (const file of touched) {
    const topic = file.split("/").slice(0, 2).join("/");
    if (!existsSync(path.join(root, topic))) continue; // the owner stopped following it
    if (!existsSync(path.join(root, file))) problems.push(`${file} was removed`);
    else if (!isDeepStrictEqual(withoutCorrection(JSON.parse(git("show", `${base}:${file}`))), withoutCorrection(JSON.parse(await readFile(path.join(root, file), "utf8"))))) problems.push(`${file} was rewritten`);
  }
  // A day's papers may grow when one is found late, but never shrink.
  for (const file of known ? git("ls-tree", "--name-only", base, "papers/").split("\n").filter(Boolean) : []) {
    const kept = existsSync(path.join(root, file)) ? await readFile(path.join(root, file), "utf8") : "";
    for (const {doi} of JSON.parse(git("show", `${base}:${file}`)).papers) if (!kept.includes(`"${doi}"`)) problems.push(`${doi} was removed from ${file}`);
  }
  if (problems.length > 0) throw new Error(`Published blocks are permanent. Add a new block, or a correction:\n  ${problems.join("\n  ")}`);
  console.log(`Content passes: ${topics.length} topics, ${science.days.flatMap(({papers}) => papers).length} papers.`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
