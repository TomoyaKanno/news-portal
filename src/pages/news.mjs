import {isList, isModels} from "../content.mjs";
import {NEWEST, NEWEST_LISTED} from "../current.mjs";
import {blockList, day, esc, frame, marksOf, newsFooter, pictureCredits, SITE, TAGLINE, titled, today} from "./parts.mjs";
import {noteEnds} from "./weather.mjs";
import {ageOf} from "../site/cards.js";

// Each link is named after its publisher, so a reader can judge a claim at a glance.
const cites = (item, sources) => `<span class="cites">${item.sources.map((id) => {
  const {publisher, title, url, language} = sources[id];
  return `<a href="${esc(url)}" title="${esc(title)}">${esc(publisher)}${language ? ` (in ${esc(language)})` : ""}</a>`;
}).join(" ")}</span>`;

function renderBlock(block, blocks) {
  const {sources, edit, correction} = block;
  const before = blocks.find((item) => item.id === block.follows);
  const after = blocks.findLast((item) => item.follows === block.id);
  const link = (item) => `<a href="#${item.id}">${esc(item.headline)}</a>`;
  return `      <details class="block" id="${block.id}">
        <summary>
          <span class="when">${day(block.happened_on)}<span class="fresh" hidden>New</span></span>
          <h3>${esc(block.headline)}</h3>${edit ? `
          <span class="glance">${esc(edit.subject)}: <del><span class="sr">was </span>${esc(edit.was)}</del> <ins><span class="sr">now </span>${esc(edit.now)}</ins></span>` : ""}
        </summary>
        <div class="inside">
${[
    correction && `<p class="correction">Corrected ${day(correction.date)}: ${esc(correction.text)} ${cites(correction, sources)}</p>`,
    after && `<p class="thread">Since then: ${link(after)}</p>`,
    ...block.body.map((item) => `<p>${esc(item.text)} ${cites(item, sources)}</p>`),
    before && `<p class="thread">Before this: ${link(before)}</p>`,
    block.added_on !== block.happened_on && `<p class="added">Added to this page ${day(block.added_on)}</p>`,
  ].filter(Boolean).map((line) => `          ${line}`).join("\n")}
        </div>
      </details>`;
}

// One line for a launch. A blue dot says it is new here, because the word is taken.
const KIND = {new: "New", refresh: "Refresh"};
const launchName = ({maker, model}) => `${maker} ${model}`;
const renderLaunch = (launch) => `      <div class="launch" id="${launch.id}">
        <h3><a href="${esc(launch.source.url)}" title="${esc(`${launch.source.publisher}: ${launch.source.title}`)}">${esc(launchName(launch))}</a><span class="fresh dot" hidden><span class="sr"> (added since your last visit)</span></span></h3>
        <span class="kind" data-kind="${launch.kind}">${KIND[launch.kind]}</span>
      </div>`;

// The labs share one tile, with one line for each. The newest model stands in it, and the
// others are cards beside it, which the script puts in a pile. It also counts the days
// again where the reader is, so the numbers are right between two mornings. When the next
// model is expected, what was said about it, and where the release dates come from waits
// inside. The first word of a name tells the lab, so it gives way to a logo if there is one.
const daysUntil = (today, date) => Math.round((Date.parse(today) - Date.parse(date)) / 86_400_000);
const from = ({publisher, title, url}, text = esc(publisher)) => `<a href="${esc(url)}" title="${esc(text === esc(publisher) ? title : `${publisher}: ${title}`)}">${text}</a>`;
const familyOf = (name) => /^[A-Za-z]+[ -](?=.)/.exec(name)?.[0] ?? "";
const renderModel = ({released_on: date}, name, today, kind, logo = "", mark = "") => `<p ${kind}><strong>${logo}${esc(name)}</strong>${mark} <span class="days"><span data-since="${date}">${daysUntil(today, date)}</span><span class="unit" aria-hidden="true">d</span><span class="sr"> days since release</span></span></p>`;
const renderLogo = ({light, dark}) => `<picture>${dark ? `<source srcset="${dark}" media="(prefers-color-scheme: dark)">` : ""}<img class="logo" src="${light}" alt=""></picture>`;
const renderLab = ({models: [newest, ...others], ...row}, today, logo) => {
  const family = familyOf(newest.name);
  const short = (name) => (name.startsWith(family) ? name.slice(family.length) : name);
  return `        <details class="model" id="${row.id}" data-marks="${marksOf({...row, models: [newest, ...others]}).join(" ")}">
          <summary>
            <h3 class="sr">${esc(row.lab)}</h3>
            ${renderModel(newest, logo ? short(newest.name) : newest.name, today, 'class="newest"', logo && renderLogo(logo), '<span class="fresh dot" hidden><span class="sr"> (something new since your last visit)</span></span>')}${others.length === 0 ? "" : `
            <div class="cards">
${others.map((model) => `              ${renderModel(model, short(model.name), today, `class="card" data-age="${ageOf(daysUntil(today, model.released_on))}"`)}`).join("\n")}
            </div>`}
          </summary>
          <div class="inside">
            <p class="expected">Next: ${esc(row.expected)}</p>
${row.next.length === 0 ? '            <p class="nothing">Nothing credible about the next one yet.</p>' : `            <ul class="rumors">
${row.next.map(({when, what, said_on: said, source}) => `              <li><strong>${esc(when)}</strong> <div><p>${esc(what)}</p> <p class="from">${from(source)}, ${day(said)}</p></div></li>`).join("\n")}
            </ul>`}
            <p class="from released">Released: ${[newest, ...others].map(({name, released_on: date, source}) => `<span>${esc(name)} on ${from(source, day(date))}</span>`).join(", ")}</p>
          </div>
        </details>`;
};
const labTable = (rows, today, logos) => `      <div class="labs">
${rows.map((row) => renderLab(row, today, logos[row.lab])).join("\n")}
      </div>`;

// The next known date stands where the future belongs, above the newest story. The
// later ones wait their turn: the script moves on when a date has passed, so the
// page never calls something old "coming up".
const comingUp = ({coming_up: ahead}) => ahead.map(({when, until, what, source}, i) => `      <p class="ahead" data-until="${until}"${i === 0 ? "" : " hidden"}><span class="when">Coming up: ${esc(when)}</span> <a href="${esc(source.url)}" title="${esc(`${source.publisher}: ${source.title}`)}">${esc(what)}</a></p>\n`).join("");

const storySoFar = ({story}) => `      <details class="story reveal">
        <summary><span>The story so far</span></summary>
        <p>${esc(story.text)}</p>
        <p class="added">Written ${day(story.written_on)}</p>
      </details>\n`;

// On a day that calls for it, the first sentence of the weather note stands above
// the news until the reader has seen the note itself. A calm day says nothing.
const ABOVE_NEWS = {yellow: "Weather to plan around", red: "Dangerous weather"};
const headsUp = ({level, text, written_at: written, official_warnings: knew}) => (ABOVE_NEWS[level] ? `    <a class="note heads-up" href="weather/" data-level="${level}" data-written="${esc(written)}" data-until="${noteEnds(written)}" data-knew="${esc(knew.join("|"))}" hidden><strong>${ABOVE_NEWS[level]}:</strong> <span>${esc(/^.+?[.!?](?=\s|$)/.exec(text)?.[0] ?? text)}</span></a>\n` : "");

export const newsPage = (site) => frame(site, "", {
  description: TAGLINE,
  footer: newsFooter("", site.checkedAt) + pictureCredits(site.topics.map(({brief}) => brief.picture)),
  body: `    <h1 class="sr">${SITE}: ${TAGLINE}</h1>
${headsUp(site.note)}    <div class="topics">
${site.topics.map(({id, brief, now, blocks}) => `    <section class="topic${isModels({brief}) ? " soft" : ""}" id="${id}">
      ${brief.picture ? titled(2, brief.name, brief.picture, site.art[id]) : `<h2 class="plain">${esc(brief.name)}</h2>`}
${isModels({brief}) ? labTable(blocks, today(), site.logos) : isList({brief})
    ? blockList(blocks.map(renderLaunch), NEWEST_LISTED)
    : comingUp(now) + blockList(blocks.map((block) => renderBlock(block, blocks)), NEWEST, storySoFar(now))}
    </section>`).join("\n")}
    </div>`,
});

// One entry per block. A quiet morning adds nothing.
export function feed({topics}, siteUrl) {
  const headline = (block) => block.headline ?? (block.lab ? `${block.lab} releases ${block.name}` : null) ?? `${launchName(block)} (${KIND[block.kind].toLowerCase()})`;
  const entries = topics.flatMap(({brief, blocks}) => blocks.flatMap((block) => block.models?.map((model) => ({...model, lab: block.lab, added_on: model.released_on, row: block.id})) ?? [block]).map((block) => ({brief, block})))
    .sort((a, b) => b.block.added_on.localeCompare(a.block.added_on) || b.block.id.localeCompare(a.block.id)).slice(0, 40)
    .map(({brief, block}) => `  <item>
    <title>${esc(`${brief.name}: ${headline(block)}`)}</title>
    <link>${siteUrl}#${block.row ?? block.id}</link>
    <guid isPermaLink="false">${brief.id}/${block.id}</guid>
    <pubDate>${new Date(`${block.added_on}T11:00:00Z`).toUTCString()}</pubDate>
    <description>${esc(block.body?.[0].text ?? headline(block))}</description>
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
