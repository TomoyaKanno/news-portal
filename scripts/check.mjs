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
import {isList, loadContent} from "../src/content.mjs";
import {allPapers} from "../src/papers.mjs";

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
  const lists = new Set(topics.filter(isList).map(({id}) => `topics/${id}`)); // one line each, put right where they stand
  for (const file of touched) {
    const topic = file.split("/").slice(0, 2).join("/");
    if (lists.has(topic)) continue;
    if (!existsSync(path.join(root, topic))) continue; // the owner stopped following it
    if (!existsSync(path.join(root, file))) problems.push(`${file} was removed`);
    else if (!isDeepStrictEqual(withoutCorrection(JSON.parse(git("show", `${base}:${file}`))), withoutCorrection(JSON.parse(await readFile(path.join(root, file), "utf8"))))) problems.push(`${file} was rewritten`);
  }
  // A listed paper stays listed, wherever its file goes.
  const kept = new Set(science.journals.flatMap(({weeks}) => weeks.flatMap(allPapers).map(({doi}) => doi)));
  for (const file of known ? git("ls-tree", "-r", "--name-only", base, "papers/").split("\n").filter(Boolean) : []) {
    for (const [, doi] of git("show", `${base}:${file}`).matchAll(/"doi": "([^"]+)"/g)) if (!kept.has(doi)) problems.push(`${doi} was listed in ${file} and is gone`);
  }
  if (problems.length > 0) throw new Error(`Published blocks are permanent. Add a new block, or a correction:\n  ${problems.join("\n  ")}`);
  console.log(`Content passes: ${topics.length} topics, ${science.total} papers.`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
