// On every page: what this browser remembers, what day it is, the dots on the tabs, when the
// last check was, and a fresh copy for a page that wakes up old.
export const store = {
  get(key, fallback) {
    let saved = null;
    try {
      saved = localStorage.getItem(key);
      return JSON.parse(saved) ?? fallback;
    } catch {
      return saved ?? fallback; // private windows can refuse storage
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch { /* everything remembered here is a nicety */ }
  },
};
export const SEEN = "stet-seen-blocks"; // stories opened, and papers that were on show
export const SHOWN = "stet-shown"; // stories whose headline was on show, with the day
export const PLANE = "stet-plane"; // the last release day whose plane flew here, and if the news was opened since

export const DAY = 86_400_000;
export const today = new Date().toLocaleDateString("en-CA"); // 2027-01-15, where the reader is
export const daysSince = (date) => Math.round((Date.parse(today) - Date.parse(date)) / DAY);
// "3 days ago", for as long as that is worth knowing. After that a date says more.
export function ago(date) {
  const days = daysSince(date);
  return days < 0 || days >= 14 ? null : ["today", "yesterday"][days] ?? `${days} days ago`;
}

// Runs `action` when the reader comes back to a page that stood for so many minutes, or
// for less if it is `urgent`.
export function onReturn(minutes, action, urgent = () => false) {
  let last = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || (Date.now() - last < minutes * 60_000 && !urgent())) return;
    last = Date.now();
    action();
  });
}

// A dot says that something new is waiting on that page. Each tab lists what its
// page holds now. A page that was never opened gets no dot: all of it would be new.
// The day after a big model came out, a plane brings a purple one to the News tab
// (plane.js), which stays until the news is opened.
const isPaper = (id) => id.startsWith("10.");
const newsTab = document.querySelector("a[data-release]");
export const releaseDay = daysSince(newsTab?.dataset.release) === 1 ? newsTab.dataset.release : null;
const plane = () => store.get(PLANE, {});
export const hasFlown = () => plane().day === releaseDay;
export function showDots() {
  const seen = store.get(SEEN, []);
  const met = new Set([...seen, ...Object.keys(store.get(SHOWN, {}))]);
  const unread = releaseDay !== null && hasFlown() && !plane().read;
  for (const tab of document.querySelectorAll("a[data-holds]")) {
    const holds = tab.dataset.holds.split(" ");
    const visited = seen.some((id) => isPaper(id) === isPaper(holds[0]));
    const dot = tab.querySelector(".dot");
    const purple = unread && "release" in tab.dataset;
    dot.className = purple ? "dot release" : "dot";
    dot.hidden = !purple && (!visited || holds.every((id) => met.has(id)));
  }
}
if (releaseDay !== null && hasFlown() && newsTab.hasAttribute("aria-current")) store.set(PLANE, {day: releaseDay, read: true});
showDots();
addEventListener("pageshow", ({persisted}) => { if (persisted) showDots(); }); // the way back to a page that was kept as it was

// Say how long ago the last check was, and warn when the mornings have stopped:
// otherwise a broken check and a quiet week would look the same.
for (const line of document.querySelectorAll("[data-checked]")) {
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

// A tab left open overnight, or an app opened from the home screen, can wake up with
// yesterday's page. It loads again if a newer one has been published since, or if the day
// has changed: "today" and "3 days ago" were worked out when it opened.
const dayIsOver = () => daysSince(new Date().toLocaleDateString("en-CA")) < 0;
onReturn(10, async () => {
  try {
    const answer = await fetch(location.pathname, {cache: "no-cache"});
    if (answer.ok && (dayIsOver() || !(await answer.text()).includes(`data-edition="${document.documentElement.dataset.edition}"`))) location.reload();
  } catch { /* offline: the old page is better than none */ }
}, dayIsOver);
