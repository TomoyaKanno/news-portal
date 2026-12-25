// What every page shares: escaping, dates, the frame around the content.
import {slug} from "../content.mjs";
import {PICKS} from "../papers.mjs";

export const SITE = "Stet";
export const TAGLINE = "A few things worth following, updated only when something real happens.";

const ENTITIES = {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"};
export const esc = (text) => String(text).replace(/[&<>"']/g, (char) => ENTITIES[char]);

const dayYear = new Intl.DateTimeFormat("en-US", {dateStyle: "long", timeZone: "UTC"});
const dayMonth = new Intl.DateTimeFormat("en-US", {month: "long", day: "numeric", timeZone: "UTC"});
const dayTime = new Intl.DateTimeFormat("en-US", {month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York"});
const thisYear = new Intl.DateTimeFormat("en-US", {year: "numeric", timeZone: "America/New_York"}).format(new Date());
const written = (date, format) => `<time datetime="${date}">${format.format(new Date(`${date}T00:00:00Z`))}</time>`;

// The site is built every morning, so "this year" is never more than a day behind.
export const day = (date) => written(date, date.startsWith(thisYear) ? dayMonth : dayYear);
export const shortDay = (date) => written(date, dayMonth);
export const firstSentence = (text) => /^.+?[.!?](?=\s|$)/.exec(text)?.[0] ?? text;
export const today = () => new Intl.DateTimeFormat("en-CA", {timeZone: "America/New_York"}).format(new Date());
export const moment = (time) => dayTime.format(new Date(time));

export const checkedLine = (checkedAt) => `<p class="checked" data-checked="${esc(checkedAt)}">Last checked ${moment(checkedAt)} Eastern.</p>`;

export const newsFooter = (root, checkedAt) => `${checkedLine(checkedAt)}
    <p>${SITE} is a proofreader’s mark that means “let it stand”. Claude, an AI, checks the news each morning and adds a story only when something meaningful has happened. It works from the linked reports, which can be wrong, and so can it.</p>
    <p><a href="${root}feed.xml">RSS feed</a> <a href="${root}log/">Editor’s log</a></p>`;

const credit = ({what, by, url, license, license_url: terms}) => `<a href="${esc(url)}">${esc(what)}</a> by ${esc(by)} (<a href="${esc(terms)}">${esc(license)}</a>)`;

// The licenses ask for the names, the links and the note about changes.
export function pictureCredits(pictures) {
  const credits = pictures.flatMap((picture) => picture?.credits ?? []);
  if (credits.length === 0) return "";
  const [photos, shared] = credits.length === 1 ? ["photo", "The altered picture is shared under the same license."] : ["photos", "The altered pictures are shared under the same licenses."];
  return `
    <p class="credits">Header ${photos}, cut out and altered: ${credits.map(credit).join(", ")}.${credits.some(({license}) => license.includes("-SA")) ? ` ${shared}` : ""}</p>`;
}

// A title laid over its picture.
export const titled = (level, title, picture, address) => `<div class="titled">
        <img class="banner" src="${address}" width="1600" height="210" alt="${esc(picture.alt)}">
        <h${level}>${esc(title)}</h${level}>
      </div>`;

// `blocks` are already markup. The newest are on show; the rest wait behind "Show more".
export function blockList(blocks, shown = blocks.length, between = "") {
  const older = blocks.slice(shown);
  return `      <div class="blocks">
${blocks.slice(0, shown).join("\n")}
${between}${older.length === 0 ? "" : `      <details class="more reveal">
        <summary><span class="closed">Show ${older.length} more</span><span class="opened">Show fewer</span><span class="fresh" hidden>New</span></summary>
${older.join("\n")}
      </details>\n`}      </div>`;
}

// Five picks are always on show. A week that has just begun may have one or two,
// so the week before stays open with it.
export function splitWeeks(weeks) {
  let shown = 0;
  let count = 0;
  while (count < weeks.length && shown < PICKS) shown += weeks[count++].picks.length;
  return [weeks.slice(0, count), weeks.slice(count)];
}

// What makes a block new to a reader. A lab's row is new with each model, and with
// each thing that is said about the next one.
export const marksOf = ({id, lab, models = [{id}], next = []}) => [...models.map((model) => model.id), ...next.map(({when, said_on: said}) => slug(`${lab} ${said} ${when}`))];

// What a page holds now, for the dot on its tab. The older weeks of papers are
// left out, because a new pick there is rare and small.
const HOLDS = {
  "news/": ({topics}) => topics.flatMap(({blocks}) => blocks.flatMap(marksOf)),
  "science/": ({science}) => science.journals.flatMap(({weeks}) => splitWeeks(weeks)[0].flatMap(({picks}) => picks.map(({doi}) => doi))),
};
const TABS = [["", "Today"], ["news/", "News"], ["science/", "Science"], ["weather/", "Weather"]];

function tab(site, page, root, [href, label]) {
  const address = `${root}${href}` || "./";
  const release = href === "news/" ? site.topics.find((topic) => topic.release)?.release.released_on : null; // for the dot that the plane brings
  const more = release ? ` data-release="${release}"` : "";
  if (href === page) return `<a href="${address}" aria-current="page"${more}>${label}</a>`;
  if (!HOLDS[href]) return `<a href="${address}">${label}</a>`;
  return `<a href="${address}" data-holds="${esc(HOLDS[href](site).join(" "))}"${more}>${label}<span class="dot" hidden><span class="sr"> (new)</span></span></a>`;
}

// Nothing on a page comes from anywhere else, except the forecast. Links do not
// tell other sites where the reader came from.
const POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; manifest-src 'self'; connect-src 'self' https://api.weather.gov https://api.open-meteo.com; base-uri 'none'; form-action 'none'";

// `page` is the page's own folder, such as "science/", or "" for the front page.
export function frame(site, page, {title, description, body, footer, scripts = ["site.js"], ahead = ""}) {
  const root = page === "" ? "" : "../";
  const own = ["nav.js", ...scripts];
  const needed = [...new Set(own.flatMap(site.imports))].filter((file) => !own.includes(file)); // announced at once, so a slow phone does not find them one by one
  const others = page !== "" && TABS.some(([href]) => href === page) ? TABS.filter(([href]) => href !== page) : []; // the front page is a way on by itself
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="${POLICY}">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title ? `${title} | ${SITE}` : SITE)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="robots" content="noindex">
  <meta name="referrer" content="no-referrer">
  <meta property="og:title" content="${esc(title ?? SITE)}">
  <meta property="og:description" content="${esc(description)}">
  <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#161c29" media="(prefers-color-scheme: dark)">
  <meta name="apple-mobile-web-app-title" content="${SITE}">
  <link rel="icon" href="${root}icon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="${root}icon-180.png">
  <link rel="manifest" href="${root}app.webmanifest">
  <link rel="alternate" type="application/rss+xml" title="${SITE}" href="${root}feed.xml">
  <link rel="preload" href="${root}fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
${page === "" ? "" : `  <link rel="preload" href="${root}fonts/literata.woff2" as="font" type="font/woff2" crossorigin fetchpriority="low">\n`}  <link rel="stylesheet" href="${root}site.css">
${ahead}${needed.map((file) => `  <link rel="modulepreload" href="${root}${file}">\n`).join("")}${own.map((file) => `  <script type="module" src="${root}${file}" blocking="render"></script>`).join("\n")}
</head>
<body>
  <header class="masthead">
    <a class="wordmark" href="${root || "./"}">${SITE}</a>
    <nav aria-label="Main">
      ${TABS.map((item) => tab(site, page, root, item)).join("\n      ")}
    </nav>
  </header>
  <main>
${body}
  </main>
${others.length === 0 ? "" : `  <nav class="onward" aria-label="Other pages">
    ${others.map((item) => tab(site, page, root, item)).join("\n    ")}
  </nav>\n`}  <footer>
    ${footer}
  </footer>
</body>
</html>
`;
}
