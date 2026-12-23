// On every page: what this browser remembers, and the dots on the tabs.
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
