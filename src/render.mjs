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

function layout({title, description, root, page, body, checkedAt}) {
  const nav = [["", "News", "home"], ["log/", "Editor’s log", "log"]]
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
  <script src="${root}site.js" defer></script>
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
    ${checkedLine(checkedAt)}
    <p>${SITE} is a proofreader’s mark that means “let it stand”. Claude, an AI, checks the news each morning and adds a story only when something meaningful has happened. It works from the linked reports, which can be wrong, and so can it.</p>
    <p><a href="${root}feed.xml">RSS feed</a></p>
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

const SHOWN = 3; // the newest blocks in each topic; the rest wait behind "Show more"

function renderBlocks(blocks) {
  const render = (items) => items.map((block) => renderBlock(block, blocks)).join("\n");
  const older = blocks.slice(SHOWN);
  return `      <div class="blocks">
${render(blocks.slice(0, SHOWN))}
${older.length === 0 ? "" : `      <details class="more">
        <summary><span class="closed">Show ${older.length} more</span><span class="opened">Show fewer</span><span class="fresh" hidden>New</span></summary>
${render(older)}
      </details>\n`}      </div>`;
}

export function homePage({topics, checkedAt}) {
  return layout({
    title: SITE, description: TAGLINE, root: "", page: "home", checkedAt,
    body: `    <h1 class="sr">${SITE}: ${TAGLINE}</h1>
${topics.map(({id, brief, blocks}) => `    <section class="topic" id="${id}">
      <h2>${esc(brief.name)}</h2>
      <p class="about">${esc(brief.about)}</p>
${renderBlocks(blocks)}
    </section>`).join("\n")}`,
  });
}

const OUTCOME = {added: "Added to", nothing: "Left alone", failed: "Could not be checked"};

export function logPage({topics, log, checkedAt}) {
  const names = Object.fromEntries(topics.map((topic) => [topic.id, topic.brief.name]));
  const rules = topics.map(({brief}) => `        <details>
          <summary>${esc(brief.name)}</summary>
          <h3>Adds a story</h3>
          <ul>${brief.adds_a_block.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
          <h3>Leaves it alone</h3>
          <ul>${brief.leaves_it_alone.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
        </details>`);
  const checks = log.slice(-30).reverse().map((entry) => `        <li>
          <h3><time datetime="${esc(entry.checked_at)}">${checkTime.format(new Date(entry.checked_at))}</time></h3>
${Object.entries(entry.topics).map(([id, result]) => `          <div class="verdict">
            <p>${esc(names[id] ?? id)} <strong class="${result.outcome}">${OUTCOME[result.outcome]}</strong></p>
            <p>${esc(result.note)}</p>
${(result.set_aside ?? []).length === 0 ? "" : `            <details><summary>${result.set_aside.length} set aside</summary><ul>
${result.set_aside.map((item) => `              <li><a href="${esc(item.url)}">${esc(item.title)}</a> ${esc(item.reason)}</li>`).join("\n")}
            </ul></details>\n`}          </div>`).join("\n")}
        </li>`);
  return layout({
    title: `Editor’s log | ${SITE}`, description: "What each morning check looked at, and why it did or did not add a story.", root: "../", page: "log", checkedAt,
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
