import {allPapers, issueOf, PICKS} from "./papers.mjs";

// Turns checked content into plain HTML pages. Every page works without scripts.
const SITE = "Stet";
const TAGLINE = "A few things worth following, updated only when something real happens.";

const ENTITIES = {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"};
export const esc = (text) => String(text).replace(/[&<>"']/g, (char) => ENTITIES[char]);

const longDate = new Intl.DateTimeFormat("en-US", {dateStyle: "long", timeZone: "UTC"});
const dayMonth = new Intl.DateTimeFormat("en-US", {month: "long", day: "numeric", timeZone: "UTC"});
const thisYear = new Intl.DateTimeFormat("en-US", {year: "numeric", timeZone: "America/New_York"}).format(new Date());
const checkTime = new Intl.DateTimeFormat("en-US", {month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York"});
// The site is built every morning, so "this year" is never more than a day behind.
const time = (date) => `<time datetime="${date}">${(date.startsWith(thisYear) ? dayMonth : longDate).format(new Date(`${date}T00:00:00Z`))}</time>`;

// Each link is named after its publisher, so a reader can judge a claim at a glance.
function cites(item, sources) {
  const links = item.sources.map((id) => {
    const {publisher, title, url, language} = sources[id];
    return `<a href="${esc(url)}" title="${esc(title)}">${esc(publisher)}${language ? ` (in ${esc(language)})` : ""}</a>`;
  });
  return `<span class="cites">${links.join(" ")}</span>`;
}

const checkedLine = (checkedAt) => `<p class="checked" data-checked="${esc(checkedAt)}">Last checked ${checkTime.format(new Date(checkedAt))} Eastern.</p>`;

const newsFooter = (root, checkedAt) => `${checkedLine(checkedAt)}
    <p>${SITE} is a proofreader’s mark that means “let it stand”. Claude, an AI, checks the news each morning and adds a story only when something meaningful has happened. It works from the linked reports, which can be wrong, and so can it.</p>
    <p><a href="${root}feed.xml">RSS feed</a> <a href="${root}log/">Editor’s log</a></p>`;

// What a page holds now, for the dot on its tab. The older weeks of papers are
// left out, because a new pick there is rare and small.
const holdsNews = (topics) => topics.flatMap(({blocks}) => blocks.map(({id}) => id));
const holdsPapers = (science) => science.journals.flatMap(({weeks}) => splitWeeks(weeks)[0].flatMap(({picks}) => picks.map(({doi}) => doi)));

function layout({title, description, root, page, body, footer, site, script = "site.js"}) {
  const holds = {home: holdsNews(site.topics), science: holdsPapers(site.science)};
  const pages = [["", "News", "home"], ["science/", "Science", "science"], ["weather/", "Weather", "weather"]];
  const tab = ([href, label, id]) => (page === id ? `<a href="${root}${href || "./"}" aria-current="page">${label}</a>`
    : `<a href="${root}${href || "./"}"${holds[id] ? ` data-holds="${esc(holds[id].join(" "))}"` : ""}>${label}${holds[id] ? '<span class="dot" hidden><span class="sr"> (new)</span></span>' : ""}</a>`);
  const nav = pages.map(tab).join("\n      ");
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
  <link rel="apple-touch-icon" href="${root}icon-180.png">
  <link rel="manifest" href="${root}app.webmanifest">
  <link rel="alternate" type="application/rss+xml" title="${SITE}" href="${root}feed.xml">
  <link rel="preload" href="${root}fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${root}fonts/literata.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${root}site.css">
  <script type="module" src="${root}nav.js"></script>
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
  <nav class="onward" aria-label="Other pages">
    ${pages.filter(([, , id]) => id !== page && page !== "log").map(tab).join("\n    ")}
  </nav>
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
          <h3>${esc(block.headline)}</h3>${edit ? `
          <span class="glance">${esc(edit.subject)}: <del><span class="sr">was </span>${esc(edit.was)}</del> <ins><span class="sr">now </span>${esc(edit.now)}</ins></span>` : ""}
        </summary>
        <div class="inside">
${correction ? `          <p class="correction">Corrected ${time(correction.date)}: ${esc(correction.text)} ${cites(correction, sources)}</p>\n` : ""}${after ? `          <p class="thread">Since then: ${link(after)}</p>\n` : ""}${block.body.map((item) => `          <p>${esc(item.text)} ${cites(item, sources)}</p>`).join("\n")}
${before ? `          <p class="thread">Before this: ${link(before)}</p>\n` : ""}${block.added_on === block.happened_on ? "" : `          <p class="added">Added to this page ${time(block.added_on)}</p>\n`}        </div>
      </details>`;
}

// The next known date stands where the future belongs, above the newest story. The
// later ones wait their turn: the script moves on when a date has passed, so the
// page never calls something old "coming up".
const comingUp = ({coming_up: ahead}) => ahead.map(({when, until, what, source}, i) => `      <p class="ahead" data-until="${until}"${i === 0 ? "" : " hidden"}><span class="when">Coming up: ${esc(when)}</span> <a href="${esc(source.url)}" title="${esc(`${source.publisher}: ${source.title}`)}">${esc(what)}</a></p>\n`).join("");

const storySoFar = ({story}) => `      <details class="story">
        <summary><span>The story so far</span></summary>
        <p>${esc(story.text)}</p>
        <p class="added">Written ${time(story.written_on)}</p>
      </details>\n`;

// `blocks` are already markup. The newest are on show; the rest wait behind "Show more".
function renderBlocks(blocks, shown = 3, between = "") {
  const older = blocks.slice(shown);
  return `      <div class="blocks">
${blocks.slice(0, shown).join("\n")}
${between}${older.length === 0 ? "" : `      <details class="more">
        <summary><span class="closed">Show ${older.length} more</span><span class="opened">Show fewer</span><span class="fresh" hidden>New</span></summary>
${older.join("\n")}
      </details>\n`}      </div>`;
}

const credit = ({what, by, url, license, license_url: terms}) => `<a href="${esc(url)}">${esc(what)}</a> by ${esc(by)} (<a href="${esc(terms)}">${esc(license)}</a>)`;

function pictureCredits(pictures) {
  const credits = pictures.flatMap((picture) => picture?.credits ?? []);
  const [photos, altered] = credits.length === 1 ? ["photo", "The altered picture is shared under the same license."] : ["photos", "The altered pictures are shared under the same licenses."];
  return credits.length === 0 ? "" : `
    <p class="credits">Header ${photos}, cut out and altered: ${credits.map(credit).join(", ")}.${credits.some(({license}) => license.includes("-SA")) ? ` ${altered}` : ""}</p>`;
}

// On a day that calls for it, the first sentence of the weather note stands above
// the news until the reader has seen the note itself. A calm day says nothing.
const ABOVE_NEWS = {yellow: "Weather to plan around", red: "Dangerous weather"};
function headsUp({level, text, written_at: written, official_warnings: knew}) {
  if (level === "green") return "";
  return `    <a class="note heads-up" href="weather/" data-level="${level}" data-written="${esc(written)}" data-knew="${esc(knew.join("|"))}" hidden><strong>${ABOVE_NEWS[level]}:</strong> <span>${esc(/^.+?[.!?](?=\s|$)/.exec(text)?.[0] ?? text)}</span></a>\n`;
}

export function homePage(site) {
  const {topics, checkedAt, art, note} = site;
  return layout({
    site,
    title: SITE, description: TAGLINE, root: "", page: "home", footer: newsFooter("", checkedAt) + pictureCredits(topics.map(({brief}) => brief.picture)),
    body: `    <h1 class="sr">${SITE}: ${TAGLINE}</h1>
${headsUp(note)}    <div class="topics">
${topics.map(({id, brief, now, blocks}) => `    <section class="topic" id="${id}">
      ${brief.picture ? `<div class="titled">
        <img class="banner" src="${art[id]}" width="1600" height="210" alt="${esc(brief.picture.alt)}">
        <h2>${esc(brief.name)}</h2>
      </div>` : `<h2>${esc(brief.name)}</h2>`}
${comingUp(now)}${renderBlocks(blocks.map((block) => renderBlock(block, blocks)), 3, storySoFar(now))}
    </section>`).join("\n")}
    </div>`,
  });
}

// PubMed writes H_2_O and ^13^C for lowered and raised characters.
const scientific = (text) => esc(text).replace(/_([^_\s]+)_/g, "<sub>$1</sub>").replace(/\^([^^\s]+)\^/g, "<sup>$1</sup>");
const WEEKS = 12; // for each journal; older ones stay in the repository
const short = (date) => `<time datetime="${date}">${dayMonth.format(new Date(`${date}T00:00:00Z`))}</time>`;

const paperLink = ({doi, title}) => `<a href="https://doi.org/${esc(doi)}">${scientific(title)}</a>`;
const byline = ({author, lab, org}) => esc([author, lab && `${lab} lab`, org].filter(Boolean).join(", "));

// One line says what was found. The paper itself is a tap away.
const pickItem = (paper) => `          <li><details class="pick" data-mark="${esc(paper.doi)}">
            <summary><h4>${esc(paper.line)}<span class="fresh" hidden>New</span></h4></summary>
            <div class="paper">
              <p class="title">${paperLink(paper)}</p>
              <p>${esc(paper.summary)}</p>
              <p class="who">${byline(paper)}. Published ${short(paper.date)}.</p>
            </div>
          </details></li>`;

// The picks, best first, then the titles of the rest.
const weekList = ({picks, others}) => `        <ol class="papers">
${picks.map(pickItem).join("\n")}
        </ol>${others.length === 0 ? "" : `
        <details class="others">
          <summary>The other ${others.length === 1 ? "one" : others.length}, by title</summary>
          <ul>
${others.map((paper) => `            <li>${paperLink(paper)}</li>`).join("\n")}
          </ul>
        </details>`}`;

const weekId = ({journal, week}) => `${journal.toLowerCase()}-${week}`;
const weekTally = ({picks, others}) => (others.length > 0 ? `Top ${picks.length} of ${picks.length + others.length}` : `${picks.length} paper${picks.length === 1 ? "" : "s"}`);
const marks = ({picks}) => esc(picks.map(({doi}) => doi).join(" "));

const openWeek = (item) => `      <div class="week" id="${weekId(item)}" data-marks="${marks(item)}">
        <h3 class="when">Week of ${short(item.week)}</h3>
        <p class="tally">${weekTally(item)}</p>
${weekList(item)}
      </div>`;

const closedWeek = (item) => `      <details class="block past" id="${weekId(item)}" data-marks="${marks(item)}">
        <summary>
          <h3>Week of ${short(item.week)}<span class="fresh" hidden>New</span></h3>
          <span class="tally">${weekTally(item)}</span>
        </summary>
        <div class="inside">
${weekList(item)}
        </div>
      </details>`;

// Five picks are always on show. A week that has just begun may have one or two,
// so the week before stays open with it.
export function splitWeeks(weeks) {
  let shown = 0;
  let count = 0;
  while (count < weeks.length && shown < PICKS) shown += weeks[count++].picks.length;
  return [weeks.slice(0, count), weeks.slice(count)];
}

// `art` holds the address of our own header picture for each journal. The name is
// drawn in the picture, so the picture's alt text is the heading.
export function sciencePage(site) {
  const {science, art} = site;
  const about = "The five papers most worth knowing about each week in Nature, Science and Cell.";
  const journals = science.journals.map(({journal, weeks}) => ({journal, parts: splitWeeks(weeks.slice(0, WEEKS))})).filter(({parts}) => parts[0].length > 0);
  return layout({
    site, title: `Science | ${SITE}`, description: about, root: "../", page: "science",
    footer: `${checkedLine(science.checkedAt)}
    <p>Claude, an AI, finds the new papers through PubMed each morning, picks five from each week and sums them up from their abstracts, so a summary can miss something or be wrong. This week’s five can change as more papers come out. The picks lean toward what this site’s reader follows. Each entry names the first author, then the lab of the last author. News, comments, reviews and sister journals are left out.</p>
    <p>The header pictures are this site’s own, with flowers from Köhler’s Medizinal-Pflanzen of 1887. The site has no connection to the journals.</p>
    <p><a href="../log/">Editor’s log</a></p>`,
    body: `    <h1 class="sr">Science</h1>
    <div class="views" role="group" aria-label="Layout" hidden>
      <button type="button" data-view="lines" aria-pressed="true">Five lines</button><button type="button" data-view="lead" aria-pressed="false">Lead story</button>
    </div>
    <div class="topics">
${journals.map(({journal, parts: [open, closed]}, index) => `    <section class="topic" id="${journal.toLowerCase()}">
      <h2><img class="banner" src="../${art[journal]}" width="1600" height="210" alt="${journal}"${index ? ' loading="lazy"' : ""}></h2>
${open.map(openWeek).join("\n")}
${closed.length === 0 ? "" : `${renderBlocks(closed.map(closedWeek), 2)}\n`}      <p class="issue"><a href="${issueOf(journal)}">Current issue and cover</a></p>
    </section>`).join("\n")}
    </div>`,
  });
}

// The color of the note, in words: color alone would leave some readers out.
const LEVELS = {green: "All clear", yellow: "Plan around it", red: "Be careful"};

const SKYLINE = {
  alt: "The Philadelphia skyline at dusk",
  credits: [{what: "Philadelphia", by: "King of Hearts", url: "https://commons.wikimedia.org/wiki/File:Philadelphia_from_South_Street_Bridge_July_2016_panorama_3.jpg", license: "CC BY-SA 3.0", license_url: "https://creativecommons.org/licenses/by-sa/3.0/"}],
};

// Today and any warnings are read live when the page opens. The note is written
// each morning, and the page drops it when it gets old.
export function weatherPage(site) {
  const {note, art} = site;
  const official = "https://forecast.weather.gov/MapClick.php?lat=39.9526&amp;lon=-75.1652";
  return layout({
    site, title: `Weather | ${SITE}`, description: "Today in Philadelphia, and anything worth knowing about in the coming days.", root: "../", page: "weather", script: "weather-page.js",
    body: `    <div class="weather" id="weather" data-state="loading">
      <div class="titled">
        <img class="banner" src="../${art.Philadelphia}" width="1600" height="210" alt="${esc(SKYLINE.alt)}">
        <h1>Philadelphia</h1>
      </div>
      <div id="warnings"></div>
      <div class="page">
        <section class="note" id="note" data-level="${note.level}" data-written="${esc(note.written_at)}" data-knew="${esc(note.official_warnings.join("|"))}">
          <h2 id="level">${LEVELS[note.level]}</h2>
          <p id="text">${esc(note.text)}</p>
          <p class="byline" id="byline">Claude, ${checkTime.format(new Date(note.written_at))}</p>
        </section>
        <section class="today">
          <p class="loading" role="status">Getting the forecast…</p>
          <div class="failed" role="alert">
            <p>The National Weather Service isn’t answering right now.</p>
            <p><button type="button" id="retry">Try again</button> <a href="${official}">Open its own forecast page</a></p>
          </div>
          <noscript><p>This page needs JavaScript to read the forecast. <a href="${official}">Open the National Weather Service forecast</a></p></noscript>
          <div class="ready">
            <h2 id="title">Today</h2>
            <p class="date" id="date"></p>
            <p class="temperature" id="temperature"></p>
            <p class="headline" id="summary"></p>
            <p id="detail"></p>
            <table><tbody id="hours"></tbody></table>
            <p class="key" id="key"></p>
            <p class="next" id="next"></p>
          </div>
        </section>
      </div>
    </div>`,
    footer: `<p id="updated"></p>
    <p>Temperatures are in Celsius. Today’s forecast and any warnings come straight from the National Weather Service each time you open this page. The note is written each morning by Claude, an AI, after reading the forecast. It can be wrong or overtaken by a newer forecast, so trust an official warning over it.</p>
    <p><a href="${official}">Full forecast</a></p>${pictureCredits([SKYLINE])}`,
  });
}

const OUTCOME = {added: "Added to", nothing: "Left alone", failed: "Could not be checked"};

export function logPage(site) {
  const {topics, log, checkedAt} = site;
  const names = {science: "Science papers", ...Object.fromEntries(topics.map((topic) => [topic.id, topic.brief.name]))};
  const rules = topics.map(({brief}) => `        <details>
          <summary>${esc(brief.name)}</summary>
          <p>${esc(brief.about)}</p>
          <h3>Adds a story</h3>
          <ul>${brief.adds_a_block.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
          <h3>Leaves it alone</h3>
          <ul>${brief.leaves_it_alone.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
        </details>`);
  const WEATHER = {written: "Note written", failed: "Could not be written"};
  const verdicts = (entry) => `${Object.entries(entry.topics ?? {}).map(([id, result]) => `          <div class="verdict">
            <p>${esc(names[id] ?? id)} <strong class="${result.outcome}">${OUTCOME[result.outcome]}</strong></p>
            <p>${esc(result.note)}</p>
${(result.set_aside ?? []).length === 0 ? "" : `            <details><summary>${result.set_aside.length} set aside</summary><ul>
${result.set_aside.map((item) => `              <li><a href="${esc(item.url)}">${esc(item.title)}</a> ${esc(item.reason)}</li>`).join("\n")}
            </ul></details>\n`}          </div>`).join("\n")}
${entry.weather ? `          <div class="verdict">
            <p>Weather <strong class="${entry.weather.outcome}">${WEATHER[entry.weather.outcome]}</strong></p>
            <p>${esc(entry.weather.note)}</p>
          </div>\n` : ""}`;
  // One line per check: what it added to, and what it could not check.
  const outcome = ({topics: results = {}, weather}) => {
    const which = (wanted) => Object.entries(results).filter(([, result]) => result.outcome === wanted).map(([id]) => names[id] ?? id);
    const failed = [...which("failed"), ...(weather?.outcome === "failed" ? ["the weather"] : [])];
    return [which("added").length > 0 ? `<strong class="added">Added to ${esc(which("added").join(", "))}</strong>` : "", failed.length > 0 ? `<strong class="failed">Could not check ${esc(failed.join(", "))}</strong>` : ""].filter(Boolean).join(". ") || "Nothing added";
  };
  const checks = log.slice(-30).reverse().map((entry, i) => `        <li><details class="check"${i === 0 ? " open" : ""}>
          <summary><time datetime="${esc(entry.checked_at)}">${checkTime.format(new Date(entry.checked_at))}</time> <span>${outcome(entry)}</span></summary>
${verdicts(entry)}        </details></li>`);
  return layout({
    site, title: `Editor’s log | ${SITE}`, description: "What each morning check looked at, and why it did or did not add a story.", root: "../", page: "log", footer: newsFooter("../", checkedAt),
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
