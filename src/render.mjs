import {FIELDS, issueOf} from "./papers.mjs";

// Turns checked content into plain HTML pages. Every page works without scripts.
const SITE = "Stet";
const TAGLINE = "A few things worth following, updated only when something real happens.";

const ENTITIES = {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"};
export const esc = (text) => String(text).replace(/[&<>"']/g, (char) => ENTITIES[char]);

const longDate = new Intl.DateTimeFormat("en-US", {dateStyle: "long", timeZone: "UTC"});
const checkTime = new Intl.DateTimeFormat("en-US", {month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York"});
const time = (date) => `<time datetime="${date}">${longDate.format(new Date(`${date}T00:00:00Z`))}</time>`;

// Each link is named after its publisher, so a reader can judge a claim at a glance.
function cites(item, sources) {
  const links = item.sources.map((id, i) => {
    const {publisher, title, url, language} = sources[id];
    return `<span><a href="${esc(url)}" title="${esc(title)}">${esc(publisher)}${language ? ` (in ${esc(language)})` : ""}</a>${i < item.sources.length - 1 ? "," : ""}</span>`;
  });
  return `<span class="cites">${links.join(" ")}</span>`;
}

const checkedLine = (checkedAt) => `<p class="checked" data-checked="${esc(checkedAt)}">Last checked ${checkTime.format(new Date(checkedAt))} Eastern.</p>`;

const newsFooter = (root, checkedAt) => `${checkedLine(checkedAt)}
    <p>${SITE} is a proofreader’s mark that means “let it stand”. Claude, an AI, checks the news each morning and adds a story only when something meaningful has happened. It works from the linked reports, which can be wrong, and so can it.</p>
    <p><a href="${root}feed.xml">RSS feed</a> <a href="${root}log/">Editor’s log</a></p>`;

function layout({title, description, root, page, body, footer, script = "site.js"}) {
  const nav = [["", "News", "home"], ["science/", "Science", "science"], ["weather/", "Weather", "weather"]]
    .map(([href, label, id]) => `<a href="${root}${href || "./"}"${page === id ? ' aria-current="page"' : ""}>${label}</a>`).join("\n      ");
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="robots" content="noindex">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#161c29" media="(prefers-color-scheme: dark)">
  <meta name="apple-mobile-web-app-title" content="${SITE}">
  <link rel="icon" href="${root}icon.svg" type="image/svg+xml">
  <link rel="alternate" type="application/rss+xml" title="${SITE}" href="${root}feed.xml">
  <link rel="stylesheet" href="${root}site.css">
  <script type="module" src="${root}${script}"></script>
</head>
<body>
  <header class="masthead">
    <a class="wordmark" href="${root || "./"}">${SITE}</a>
    <nav aria-label="Main">
      ${nav}
    </nav>
  </header>
  <main>
${body}
  </main>
  <footer>
    ${footer}
  </footer>
</body>
</html>
`;
}

function renderBlock(block, blocks) {
  const {sources, edit, correction} = block;
  const before = blocks.find((item) => item.id === block.follows);
  const after = blocks.filter((item) => item.follows === block.id).at(-1);
  const link = (item) => `<a href="#${item.id}">${esc(item.headline)}</a>`;
  return `      <details class="block" id="${block.id}">
        <summary>
          <span class="when">${time(block.happened_on)}<span class="fresh" hidden>New</span></span>
          <h3>${esc(block.headline)}</h3>
        </summary>
        <div class="inside">
${correction ? `          <p class="correction">Corrected ${time(correction.date)}: ${esc(correction.text)} ${cites(correction, sources)}</p>\n` : ""}${after ? `          <p class="thread">Since then: ${link(after)}</p>\n` : ""}${edit ? `          <dl class="edit">
            <dt>${esc(edit.subject)}</dt>
            <dd><del><span class="sr">Was: </span>${esc(edit.was)}</del></dd>
            <dd><ins><span class="sr">Now: </span>${esc(edit.now)}</ins></dd>
          </dl>\n` : ""}${block.body.map((item) => `          <p>${esc(item.text)} ${cites(item, sources)}</p>`).join("\n")}
${before ? `          <p class="thread">Before this: ${link(before)}</p>\n` : ""}${block.added_on === block.happened_on ? "" : `          <p class="added">Added to this page ${time(block.added_on)}</p>\n`}        </div>
      </details>`;
}

const SHOWN = 3; // the newest blocks in each section; the rest wait behind "Show more"

// `blocks` are already markup.
function renderBlocks(blocks) {
  const older = blocks.slice(SHOWN);
  return `      <div class="blocks">
${blocks.slice(0, SHOWN).join("\n")}
${older.length === 0 ? "" : `      <details class="more">
        <summary><span class="closed">Show ${older.length} more</span><span class="opened">Show fewer</span><span class="fresh" hidden>New</span></summary>
${older.join("\n")}
      </details>\n`}      </div>`;
}

export function homePage({topics, checkedAt}) {
  return layout({
    title: SITE, description: TAGLINE, root: "", page: "home", footer: newsFooter("", checkedAt),
    body: `    <h1 class="sr">${SITE}: ${TAGLINE}</h1>
${topics.map(({id, brief, blocks}) => `    <section class="topic" id="${id}">
      <h2>${esc(brief.name)}</h2>
      <p class="about">${esc(brief.about)}</p>
${renderBlocks(blocks.map((block) => renderBlock(block, blocks)))}
    </section>`).join("\n")}`,
  });
}

// PubMed writes H_2_O and ^13^C for lowered and raised characters.
const scientific = (text) => esc(text).replace(/_([^_\s]+)_/g, "<sub>$1</sub>").replace(/\^([^^\s]+)\^/g, "<sup>$1</sup>");
const DAYS = 30; // for each journal, two or three months; older days stay in the repository

const paperItem = ({doi, title, author, lab, org, fields, summary}) => `            <li data-fields="${fields.join(" ")}">
              <p class="title"><a href="https://doi.org/${esc(doi)}">${scientific(title)}</a></p>
              <p>${esc(summary)}</p>
              <p class="who">${esc([author, lab && `${lab} lab`, org].filter(Boolean).join(", "))}</p>
            </li>`;

// One block for each day of publication, its papers grouped by field. Its mark
// changes when a late paper joins, so the day counts as new again.
function renderDay({journal, date, headline, papers}) {
  const id = `${journal.toLowerCase()}-${date}`;
  const groups = Object.entries(FIELDS).map(([field, label]) => ({label, list: papers.filter(({fields}) => fields[0] === field)})).filter(({list}) => list.length > 0);
  return `      <details class="block" id="${id}" data-mark="${id}-${papers.length}">
        <summary>
          <span class="when">${time(date)}<span class="fresh" hidden>New</span></span>
          <h3><span class="teaser">${esc(headline)}</span> <span class="tally">${papers.length} paper${papers.length === 1 ? "" : "s"}</span></h3>
        </summary>
        <div class="inside">
${groups.map(({label, list}) => `          <div class="group">
          <h4>${label}</h4>
          <ul class="papers">
${list.map(paperItem).join("\n")}
          </ul>
          </div>`).join("\n")}
        </div>
      </details>`;
}

// Shown by the script, since the buttons do nothing without it.
function fieldPicker(papers) {
  const count = (field) => papers.filter(({fields}) => fields.includes(field)).length;
  return `    <div class="fields" role="group" aria-label="Show only these fields" hidden>
      <button type="button" data-field="" aria-pressed="true">All</button>
${Object.entries(FIELDS).map(([field, label]) => `      <button type="button" data-field="${field}" aria-pressed="false">${label} <span>${count(field)}</span></button>`).join("\n")}
    </div>`;
}

// `art` holds the address of our own header picture for each journal. The name is
// drawn in the picture, so the picture's alt text is the heading.
export function sciencePage({science, art}) {
  const about = "New research papers in Nature, Science and Cell, by the day they came out, each summed up in one sentence.";
  const journals = science.journals.map(({journal, days}) => ({journal, days: days.slice(0, DAYS)})).filter(({days}) => days.length > 0);
  return layout({
    title: `Science | ${SITE}`, description: about, root: "../", page: "science",
    footer: `${checkedLine(science.checkedAt)}
    <p>Claude, an AI, finds these papers through PubMed each morning and writes each summary from the paper’s abstract, so a summary can miss something or be wrong. Each entry names the first author, then the lab of the last author. News, comments, reviews and sister journals are left out.</p>
    <p>The header pictures are this site’s own, with flowers from Köhler’s Medizinal-Pflanzen of 1887. The site has no connection to the journals.</p>
    <p><a href="../log/">Editor’s log</a></p>`,
    body: `    <h1 class="sr">Science</h1>
    <p class="lead">${about}</p>
${fieldPicker(journals.flatMap(({days}) => days.flatMap(({papers}) => papers)))}
${journals.map(({journal, days}, index) => `    <section class="topic" id="${journal.toLowerCase()}">
      <h2><img class="banner" src="../${art[journal]}" width="1600" height="600" alt="${journal}"${index ? ' loading="lazy"' : ""}></h2>
      <p class="issue"><a href="${issueOf(journal)}">See the current issue and its cover</a></p>
${renderBlocks(days.map(renderDay))}
      <p class="none" hidden>No recent papers in these fields.</p>
    </section>`).join("\n")}`,
  });
}

// The color of the note, in words: color alone would leave some readers out.
const LEVELS = {green: "All clear", yellow: "Plan around it", red: "Be careful"};

// Today and any warnings are read live when the page opens. The note is written
// each morning, and the page drops it when it gets old.
export function weatherPage({note}) {
  const official = "https://forecast.weather.gov/MapClick.php?lat=39.9526&amp;lon=-75.1652";
  return layout({
    title: `Weather | ${SITE}`, description: "Today in Philadelphia, and anything worth knowing about in the coming days.", root: "../", page: "weather", script: "weather-page.js",
    body: `    <div class="weather" id="weather" data-state="loading">
      <h1>Philadelphia</h1>
      <div id="warnings"></div>
      <section class="note" id="note" data-level="${note.level}" data-written="${esc(note.written_at)}" data-knew="${esc(note.official_warnings.join("|"))}">
        <h2 id="level">${LEVELS[note.level]}</h2>
        <p id="text">${esc(note.text)}</p>
        <p class="byline" id="byline">Claude, ${checkTime.format(new Date(note.written_at))}</p>
      </section>
      <p class="loading" role="status">Getting the forecast…</p>
      <div class="failed" role="alert">
        <p>The National Weather Service isn’t answering right now.</p>
        <p><button type="button" id="retry">Try again</button> <a href="${official}">Open its own forecast page</a></p>
      </div>
      <noscript><p>This page needs JavaScript to read the forecast. <a href="${official}">Open the National Weather Service forecast</a></p></noscript>
      <div class="ready">
        <section class="today">
          <h2 id="title">Today</h2>
          <p class="date" id="date"></p>
          <p class="temperature" id="temperature"></p>
          <p class="headline" id="summary"></p>
          <p id="detail"></p>
          <p class="next" id="next"></p>
          <table><tbody id="hours"></tbody></table>
          <p class="key">Percentages are the chance of rain or snow.</p>
        </section>
      </div>
    </div>`,
    footer: `<p id="updated"></p>
    <p>Temperatures are in Celsius. Today’s forecast and any warnings come straight from the National Weather Service each time you open this page. The note is written each morning by Claude, an AI, after reading the forecast. It can be wrong or overtaken by a newer forecast, so trust an official warning over it.</p>
    <p><a href="${official}">Full forecast</a></p>`,
  });
}

const OUTCOME = {added: "Added to", nothing: "Left alone", failed: "Could not be checked"};

export function logPage({topics, log, checkedAt}) {
  const names = {science: "Science papers", ...Object.fromEntries(topics.map((topic) => [topic.id, topic.brief.name]))};
  const rules = topics.map(({brief}) => `        <details>
          <summary>${esc(brief.name)}</summary>
          <h3>Adds a story</h3>
          <ul>${brief.adds_a_block.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
          <h3>Leaves it alone</h3>
          <ul>${brief.leaves_it_alone.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
        </details>`);
  const WEATHER = {written: "Note written", failed: "Could not be written"};
  const checks = log.slice(-30).reverse().map((entry) => `        <li>
          <h3><time datetime="${esc(entry.checked_at)}">${checkTime.format(new Date(entry.checked_at))}</time></h3>
${Object.entries(entry.topics ?? {}).map(([id, result]) => `          <div class="verdict">
            <p>${esc(names[id] ?? id)} <strong class="${result.outcome}">${OUTCOME[result.outcome]}</strong></p>
            <p>${esc(result.note)}</p>
${(result.set_aside ?? []).length === 0 ? "" : `            <details><summary>${result.set_aside.length} set aside</summary><ul>
${result.set_aside.map((item) => `              <li><a href="${esc(item.url)}">${esc(item.title)}</a> ${esc(item.reason)}</li>`).join("\n")}
            </ul></details>\n`}          </div>`).join("\n")}
${entry.weather ? `          <div class="verdict">
            <p>Weather <strong class="${entry.weather.outcome}">${WEATHER[entry.weather.outcome]}</strong></p>
            <p>${esc(entry.weather.note)}</p>
          </div>\n` : ""}        </li>`);
  return layout({
    title: `Editor’s log | ${SITE}`, description: "What each morning check looked at, and why it did or did not add a story.", root: "../", page: "log", footer: newsFooter("../", checkedAt),
    body: `    <div class="desk">
      <header>
        <h1>Editor’s log</h1>
        <p>You never need to read this. It is here for the days you wonder why something was or wasn’t added.</p>
      </header>
      <section>
        <h2>What counts as news</h2>
${rules.join("\n")}
      </section>
      <section>
        <h2>Recent checks</h2>
        <ol class="checks">
${checks.join("\n")}
        </ol>
      </section>
    </div>`,
  });
}

// One entry per block. A quiet morning adds nothing.
export function feed({topics}, siteUrl) {
  const entries = topics.flatMap(({brief, blocks}) => blocks.map((block) => ({brief, block})))
    .sort((a, b) => b.block.added_on.localeCompare(a.block.added_on) || b.block.id.localeCompare(a.block.id)).slice(0, 40)
    .map(({brief, block}) => `  <item>
    <title>${esc(`${brief.name}: ${block.headline}`)}</title>
    <link>${siteUrl}#${block.id}</link>
    <guid isPermaLink="false">${brief.id}/${block.id}</guid>
    <pubDate>${new Date(`${block.added_on}T11:00:00Z`).toUTCString()}</pubDate>
    <description>${esc(block.body[0].text)}</description>
  </item>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <title>${SITE}</title>
  <link>${siteUrl}</link>
  <description>${TAGLINE}</description>
${entries.join("\n")}
</channel></rss>
`;
}
