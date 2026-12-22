// Run before every commit. Checks the content rules, and that no published
// version was edited: a story moves on by adding a version, never by rewriting one.
// BASE is the commit to compare with; the default is the last commit.
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {loadContent} from "../src/content.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const base = process.env.BASE || "HEAD";
const git = (...args) => execFileSync("git", args, {cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"]});

try {
  const {stories} = await loadContent(root);
  let known = true;
  try {
    git("rev-parse", "--verify", `${base}^{commit}`);
  } catch {
    known = false; // the first commit has nothing to compare with
  }
  const edited = known ? git("diff", "--name-status", "--no-renames", "--diff-filter=MD", base, "--", "stories/*/2*.json").trim() : "";
  if (edited) throw new Error(`Published versions were changed. Add a new version instead:\n${edited}`);
  console.log(`${stories.length} stories pass.`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
