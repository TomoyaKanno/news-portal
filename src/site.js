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

// How long ago, for as long as that is worth knowing.
for (const date of document.querySelectorAll(".block:not(.past) .when time")) {
  const [year, month, number] = date.dateTime.split("-").map(Number);
  const now = new Date();
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(year, month - 1, number)) / day);
  if (days < 0 || days >= 14) continue;
  const ago = document.createElement("span");
  ago.className = "ago";
  ago.textContent = days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
  date.after(ago);
}

// Mark what was added since this browser first came here, until it is read. A
// topic seen for the first time is not marked: all of it would be. A week of
// papers is known by its picks, so a new pick makes it new again.
const blocks = [...document.querySelectorAll(".block, .week")];
let seen = [];
try {
  seen = JSON.parse(localStorage.getItem("stet-seen-blocks")) ?? [];
} catch { /* private windows can refuse storage */ }
const known = new Set(seen);
const marksOf = (block) => (block.dataset.marks ?? block.id).split(" ");
const isKnown = (block) => marksOf(block).every((id) => known.has(id));
for (const topic of document.querySelectorAll(".topic")) {
  const ids = [...topic.querySelectorAll(".block, .week")].flatMap(marksOf);
  if (!ids.some((id) => known.has(id))) ids.forEach((id) => known.add(id));
}
const remember = () => {
  try {
    localStorage.setItem("stet-seen-blocks", JSON.stringify([...known]));
  } catch { /* the mark is a nicety */ }
};
const learn = (block) => {
  marksOf(block).forEach((id) => known.add(id));
  remember();
};
for (const pick of document.querySelectorAll(".pick")) pick.querySelector(".fresh").hidden = known.has(pick.dataset.mark);
for (const block of document.querySelectorAll(".block")) block.querySelector(".fresh").hidden = isKnown(block);
for (const more of document.querySelectorAll(".more")) more.querySelector(":scope > summary .fresh").hidden = [...more.querySelectorAll(".block")].every(isKnown);
// A block counts as read when it is open where the reader can see it. This week's
// papers always are, so their marks last for one visit.
const read = (block) => {
  if (block.open && !isKnown(block) && !block.closest(".more:not([open])")) learn(block);
};
for (const block of document.querySelectorAll(".block")) block.addEventListener("toggle", () => read(block));
for (const more of document.querySelectorAll(".more")) more.addEventListener("toggle", () => more.querySelectorAll(".block").forEach(read));
document.querySelectorAll(".week").forEach(learn);
if (blocks.length > 0) remember();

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

// Two layouts for the picks: five lines, or the first one opened as the lead
// story. The choice is remembered on this device.
const views = document.querySelector(".views");
if (views) {
  const buttons = [...views.querySelectorAll("button")];
  const leads = document.querySelectorAll(".papers > li:first-child > .pick");
  const show = (view) => {
    document.body.dataset.view = view;
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.view === view));
    for (const lead of leads) lead.open = view === "lead";
  };
  views.addEventListener("click", ({target}) => {
    const view = target.closest("button")?.dataset.view;
    if (!view) return;
    try {
      localStorage.setItem("stet-view", view);
    } catch { /* the choice lasts for this visit */ }
    show(view);
  });
  let saved = null;
  try {
    saved = localStorage.getItem("stet-view");
  } catch { /* start with five lines */ }
  views.hidden = false;
  if (saved === "lead") show(saved);
}
