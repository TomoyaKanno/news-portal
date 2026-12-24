// On every page: what this browser remembers, what day it is, the dots on the tabs, and a
// fresh copy for a page that wakes up old.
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

export const DAY = 86_400_000;
export const today = new Date().toLocaleDateString("en-CA"); // 2027-01-15, where the reader is
export const daysSince = (date) => Math.round((Date.parse(today) - Date.parse(date)) / DAY);

// A dot says that something new is waiting on that page. Each tab lists what its
// page holds now. A page that was never opened gets no dot: all of it would be new.
const isPaper = (id) => id.startsWith("10.");
const seen = store.get(SEEN, []);
const met = new Set([...seen, ...Object.keys(store.get(SHOWN, {}))]);
for (const tab of document.querySelectorAll("a[data-holds]")) {
  const holds = tab.dataset.holds.split(" ");
  const visited = seen.some((id) => isPaper(id) === isPaper(holds[0]));
  tab.querySelector(".dot").hidden = !visited || holds.every((id) => met.has(id));
}

// A tab left open overnight, or an app opened from the home screen, can wake up with
// yesterday's page. It loads again if a newer one has been published since.
let looked = Date.now();
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || Date.now() - looked < 600_000) return;
  looked = Date.now();
  try {
    const answer = await fetch(location.pathname, {cache: "no-cache"});
    if (answer.ok && !(await answer.text()).includes(`data-edition="${document.documentElement.dataset.edition}"`)) location.reload();
  } catch { /* offline: the old page is better than none */ }
});
