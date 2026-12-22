// Three small helps. The pages read fine without any of them.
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
    line.textContent = `The morning check has not run for ${Math.floor(age / day)} days, so these stories may be out of date. ${line.textContent}`;
  } else if (days === 0) line.textContent = `Last checked today at ${clock}.`;
  else if (days === 1) line.textContent = `Last checked yesterday at ${clock}.`;
}

// Point out stories that changed since this browser last opened them.
let seen = null;
try {
  seen = JSON.parse(localStorage.getItem("stet-seen"));
} catch { /* private windows can refuse storage */ }
const known = seen ?? {};
for (const story of document.querySelectorAll("[data-story]")) {
  const {story: id, version} = story.dataset;
  if (!version) continue;
  const badge = story.querySelector(".fresh");
  if (badge && seen && known[id] !== version) badge.hidden = false;
  if (!badge || !seen) known[id] = version;
}
try {
  localStorage.setItem("stet-seen", JSON.stringify(known));
} catch { /* the badge is a nicety */ }
