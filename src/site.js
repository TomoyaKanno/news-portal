// Small helps. The pages read fine without any of them.
import {store} from "./nav.js";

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

// The next date that has not passed. None is better than an old one.
const localDay = new Date().toLocaleDateString("en-CA");
for (const topic of document.querySelectorAll(".topic")) {
  const dates = [...topic.querySelectorAll(".ahead")];
  const next = dates.find(({dataset}) => dataset.until >= localDay);
  for (const date of dates) date.hidden = date !== next;
}

// Mark what was added since this browser first came here, until it is read or
// until the day after its headline was on screen. A topic seen for the first time
// is not marked: all of it would be. A week of papers is known by its picks, so a
// new pick makes it new again.
const blocks = [...document.querySelectorAll(".block, .week")];
const known = new Set(store.get("stet-seen-blocks", []));
const marksOf = (block) => (block.dataset.marks ?? block.id).split(" ");
const isKnown = (block) => marksOf(block).every((id) => known.has(id));
for (const topic of document.querySelectorAll(".topic")) {
  const ids = [...topic.querySelectorAll(".block, .week")].flatMap(marksOf);
  if (!ids.some((id) => known.has(id))) ids.forEach((id) => known.add(id));
}
const today = new Date().toLocaleDateString("en-CA");
const shown = store.get("stet-shown", {});
for (const [id, date] of Object.entries(shown)) if (date < today) known.add(id);
const remember = () => {
  for (const id of known) delete shown[id];
  store.set("stet-seen-blocks", [...known]);
  store.set("stet-shown", shown);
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
// One behind "Show more" counts as shown too: the mark beside those words was.
for (const block of document.querySelectorAll(".topics .block:not(.past)")) if (!isKnown(block)) shown[block.id] ??= today;
if (blocks.length > 0) remember();

// A link to a block opens it, and the "Show more" it may sit behind.
const openTarget = () => {
  const target = document.getElementById(location.hash.slice(1));
  if (!target?.matches(".block")) return;
  const more = target.closest(".more");
  // No unrolling here: the page must have its full height before it scrolls.
  document.documentElement.classList.add("instant");
  if (more) more.open = true;
  target.open = true;
  target.scrollIntoView({block: "start"});
  requestAnimationFrame(() => document.documentElement.classList.remove("instant"));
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
  const lay = (view) => {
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
    lay(view);
  });
  let saved = null;
  try {
    saved = localStorage.getItem("stet-view");
  } catch { /* start with five lines */ }
  views.hidden = false;
  if (saved === "lead") lay(saved);
}

// The weather note's first sentence. It goes once the note was read or is old,
// and gives way to any official warning that came out after it.
const headsUp = document.querySelector(".heads-up");
if (headsUp && store.get("stet-note-read") !== headsUp.dataset.written) {
  const {API, NOTE_LASTS, PLACE, unknownTo, warnings} = await import("./weather.js");
  if (Date.now() - new Date(headsUp.dataset.written) < NOTE_LASTS) {
    headsUp.hidden = false;
    try {
      const response = await fetch(`${API}/alerts/active?point=${PLACE}`);
      const [newer] = unknownTo(headsUp.dataset.knew, warnings(await response.json(), Date.now()));
      if (newer) {
        headsUp.dataset.level = "none";
        headsUp.replaceChildren(Object.assign(document.createElement("strong"), {textContent: `${newer.event}:`}), ` ${newer.when}`);
      }
    } catch (error) {
      console.warn("Warnings unavailable:", error);
    }
  }
}
