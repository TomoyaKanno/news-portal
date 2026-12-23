// Small helps. The pages read fine without any of them.
const day = 86_400_000;

// Say how long ago the last check was, and warn when the mornings have stopped:
// otherwise a broken check and a quiet week would look the same.
for (const line of document.querySelectorAll("[data-checked]")) {
  const checked = new Date(line.dataset.checked);
  const age = Date.now() - checked;
  const midnight = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const days = Math.round((midnight(new Date()) - midnight(checked)) / day);
  const clock = checked.toLocaleTimeString([], {hour: "numeric", minute: "2-digit"});
  if (age > 2 * day) {
    line.classList.add("late");
    line.textContent = `The morning check has not worked for ${Math.floor(age / day)} days, so something may be missing here. ${line.textContent}`;
    document.querySelector("main").prepend(line); // the footer is too easy to miss
  } else if (days === 0) line.textContent = `Last checked today at ${clock}.`;
  else if (days === 1) line.textContent = `Last checked yesterday at ${clock}.`;
}

// Mark blocks added since this browser first came here, until they are opened.
// A topic seen for the first time is not marked: all of it would be.
const blocks = [...document.querySelectorAll(".block")];
let seen = [];
try {
  seen = JSON.parse(localStorage.getItem("stet-seen-blocks")) ?? [];
} catch { /* private windows can refuse storage */ }
const known = new Set(seen);
const markOf = (block) => block.dataset.mark ?? block.id;
for (const topic of document.querySelectorAll(".topic")) {
  const ids = [...topic.querySelectorAll(".block")].map(markOf);
  if (!ids.some((id) => known.has(id))) ids.forEach((id) => known.add(id));
}
const remember = () => {
  try {
    localStorage.setItem("stet-seen-blocks", JSON.stringify([...known]));
  } catch { /* the mark is a nicety */ }
};
const mark = () => {
  for (const block of blocks) block.querySelector(".fresh").hidden = known.has(markOf(block));
  for (const more of document.querySelectorAll(".more")) {
    more.querySelector(":scope > summary .fresh").hidden = [...more.querySelectorAll(".block")].every((block) => known.has(markOf(block)));
  }
};
// A block counts as read when it is open where the reader can see it.
const read = (block) => {
  if (!block.open || known.has(markOf(block)) || block.closest(".more:not([open])")) return;
  known.add(markOf(block));
  remember();
};
for (const block of blocks) block.addEventListener("toggle", () => read(block));
for (const more of document.querySelectorAll(".more")) more.addEventListener("toggle", () => more.querySelectorAll(".block").forEach(read));
if (blocks.length > 0) {
  mark();
  remember();
}

// A link to a block opens it, and the "Show more" it may sit behind.
const openTarget = () => {
  const target = document.getElementById(location.hash.slice(1));
  if (!target?.matches(".block")) return;
  const more = target.closest(".more");
  if (more) more.open = true;
  target.open = true;
  target.scrollIntoView({block: "start"});
};
addEventListener("hashchange", openTarget);
for (const link of document.querySelectorAll(".thread a")) link.addEventListener("click", () => setTimeout(openTarget));
openTarget();
