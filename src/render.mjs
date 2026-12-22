// Turns checked content into plain HTML pages. Every page works without scripts.
const SITE = "Stet";
const TAGLINE = "Stories that change only when the facts do.";

const ENTITIES = {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"};
export const esc = (text) => String(text).replace(/[&<>"']/g, (char) => ENTITIES[char]);

const longDate = new Intl.DateTimeFormat("en-US", {dateStyle: "long", timeZone: "UTC"});
const checkTime = new Intl.DateTimeFormat("en-US", {month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York"});
export const formatDate = (date) => longDate.format(new Date(`${date}T00:00:00Z`));
const time = (date) => `<time datetime="${date}">${formatDate(date)}</time>`;
const slugDate = (slug) => slug.slice(0, 10);

// Each link is named after its publisher, so a reader can judge a claim at a glance.
function cites(item, sources) {
  const links = item.sources.map((id) => {
    const {publisher, title, url, language} = sources[id];
    return `<a href="${esc(url)}" title="${esc(title)}">${esc(publisher)}${language ? ` (in ${esc(language)})` : ""}</a>`;
  });
  return `<span class="cites">${links.join(", ")}</span>`;
}

const checkedLine = (checkedAt) => `<p class="checked" data-checked="${esc(checkedAt)}">Last checked ${checkTime.format(new Date(checkedAt))} Eastern.</p>`;

const change = ({edit}) => `<dl class="edit">
      <dt>${esc(edit.subject)}</dt>
      <dd><del><span class="sr">Was: </span>${esc(edit.was)}</del></dd>
      <dd><ins><span class="sr">Now: </span>${esc(edit.now)}</ins></dd>
    </dl>`;

function layout({title, description, root, page, body, checkedAt}) {
  const nav = [["", "Stories", "home"], ["log/", "Editor’s log", "log"]]
    .map(([href, label, id]) => `<a href="${root}${href}"${page === id ? ' aria-current="page"' : ""}>${label}</a>`).join("\n      ");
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
<body data-page="${page}">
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
    ${page === "home" ? "" : checkedLine(checkedAt)}
    <p>${SITE} is a proofreader’s mark that means “let it stand”. Claude, an AI, checks the news each morning and rewrites a story only when something in it is no longer true or complete. It works from the linked reports, which can be wrong, and so can it.</p>
    <p><a href="${root}feed.xml">RSS feed of changes</a></p>
  </footer>
</body>
</html>
`;
}

export function homePage({stories, checkedAt}) {
  const items = stories.map(({id, brief, current}) => `    <article class="story" data-story="${id}" data-version="${current.slug}">
      <div class="telling">
        <p class="topic">${esc(brief.topic)}<span class="fresh" hidden>Changed since your last visit</span></p>
        <h2><a href="stories/${id}/">${esc(current.headline)}</a></h2>
        <p class="summary">${esc(current.summary)}</p>
      </div>
      <div class="latest">
        ${change(current)}
        <p class="stands">Unchanged since ${time(current.changed_on)}</p>
      </div>
    </article>`);
  return layout({
    title: SITE, description: TAGLINE, root: "", page: "home", checkedAt,
    body: `    <div class="intro">
      <h1>${TAGLINE}</h1>
      ${checkedLine(checkedAt)}
    </div>
${items.join("\n")}`,
  });
}

export function storyPage(story, version) {
  const {id, brief, versions, current} = story;
  const isCurrent = version === current;
  const {sources} = version;
  const root = isCurrent ? "../../" : "../../../";
  const older = versions.filter((item) => item !== version).reverse();
  const link = (item) => (item === current ? (isCurrent ? "./" : "../") : `${isCurrent ? "" : "../"}${item.slug}/`);

  const notice = isCurrent ? "" : `    <p class="old">This is an earlier version, written ${formatDate(slugDate(version.slug))}. <a href="../">Read the current story</a></p>\n`;
  const earlier = older.length === 0 ? "" : `      <section>
        <h2>${isCurrent ? "Earlier versions" : "Other versions"}</h2>
        <ul class="versions">
${older.map((item) => `          <li><a href="${link(item)}">${formatDate(slugDate(item.slug))}</a> ${esc(item.headline)}</li>`).join("\n")}
        </ul>
      </section>\n`;

  return layout({
    title: `${version.headline} | ${SITE}`, description: version.summary, root, page: "story", checkedAt: story.checkedAt,
    body: `${notice}    <article class="full" data-story="${id}" data-version="${isCurrent ? version.slug : ""}">
      <header>
        <p class="topic">${esc(brief.topic)}</p>
        <h1>${esc(version.headline)}</h1>
        <p class="summary">${esc(version.summary)}</p>
      </header>
      <aside class="latest">
        <h2>What changed</h2>
        ${change(version)}
        <p class="why">${esc(version.why)} ${cites(version.edit, sources)}</p>
        <p class="stands">${isCurrent ? "Unchanged since" : "Changed"} ${time(version.changed_on)}</p>
      </aside>
      <div class="prose">
${version.body.map((item) => `        <p>${esc(item.text)} ${cites(item, sources)}</p>`).join("\n")}
      </div>
      <section class="facts">
        <h2>Where it stands</h2>
        <dl>
${(version.facts ?? []).map((item) => `          <div><dt>${esc(item.label)}</dt><dd>${esc(item.value)} ${cites(item, sources)}</dd></div>`).join("\n")}
        </dl>
      </section>
      <section>
        <h2>What would change this story</h2>
        <ul class="watch">
${(version.watch ?? []).map((item) => `          <li>${esc(item.what)} <span class="when">${esc(item.when)}</span></li>`).join("\n")}
        </ul>
      </section>
      <section>
        <h2>How it got here</h2>
        <ol class="timeline">
${(version.timeline ?? []).map((item) => `          <li>${time(item.date)}<p>${esc(item.text)} ${cites(item, sources)}</p></li>`).reverse().join("\n")}
        </ol>
      </section>
${earlier}    </article>`,
  });
}

const OUTCOME = {first: "First version written", unchanged: "Left alone", updated: "Changed", failed: "Could not be checked"};

export function logPage({stories, log, checkedAt}) {
  const names = Object.fromEntries(stories.map((story) => [story.id, story.brief.topic]));
  const rules = stories.map(({id, brief}) => `      <details>
        <summary>${esc(brief.topic)}</summary>
        <p>${esc(brief.question)}</p>
        <h3>Changes the story</h3>
        <ul>${brief.changes_the_story.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
        <h3>Leaves it alone</h3>
        <ul>${brief.leaves_it_alone.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
      </details>`);
  const checks = log.slice(-30).reverse().map((entry) => `      <li>
        <h3><time datetime="${esc(entry.checked_at)}">${checkTime.format(new Date(entry.checked_at))}</time></h3>
${Object.entries(entry.stories).map(([id, result]) => `        <div class="verdict">
          <p><a href="../stories/${id}/">${esc(names[id] ?? id)}</a> <strong class="${result.outcome}">${OUTCOME[result.outcome]}</strong></p>
          <p>${esc(result.note)}</p>
${(result.set_aside ?? []).length === 0 ? "" : `          <details><summary>${result.set_aside.length} set aside</summary><ul>
${result.set_aside.map((item) => `            <li><a href="${esc(item.url)}">${esc(item.title)}</a> ${esc(item.reason)}</li>`).join("\n")}
          </ul></details>`}
        </div>`).join("\n")}
      </li>`);
  return layout({
    title: `Editor’s log | ${SITE}`, description: "What each morning check looked at, and why it did or did not change a story.", root: "../", page: "log", checkedAt,
    body: `    <div class="desk">
      <h1>Editor’s log</h1>
      <p class="summary">You never need to read this. It is here for the days you wonder why a story did or didn’t change.</p>
      <section>
      <h2>What counts as a change</h2>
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

// One entry per real change. A quiet morning adds nothing.
export function feed({stories}, siteUrl) {
  const entries = stories.flatMap((story) => story.versions.map((version) => ({story, version})))
    .sort((a, b) => b.version.slug.localeCompare(a.version.slug)).slice(0, 40)
    .map(({story, version}) => {
      const url = `${siteUrl}stories/${story.id}/${version === story.current ? "" : `${version.slug}/`}`;
      return `  <item>
    <title>${esc(version.headline)}</title>
    <link>${url}</link>
    <guid isPermaLink="false">${story.id}/${version.slug}</guid>
    <pubDate>${new Date(`${slugDate(version.slug)}T11:00:00Z`).toUTCString()}</pubDate>
    <description>${esc(`${version.edit.subject}: was “${version.edit.was}”, now “${version.edit.now}”. ${version.summary}`)}</description>
  </item>`;
    });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <title>${SITE}</title>
  <link>${siteUrl}</link>
  <description>${TAGLINE}</description>
${entries.join("\n")}
</channel></rss>
`;
}
