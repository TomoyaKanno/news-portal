import {esc, frame, moment, newsFooter} from "./parts.mjs";

const ENTRIES = 30; // older ones stay in the repository
const OUTCOME = {added: "Added", nothing: "Left alone", failed: "Could not be checked"};
const NOTE_OUTCOME = {written: "Note written", failed: "Could not be written"};

const list = (lines) => `<ul>${lines.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>`;

const topicRules = ({brief}) => `        <details>
          <summary>${esc(brief.name)}</summary>
          <p>${esc(brief.about)}</p>${brief.test ? `
          <h3>The test</h3>
          <p>${esc(brief.test)}</p>` : ""}
          <h3>Adds a story</h3>
          ${list(brief.adds_a_block)}
          <h3>Leaves it alone</h3>
          ${list(brief.leaves_it_alone)}
        </details>`;

const setAside = (items) => (items.length === 0 ? "" : `
            <details><summary>${items.length} set aside</summary><ul>
${items.map((item) => `              <li><a href="${esc(item.url)}">${esc(item.title)}</a> ${esc(item.reason)}</li>`).join("\n")}
            </ul></details>`);

const verdict = (name, outcome, label, note, items = []) => `          <div class="verdict">
            <p>${esc(name)} <strong class="was-${outcome}">${label}</strong></p>
            <p>${esc(note)}</p>${setAside(items)}
          </div>`;

function check(entry, names, open) {
  const results = Object.entries(entry.topics ?? {}).map(([id, result]) => ({...result, name: names[id] ?? id}));
  const which = (outcome) => results.filter((result) => result.outcome === outcome).map(({name}) => name);
  const added = which("added");
  const failed = [...which("failed"), ...(entry.weather?.outcome === "failed" ? ["the weather"] : [])];
  // One line for the whole check: what it added to, and what it could not look at.
  const line = [
    added.length > 0 && `<strong class="was-added">Added to ${esc(added.join(", "))}</strong>`,
    failed.length > 0 && `<strong class="was-failed">Could not check ${esc(failed.join(", "))}</strong>`,
  ].filter(Boolean).join(". ") || "Nothing added";
  return `        <li><details class="check"${open ? " open" : ""}>
          <summary><time datetime="${esc(entry.checked_at)}">${moment(entry.checked_at)}</time> <span>${line}</span></summary>
${[
    ...results.map(({name, outcome, note, set_aside: items}) => verdict(name, outcome, OUTCOME[outcome], note, items)),
    entry.weather && verdict("Weather", entry.weather.outcome, NOTE_OUTCOME[entry.weather.outcome], entry.weather.note),
  ].filter(Boolean).join("\n")}
        </details></li>`;
}

export function logPage(site) {
  const names = {science: "Science papers", ...Object.fromEntries(site.topics.map(({id, brief}) => [id, brief.name]))};
  return frame(site, "log/", {
    title: "Editor’s log",
    description: "What each morning check looked at, and why it did or did not add a story.",
    footer: newsFooter("../", site.checkedAt),
    body: `    <div class="desk">
      <header>
        <h1>Editor’s log</h1>
        <p>You never need to read this. It is here for the days you wonder why something was or wasn’t added.</p>
      </header>
      <section>
        <h2>What counts as news</h2>
        <p>A story leaves the page 90 days after it happened, or once ten newer ones have arrived. The newest three of a topic always stay. A line in a list, such as new cars, stays for 90 days from the day its maker showed it. Papers stay for four weeks.</p>
${site.topics.map(topicRules).join("\n")}
      </section>
      <section>
        <h2>Recent checks</h2>
        <ol class="checks">
${site.log.slice(-ENTRIES).reverse().map((entry, i) => check(entry, names, i === 0)).join("\n")}
        </ol>
      </section>
    </div>`,
  });
}
