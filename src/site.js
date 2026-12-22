// Three small helps. The page reads fine without any of them.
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
const blocks = [...document.querySelectorAll(".block")];
let seen = null;
try {
  seen = JSON.parse(localStorage.getItem("stet-seen-blocks"));
} catch { /* private windows can refuse storage */ }
const known = new Set(seen ?? blocks.map((block) => block.id));
const remember = () => {
  try {
    localStorage.setItem("stet-seen-blocks", JSON.stringify([...known]));
  } catch { /* the mark is a nicety */ }
};
for (const block of blocks) {
  const mark = block.querySelector(".fresh");
  mark.hidden = known.has(block.id);
  block.addEventListener("toggle", () => {
    if (!block.open || known.has(block.id)) return;
    known.add(block.id);
    remember();
  });
}
if (blocks.length > 0) remember();

// A link to a block opens it.
const openTarget = () => {
  const target = document.getElementById(location.hash.slice(1));
  if (!target?.matches(".block")) return;
  target.open = true;
  target.scrollIntoView({block: "start"});
};
addEventListener("hashchange", openTarget);
openTarget();
