import {isList, isModels} from "../content.mjs";
import {guest} from "../current.mjs";
import {PICKS} from "../papers.mjs";
import {launchName} from "./news.mjs";
import {day, esc, firstSentence, frame, newsFooter, SITE, splitWeeks, TAGLINE} from "./parts.mjs";
import {noteEnds} from "./weather.mjs";

const DAYS = 7; // how old the newest story of a topic may be to stand here
const FEWEST = 3; // topics that are always there, so a quiet week does not leave a hole

// The weather, in one glance: the note's first sentence, what is official, and the
// temperature, which the script reads live. An old note never shows: see front.js.
const sky = ({level, text, written_at: written, official_warnings: knew}) => `      <a class="note sky" id="sky" href="weather/" data-level="${level}" data-until="${noteEnds(written)}" data-knew="${esc(knew.join("|"))}">
        <span class="degrees" id="degrees"></span>
        <span class="advice"><span class="sr">Weather in Philadelphia: </span><strong id="advice">${esc(firstSentence(text))}</strong> <span class="official-line" id="official">${esc(knew[0] ?? "")}</span></span>
      </a>`;

const andMore = (names) => (names.length > 3 ? `${names.slice(0, 2).join(", ")} and ${names.length - 2} more` : names.join(", ").replace(/, (?=[^,]*$)/, " and "));
const byDay = (a, b) => b.day.localeCompare(a.day);

// The newest thing in a topic. Products shown in the same week stand together, and so do
// the models a lab released on one day.
function newest({id, brief, blocks, release, checkedAt}, weekAgo) {
  if (isList({brief})) {
    const shown = blocks.filter(({shown_on: date}) => date >= weekAgo);
    return {id: blocks[0].id, day: blocks[0].shown_on, headline: andMore((shown.length > 0 ? shown : blocks.slice(0, 1)).map(launchName)), last: true};
  }
  if (!isModels({brief})) return {id: blocks[0].id, day: blocks[0].happened_on, headline: blocks[0].headline};
  const releases = blocks.map(({id: row, lab, models}) => {
    const date = models.map((model) => model.released_on).sort().at(-1);
    const names = models.filter((model) => model.released_on === date).map(({name}) => name);
    const family = `${names[0].split(" ")[0]} `;
    return {id: row, day: date, headline: `${lab} releases ${andMore(names.map((name, i) => (i > 0 && name.startsWith(family) ? name.slice(family.length) : name)))}`};
  });
  const other = guest({release, blocks, checkedAt});
  if (other) releases.push({id, day: other.released_on, headline: `${other.lab} releases ${other.model}`});
  return releases.sort(byDay)[0];
}

// One line for each topic that moved this week, newest first. New products come last, as
// they do on the news page.
export function latest(topics, checkedAt) {
  const weekAgo = new Date(Date.parse(checkedAt.slice(0, 10)) - DAYS * 86_400_000).toISOString().slice(0, 10);
  const all = topics.map((topic) => ({topic: topic.brief.name, ...newest(topic, weekAgo)})).sort(byDay);
  return all.filter(({day: date}, i) => i < FEWEST || date >= weekAgo).sort((a, b) => Boolean(a.last) - Boolean(b.last));
}
const story = ({topic, id, day: date, headline}) => `        <li><a href="news/#${id}"><span class="of"><span>${esc(topic)}</span> <span class="age">${day(date)}</span></span> ${esc(headline)}</a></li>`;

// The top five of each journal. A week that has just begun is filled up from the one before.
export const topFive = ({weeks}) => splitWeeks(weeks)[0].flatMap(({picks}) => picks).slice(0, PICKS);
const board = (journal) => {
  const papers = topFive(journal);
  return `        <article class="board">
          <header><h3><a href="science/#${journal.journal.toLowerCase()}">${journal.journal}</a></h3> <p class="age"><span>${day(papers.map(({date}) => date).sort().at(-1))}</span></p></header>
          <div class="rows"><ol>
${papers.map(({line, short}) => `            <li data-short="${esc(short)}">${esc(line)}</li>`).join("\n")}
          </ol></div>
        </article>`;
};

export const frontPage = (site) => frame(site, "", {
  description: TAGLINE,
  scripts: ["front.js"],
  ahead: `  <link rel="preconnect" href="https://api.weather.gov" crossorigin>\n`,
  footer: newsFooter("", site.checkedAt),
  body: `    <h1 class="sr">${SITE}: ${TAGLINE}</h1>
    <div class="front">
${sky(site.note)}
      <section class="latest">
        <h2 class="sr">News</h2>
        <ul>
${latest(site.topics, site.checkedAt).map(story).join("\n")}
        </ul>
      </section>
      <section class="boards">
        <h2 class="sr">Science</h2>
${site.science.journals.filter(({weeks}) => weeks.length > 0).map(board).join("\n")}
      </section>
    </div>`,
});
