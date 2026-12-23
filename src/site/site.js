// The news, science and log pages. All of them read fine without any of this.
import {SEEN, SHOWN, store} from "./nav.js";

const $$ = (selector, within = document) => [...within.querySelectorAll(selector)];
const DAY = 86_400_000;
const today = new Date().toLocaleDateString("en-CA"); // 2027-01-15, where the reader is
const daysSince = (date) => Math.round((Date.parse(today) - Date.parse(date)) / DAY);

// The weather note's first sentence, until the note was read or is old. It comes
// first, before anything scrolls: whatever appears later pushes the page down.
const headsUp = document.querySelector(".heads-up");
const warns = headsUp !== null && Date.now() < Date.parse(headsUp.dataset.until) && store.get("stet-note-read") !== headsUp.dataset.written;
if (warns) headsUp.hidden = false;

// Say how long ago the last check was, and warn when the mornings have stopped:
// otherwise a broken check and a quiet week would look the same.
for (const line of $$("[data-checked]")) {
  const checked = new Date(line.dataset.checked);
  const age = Date.now() - checked;
  const days = daysSince(checked.toLocaleDateString("en-CA"));
  const clock = checked.toLocaleTimeString([], {hour: "numeric", minute: "2-digit"});
  if (age > 2 * DAY) {
    line.classList.add("late");
    line.textContent = `The morning check has not worked for ${Math.floor(age / DAY)} days, so something may be missing here. ${line.textContent}`;
    document.querySelector("main").prepend(line); // the footer is too easy to miss
  } else if (days < 2) line.textContent = `Last checked ${days === 0 ? "today" : "yesterday"} at ${clock}.`;
}

// How long ago a story happened, for as long as that is worth knowing.
for (const date of $$(".block:not(.past) .when time")) {
  const days = daysSince(date.dateTime);
  if (days < 0 || days >= 14) continue;
  const ago = document.createElement("span");
  ago.className = "ago";
  ago.textContent = ["today", "yesterday"][days] ?? `${days} days ago`;
  date.after(ago);
}

for (const count of $$("[data-since]")) count.textContent = Math.max(0, daysSince(count.dataset.since));

// The models under a lab's newest one ride on a drum that turns in its slot, one face at
// a time. It starts one face early, so it rolls into place when the reader arrives. With
// the switch off the models lie flat, all in sight, and so they do for a reader who asked
// for less motion. A drum waits while its lab is open or under the pointer.
const FACES = 12;
const EVERY = 3000;
const ticker = document.querySelector(".switch");
if (ticker && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const power = ticker.querySelector("input");
  const pointer = matchMedia("(hover: hover)").matches ? ", :hover" : "";
  const turns = new Map($$(".drum").filter((drum) => drum.children.length > 1).map((drum) => [drum, -1]));
  const inSight = new Set();
  // Only the four faces in front are drawn, from the top down: not every browser hides
  // the far side of a drum by itself, or draws a face that comes after the one below it.
  const turnTo = (drum, count) => {
    turns.set(drum, count);
    drum.style.setProperty("--turn", count);
    for (const [at, face] of [...drum.children].entries()) {
      const place = (((at - count + 2) % FACES) + FACES) % FACES;
      face.style.zIndex = place;
      face.classList.toggle("behind", place > 3);
    }
  };
  const turn = (drum) => turnTo(drum, turns.get(drum) + 1);
  const watcher = new IntersectionObserver((entries) => {
    for (const {target: drum, isIntersecting} of entries) {
      inSight[isIntersecting ? "add" : "delete"](drum);
      if (isIntersecting && turns.get(drum) < 0) turn(drum);
    }
  });
  for (const drum of turns.keys()) {
    const own = [...drum.children];
    for (let at = 0; at < FACES; at++) {
      const face = own[at] ?? own[at % own.length].cloneNode(true);
      face.style.setProperty("--at", at);
      if (at < own.length) continue;
      face.setAttribute("aria-hidden", "true");
      drum.append(face);
    }
    turnTo(drum, -1);
    watcher.observe(drum);
  }
  const set = () => { for (const drum of turns.keys()) drum.classList.toggle("round", power.checked); };
  power.checked = store.get("stet-ticker") !== "off";
  power.addEventListener("change", () => { store.set("stet-ticker", power.checked ? "on" : "off"); set(); });
  set();
  setInterval(() => {
    if (!power.checked || document.hidden) return;
    for (const drum of inSight) if (!drum.closest(".model").matches(`[open], :has(:focus-visible)${pointer}`)) turn(drum);
  }, EVERY);
  ticker.hidden = false;
}

// The next date that has not passed. None is better than an old one.
for (const topic of $$(".topic")) {
  const dates = $$(".ahead", topic);
  const next = dates.find(({dataset}) => dataset.until >= today);
  for (const date of dates) date.hidden = date !== next;
}

// "New" marks what was added since this browser first came here, until it is read
// or until the day after its headline was on show. A topic seen for the first time
// is not marked: all of it would be. A week of papers is known by its picks, so a
// new pick makes it new again.
const ROWS = ".block, .launch, .model";
const blocks = $$(`${ROWS}, .week`);
if (blocks.length > 0) {
  const seen = new Set(store.get(SEEN, []));
  const shown = store.get(SHOWN, {});
  const marksOf = (block) => (block.dataset.marks ?? block.id).split(" ");
  const isSeen = (block) => marksOf(block).every((id) => seen.has(id));
  const remember = () => {
    for (const id of seen) delete shown[id];
    store.set(SEEN, [...seen]);
    store.set(SHOWN, shown);
  };

  for (const [id, date] of Object.entries(shown)) if (date < today) seen.add(id);
  for (const topic of $$(".topic")) {
    const ids = $$(`${ROWS}, .week`, topic).flatMap(marksOf);
    if (!ids.some((id) => seen.has(id))) ids.forEach((id) => seen.add(id));
  }
  const mark = (element, known) => { element.querySelector(".fresh").hidden = known; };
  for (const pick of $$(".pick")) mark(pick, seen.has(pick.dataset.mark));
  for (const row of $$(ROWS)) mark(row, isSeen(row));
  for (const more of $$(".more")) mark(more, $$(ROWS, more).every(isSeen));

  // This week's papers are always open, so their marks last for one visit. A story
  // behind "Show more" counts as shown too: the mark beside those words was.
  for (const block of blocks) {
    if (block.matches(".week")) marksOf(block).forEach((id) => seen.add(id));
    else if (!block.matches(".past")) for (const id of marksOf(block)) if (!seen.has(id)) shown[id] ??= today;
  }
  remember();

  // One counts as read when it is open where the reader can see it.
  const read = (block) => {
    if (!block.open || isSeen(block) || block.closest(".more:not([open])")) return;
    marksOf(block).forEach((id) => seen.add(id));
    remember();
  };
  for (const block of $$(".block, .model")) block.addEventListener("toggle", () => read(block));
  for (const more of $$(".more")) more.addEventListener("toggle", () => $$(".block", more).forEach(read));
}

// A link to a story opens it, and the "Show more" it may sit behind. No unrolling
// here: the page must have its full height before it scrolls.
function openTarget() {
  const target = document.getElementById(location.hash.slice(1));
  if (!target?.matches(ROWS)) return;
  const more = target.closest(".more");
  document.documentElement.classList.add("instant");
  if (more) more.open = true;
  if (target.matches("details")) target.open = true;
  target.scrollIntoView({block: "start"});
  requestAnimationFrame(() => document.documentElement.classList.remove("instant"));
}
addEventListener("hashchange", openTarget);
for (const link of $$(".thread a")) link.addEventListener("click", () => setTimeout(openTarget));
openTarget();

// Two layouts for the papers: five lines, or the first one opened as the lead
// story. The choice is remembered on this device.
const views = document.querySelector(".views");
if (views) {
  const lay = (view) => {
    document.body.dataset.view = view;
    for (const button of $$("button", views)) button.setAttribute("aria-pressed", String(button.dataset.view === view));
    for (const lead of $$(".papers > li:first-child > .pick")) lead.open = view === "lead";
  };
  views.addEventListener("click", ({target}) => {
    const view = target.closest("button")?.dataset.view;
    if (!view) return;
    store.set("stet-view", view);
    lay(view);
  });
  views.hidden = false;
  if (store.get("stet-view") === "lead") lay("lead");
}

// A sentence written this morning gives way to a warning that came out after it.
async function checkWarnings() {
  const {API, PLACE, unknownTo, warnings} = await import("./weather.js");
  const response = await fetch(`${API}/alerts/active?point=${PLACE}`);
  const [newer] = unknownTo(headsUp.dataset.knew, warnings(await response.json(), Date.now()));
  if (!newer) return;
  headsUp.dataset.level = "none";
  headsUp.querySelector("strong").textContent = `${newer.event}:`;
  headsUp.querySelector("span").textContent = newer.when;
}
if (warns) checkWarnings().catch((error) => console.warn("Warnings unavailable:", error));
