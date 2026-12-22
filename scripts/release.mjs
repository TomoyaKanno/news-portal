// The only way the morning run publishes: every check first, then one commit.
//   npm run release -- "Checked, no changes"
// Any failure stops it before anything is committed or pushed.
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const cwd = fileURLToPath(new URL("..", import.meta.url));
const message = process.argv[2];
if (!message) {
  console.error('Say what happened, such as: npm run release -- "Checked, no changes"');
  process.exit(1);
}
const run = (command, ...args) => execFileSync(command, args, {cwd, stdio: "inherit"});
try {
  run("npm", "run", "--silent", "check");
  run("npm", "test", "--silent");
  run("npm", "run", "--silent", "build");
  run("npm", "run", "--silent", "smoke");
  run("git", "add", "--all");
  run("git", "commit", "--quiet", "-m", message);
  run("git", "push", "--quiet", "origin", "HEAD:main");
} catch {
  console.error("Stopped. Nothing after the failed step was run.");
  process.exit(1);
}
