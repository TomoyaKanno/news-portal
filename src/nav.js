// A dot on a tab says that something new is waiting there. Each tab lists what
// its page holds now, and this browser remembers what it has seen. A page that
// was never opened gets no dot: all of it would be new.
export const store = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback; // private windows can refuse storage
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch { /* every mark is a nicety */ }
  },
};

const isPaper = (id) => id.startsWith("10.");
const known = store.get("stet-seen-blocks", []);
const met = new Set([...known, ...Object.keys(store.get("stet-shown", {}))]);
for (const tab of document.querySelectorAll("a[data-holds]")) {
  const holds = tab.dataset.holds.split(" ");
  const visited = known.some((id) => isPaper(id) === isPaper(holds[0]));
  tab.querySelector(".dot").hidden = !visited || holds.every((id) => met.has(id));
}
