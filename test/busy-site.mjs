// Made-up content that uses every feature at the limit of the rules: the longest
// headlines, a correction, a topic with one story and no picture, a week that has
// just begun, a dangerous day. The browser checks run on it, so a quiet week of real
// news cannot hide a broken feature. It obeys the same rules as real content.
import {ROOM} from "../src/site/board.js";
import {lampsWide} from "../src/site/sign.js";

export const TODAY = "2027-03-10"; // a Wednesday
export const NOW = Date.parse(`${TODAY}T08:00:00-05:00`);
const written = (hour) => `${TODAY}T0${hour}:00:00-05:00`;
const daysAgo = (days) => new Date(Date.parse(TODAY) - days * 86_400_000).toISOString().slice(0, 10);
const cut = (text, length) => text.repeat(9).slice(0, length - 1).trimEnd().padEnd(length, "n");
const sentence = (count) => `${Array.from({length: count}, (_, i) => ["Regulators", "said", "the", "extraordinarily", "long", "certification", "programme", "would", "take", "another", "year"][i % 11]).join(" ")}.`;

const widest = () => { // for the board: as many lamps as there is room for
  let text = "Mammoths swim across swamps";
  while (lampsWide(`${text}i`) <= ROOM) text += "i";
  return text;
};

let sources = 0;
const source = (date, more = {}) => ({publisher: "Example News", title: "A report", url: `https://example.com/${++sources}`, date, ...more});
function block(days, name, changes = {}) {
  const date = daysAgo(days);
  return {
    id: `${date}-${name}`, happened_on: date, added_on: date, headline: `Something happened ${days} days ago`,
    body: [{text: sentence(20), sources: ["a"]}], sources: {a: source(date)}, ...changes,
  };
}
const ahead = (days, what) => ({when: `In ${days} days`, until: daysAgo(-days), what, source: source(daysAgo(30))});
const now = (blocks, coming_up = [], words = 40) => ({story: {text: sentence(words), written_on: TODAY, rests_on: [blocks[0].id]}, coming_up});
const topic = (id, name, blocks, more = {}) => ({
  id, blocks, checkedAt: written(6), now: more.format ? null : more.now ?? now(blocks),
  brief: {id, name, about: "A made-up topic.", adds_a_block: ["Something large"], leaves_it_alone: ["Something small"], searches: ["example"], ...(more.picture && {picture: more.picture}), ...(more.format && {format: more.format})},
});

const first = block(90, "where-it-began"); // its last day on the page
const crowded = [
  block(0, "today", {
    headline: cut("Regulators postpone the certification again after an inspection ", 90), follows: first.id,
    edit: {subject: "First deliveries of the largest version", was: "Between October 2027 and March 2028", now: "Not before the second half of 2029", sources: ["a"]},
    body: [{text: sentence(70), sources: ["a", "b"]}, {text: sentence(70), sources: ["b", "c"]}],
    sources: {a: source(TODAY, {publisher: "Frankfurter Allgemeine Zeitung, citing Reuters", language: "German"}), b: source(TODAY, {publisher: "Ministry of Economy, Trade and Industry"}), c: source(TODAY)},
  }),
  block(1, "yesterday", {
    added_on: TODAY, correction: {date: TODAY, text: "An earlier version gave the wrong number.", sources: ["b"]},
    sources: {a: source(daysAgo(1)), b: source(TODAY)},
  }),
  ...[9, 20, 41, 60, 75].map((days) => block(days, `story-${days}`)),
  first,
  ...[91, 160].map((days) => block(days, `gone-${days}`)),
];
const tongueTwister = [block(3, "long-words", {headline: "Donaudampfschifffahrtsgesellschaft und Rindfleischetikettierungsgesetz"})];

const launches = Array.from({length: 24}, (_, i) => {
  const day = daysAgo(i * 4);
  const [maker, model] = i === 1 ? ["Mercedes-Benz", "AMG GT 4-Door Electric Wagon".slice(0, 26)] : ["Example", `Roadster ${i}`];
  return {id: `${day}-roadster-${i}`, shown_on: day, added_on: day, kind: i % 3 ? "refresh" : "new", maker, model, source: {publisher: "Example Post", title: "A launch", url: `https://example.com/launch/${i}`}};
});

const rumor = (days, when) => ({when, what: sentence(24), said_on: daysAgo(days), source: {publisher: "The Example Gazette", title: "A report", url: `https://example.com/rumor/${days}`}});
const model = (days, name) => ({id: `${daysAgo(days)}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, name, released_on: daysAgo(days), source: {publisher: "Example Post", title: "A release", url: "https://example.com/release"}});
const labs = [
  {lab: "Example AI", expected: "week of September 21", models: [model(0, "Model 7.7 Colossus-XXL"), model(1, "Model 7.6 Titanic-Lite"), model(99, "Model 7.5 Mini"), model(100, "Model 7.4 Tiny"), model(1234, "Model 6.5 Flash-Lite 8")], next: [rumor(1, "Week of September 21"), rumor(9, "Early 2027"), rumor(9, "No date")]},
  {lab: "Anthropic", expected: "no date yet", models: [model(1, "Claude Fable 5.2")], next: []},
  {lab: "OpenAI", expected: "around mid-2027", models: [model(48, "GPT-6.3 Astra"), model(48, "GPT-6.3 Sol")], next: [rumor(30, "Around mid-2027")]},
].map((row) => ({...row, id: row.lab.toLowerCase().replace(" ", "-")}));

const paper = (doi, date, more = {}) => ({doi, title: "Trapping CO_2_ with ^13^C-labelled frameworks in unusually long and hyphenated-everything conditions", author: "Maximiliane Schwarzenegger-Leutheusser", lab: "Aikaterini Papadopoulou-Konstantinidis", date, ...more});
const pick = (doi, date) => paper(doi, date, {line: cut("A new material pulls carbon dioxide from the air ", 70), short: widest(), org: "The University of Texas MD Anderson Cancer Center", lab_org: "Max Planck Institute for Evolutionary Anthropology", summary: sentence(30)});
const week = (journal, doi, monday, picks, others) => ({
  journal, week: monday,
  picks: Array.from({length: picks}, (_, i) => pick(doi(monday, i), monday)),
  others: Array.from({length: others}, (_, i) => {
    const {author, lab, title, doi: id, date} = paper(doi(monday, 50 + i), monday);
    if (i === 0) return {doi: id, title: "A title that only just has to go by on the sign", author: "A Name", corresponding: ["A Name"], org: "MIT", date}; // the first, so that no check waits long for it
    return {doi: id, title, author, corresponding: [lab, "Someone Else", "A Third"], lab, org: "Max Planck Institute for Evolutionary Anthropology", date};
  }),
});
const nature = (monday, i) => `10.1038/s41586-027-${monday.slice(5).replace("-", "")}${i}-x`;
const science = (monday, i) => `10.1126/science.b${monday.slice(5).replace("-", "")}${i}`;
const MONDAY = 2; // days ago

export const busySite = () => ({
  topics: [
    topic("aviation", "Commercial Aviation", crowded, {
      picture: {alt: "Two planes", credits: [{what: "Two planes", by: "Someone", url: "https://example.com/photo", license: "CC BY 4.0", license_url: "https://example.com/license"}]},
      now: now(crowded, [ahead(5, cut("A committee votes on whether the money may be spent this year ", 80)), ahead(12, "The company reports its results"), ahead(12, "A second thing on the same day")], 95),
    }),
    topic("one-story", "Semiconductor export controls in Asia", tongueTwister),
    topic("two-stories", "Rail", [block(15, "second"), block(40, "earlier")], {now: now([block(15, "second")], [ahead(1, "A decision")])}),
    topic("four-stories", "Fusion", [4, 30, 31, 32].map((days) => block(days, `fusion-${days}`))),
    topic("launches", "New products", launches, {format: "launches"}),
    topic("models", "Frontier models", labs, {format: "models"}),
    topic("quiet", "Tidal power", [100, 130, 200, 300].map((days) => block(days, `tidal-${days}`))),
  ],
  science: {
    id: "science", checkedAt: written(6), total: 0,
    journals: [
      {journal: "Nature", weeks: [week("Nature", nature, daysAgo(MONDAY), 2, 0), ...[1, 2, 3, 4, 5].map((n) => week("Nature", nature, daysAgo(MONDAY + 7 * n), 5, n === 1 ? 26 : 1))]},
      {journal: "Science", weeks: [week("Science", science, daysAgo(MONDAY), 5, 60)]},
      {journal: "Cell", weeks: []},
    ],
  },
  log: Array.from({length: 35}, (_, i) => ({
    checked_at: `${daysAgo(34 - i)}T06:00:00-05:00`,
    topics: {
      aviation: {outcome: i % 3 ? "nothing" : "added", note: sentence(12), set_aside: [{title: "A minor thing", url: "https://example.com/minor", reason: "Too small."}]},
      "one-story": {outcome: i % 5 ? "nothing" : "failed", note: sentence(8)}, science: {outcome: "added", note: sentence(8)},
    },
    weather: {outcome: i % 5 ? "written" : "failed", note: sentence(10)},
  })),
  note: {
    level: "red", written_at: written(6), forecast_issued_at: written(4), official_warnings: ["Blizzard Warning"],
    text: "Stay off the roads from Wednesday evening until Thursday noon. A blizzard brings 40 cm of snow, wind that can bring down trees, and cold that is dangerous within minutes.",
  },
});
