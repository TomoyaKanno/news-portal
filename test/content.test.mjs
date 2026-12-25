import assert from "node:assert/strict";
import {test} from "node:test";
import {blockProblems, briefProblems, launchProblems, loadContent, logProblems, modelProblems, nowProblems, releaseProblems, siteProblems} from "../src/content.mjs";
import {journalOf, paperProblems, repeatedPapers, weekOf, peopleOf, placeOf, whoWrote} from "../src/papers.mjs";
import {esc, splitWeeks} from "../src/pages/parts.mjs";
import {latest, topFive} from "../src/pages/front.mjs";
import {current, currentBlocks} from "../src/current.mjs";
import {ageOf} from "../src/site/cards.js";
import {busySite, NOW} from "./busy-site.mjs";

const ID = "2027-01-04-first-order";
const source = (url, date = "2027-01-04") => ({publisher: "Example News", title: "A report", url, date});
const make = (changes = {}) => ({
  happened_on: "2027-01-04", added_on: "2027-01-05", headline: "A headline",
  body: [{text: "A paragraph.", sources: ["a"]}],
  sources: {a: source("https://example.com/a")},
  ...changes,
});
const fails = (block, pattern, earlier) => assert.match(blockProblems(block, ID, earlier).join("\n"), pattern);

test("a complete block passes", () => {
  assert.deepEqual(blockProblems(make(), ID), []);
});

test("every claim needs a listed source, and every source must be used", () => {
  fails(make({body: [{text: "Unsupported.", sources: []}]}), /paragraph 1 has no source/);
  fails(make({body: [{text: "Typo.", sources: ["b"]}]}), /cites "b", which is not listed/);
  fails(make({sources: {a: source("https://example.com/a"), b: source("https://example.com/b")}}), /"b" is listed but never cited/);
});

test("a block must rest on something new", () => {
  const earlier = [{...make(), id: "2027-01-01-before"}];
  fails(make(), /a source no earlier block used/, earlier);
  assert.deepEqual(blockProblems(make({sources: {a: source("https://example.com/new")}, follows: "2027-01-01-before"}), ID, earlier), []);
  fails(make({follows: "2027-01-02-missing"}), /follows must name an earlier block/, earlier);
});

test("blocks stay short", () => {
  fails(make({headline: "x".repeat(91)}), /headline is missing or longer/);
  fails(make({body: [{text: "word ".repeat(151).trim(), sources: ["a"]}]}), /body is longer than 150 words/);
});

test("dates must be real, match the file name and not run ahead", () => {
  fails(make({happened_on: "2027-01-03"}), /matches the file name/);
  fails(make({added_on: "2027-02-30"}), /added_on must be a real date/);
  fails(make({sources: {a: source("https://example.com/a", "2027-01-09")}}), /not after the block was written/);
});

test("a correction needs its own source and may be later than the block", () => {
  const correction = {date: "2027-01-10", text: "The figure was wrong.", sources: ["b"]};
  assert.deepEqual(blockProblems(make({correction, sources: {a: source("https://example.com/a"), b: source("https://example.com/b", "2027-01-10")}}), ID), []);
  fails(make({correction: {...correction, sources: []}}), /correction has no source/);
});

test("the made-up site for the browser checks obeys the rules for real content", () => {
  assert.deepEqual(siteProblems(busySite(), NOW), []);
});

test("two topics cannot share the name of a block", () => {
  const site = busySite();
  site.topics.push({...site.topics.at(-1), id: "copy", brief: {...site.topics.at(-1).brief, id: "copy"}});
  assert.match(siteProblems(site, NOW).join("\n"), /copy\/.*: quiet has a block of this name too/);
});

test("stories leave after 90 days, but a quiet topic keeps its newest three", () => {
  const left = Object.fromEntries(current(busySite()).topics.map(({id, blocks}) => [id, blocks.map((block) => block.id.slice(11))]));
  assert.deepEqual(left.aviation, ["today", "yesterday", "story-9", "story-20", "story-41", "story-60", "story-75", "where-it-began"]);
  assert.deepEqual(left.quiet, ["tidal-100", "tidal-130", "tidal-200"]);
  const everyDay = Array.from({length: 40}, (_, i) => ({happened_on: new Date(Date.parse("2027-03-10") - i * 86_400_000).toISOString().slice(0, 10)}));
  assert.equal(currentBlocks({brief: {}, blocks: everyDay, checkedAt: "2027-03-10T06:00:00-05:00"}).length, 10);
});

test("a launch is one line: new or refresh, a maker and a model, and never twice", () => {
  const launch = (changes = {}) => ({shown_on: "2027-01-14", added_on: "2027-01-15", kind: "new", maker: "Honda", model: "Civic", source: source("https://example.com/civic", "2027-01-15"), ...changes});
  const problems = (changes, earlier) => launchProblems(launch(changes), "2027-01-15-honda-civic", earlier).join();
  assert.equal(problems(), "");
  assert.match(problems({kind: "facelift"}), /new or refresh/);
  assert.match(problems({model: ""}), /maker and a model/);
  assert.match(problems({headline: "The Civic is back"}), /no headline/);
  assert.match(problems({source: undefined}), /needs a source/);
  assert.match(problems({happened_on: "2027-01-14"}), /no happened_on/);
  assert.equal(problems({shown_on: "2027-01-01"}), "");
  assert.match(problems({shown_on: "2026-12-31"}), /not news/); // a car missed for weeks stays out
  assert.match(problems({shown_on: "2027-01-16"}), /not after added_on/);
  assert.match(problems({shown_on: undefined}), /shown_on must be/);
  assert.match(problems({}, [launch({added_on: "2026-06-01"})]), /already listed/);
  assert.equal(problems({}, [launch({added_on: "2023-06-01"})]), "");
  assert.equal(current(busySite()).topics.find(({id}) => id === "launches").blocks.length, 23, "every line of the last 90 days");
});

test("a model's card is new for ten days and old after ninety", () => {
  assert.deepEqual([0, 10, 11, 90, 91, 400].map(ageOf), ["new", "new", "standard", "standard", "old", "old"]);
});

test("a lab has one row: its current models, and at most three rumors with a name behind them", () => {
  const from = source("https://example.com/report", "2027-01-10");
  const rumor = (changes = {}) => ({when: "Early 2027", what: "The next model is in testing, says its maker.", said_on: "2027-01-10", source: from, ...changes});
  const model = (changes = {}) => ({name: "GPT-6.3 Astra", released_on: "2026-12-11", source: from, ...changes});
  const row = (changes = {}) => ({lab: "OpenAI", expected: "early 2027", models: [model(), model({name: "GPT-6.2 Sol", released_on: "2026-11-17"})], next: [rumor()], ...changes});
  const problems = (changes, earlier) => modelProblems(row(changes), "2027-01-15", earlier).join();
  assert.equal(problems(), "");
  assert.equal(problems({next: []}), "");
  assert.match(problems({expected: ""}), /needs "expected"/);
  assert.match(problems({models: []}), /current public models/);
  assert.match(problems({models: [1, 2, 3, 4, 5, 6].map(() => model())}), /5 at most/);
  assert.match(problems({models: [model({released_on: "2027-01-16"})]}), /not in the future/);
  assert.match(problems({models: [model({name: "A name that would need two lines"})]}), /22 characters/);
  assert.match(problems({models: [model({released_on: "2026-11-01"}), model()]}), /newest model comes first/);
  assert.match(problems({next: [1, 2, 3, 4].map(() => rumor())}), /3 rumors at most/);
  assert.match(problems({next: [rumor({source: undefined})]}), /needs a source/);
  assert.match(problems({next: [rumor({when: ""})]}), /needs a "when"/);
  assert.match(problems({next: [rumor({said_on: "2027-01-02"}), rumor()]}), /newest rumor comes first/);
  assert.match(problems({}, [row()]), /already has a row/);
  assert.equal(current(busySite()).topics.find(({id}) => id === "models").blocks.length, 3, "a lab stays, however old its models are");
});

test("the release day holds one big model, from a lab with a row or without one", () => {
  const release = {lab: "OpenAI", model: "GPT-6.3 Astra", released_on: "2027-01-14", source: source("https://example.com/release")};
  const rows = [{lab: "OpenAI", models: [{name: "GPT-6.3 Astra", released_on: "2027-01-14"}]}];
  const problems = (changes, today = "2027-01-15") => releaseProblems({...release, ...changes}, rows, today).join();
  assert.equal(problems(), "");
  assert.equal(problems({lab: "Another Lab"}), "");
  assert.match(problems({lab: ""}), /needs a lab/);
  assert.match(problems({model: "A name that is far too long for it"}), /22 characters/);
  assert.match(problems({released_on: "2027-01-16"}), /not in the future/);
  assert.match(problems({source: undefined}), /needs a source/);
  assert.match(problems({model: "GPT-6.4 Astra"}), /must stand in models.json/);
  assert.equal(problems({model: "GPT-6.4 Astra"}, "2027-03-15"), "", "a newer model may have taken its place since");
});

test("the stories come first, then the models, then the launches", async () => {
  const {topics} = await loadContent(process.cwd());
  const formats = topics.map(({brief}) => brief.format).filter((format, i) => i >= topics.findIndex(({brief}) => brief.format));
  assert.deepEqual(formats, ["models", "launches"]);
});

test("papers stay for four weeks", () => {
  assert.deepEqual(current(busySite()).science.journals.map(({weeks}) => weeks.length), [4, 1, 0]);
});

test("a topic nobody could check is not published", () => {
  const site = busySite();
  site.topics[0].checkedAt = undefined;
  assert.deepEqual(siteProblems(site, NOW), ["aviation: never checked, so it cannot be published"]);
});

test("long quotes are refused", () => {
  fails(make({body: [{text: `He said “${"word ".repeat(15).trim()}”.`, sources: ["a"]}]}), /quote is longer/);
});

test("the log needs a verdict and a note, in order and in real time", () => {
  const now = Date.parse("2027-01-05T06:00:00-05:00");
  const entry = {checked_at: "2027-01-05T05:41:00-05:00", topics: {x: {outcome: "nothing", note: "Nothing new."}}};
  assert.deepEqual(logProblems([entry], now), []);
  assert.match(logProblems([entry], now - 3_600_000).join(), /in the future/);
  assert.match(logProblems([{...entry, topics: {x: {outcome: "fine", note: ""}}}], now).join(), /needs an outcome.*needs a note/);
  assert.match(logProblems([entry, entry], now).join(), /oldest to newest/);
});

test("text from the web cannot become markup", () => {
  assert.equal(esc(`<img src=x onerror="a('b')">`), "&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;");
});

const paper = (changes = {}) => ({doi: "10.1038/s41586-026-11422-6", line: "It found a thing", short: "A thing was found", title: "A title", author: "A. Author", lab: "B. Senior", org: "A University", date: "2027-01-06", summary: "It found a thing.", ...changes});
const week = (...papers) => ({journal: "Nature", week: "2027-01-04", picks: papers, others: []});

test("only the main journals are listed", () => {
  assert.equal(journalOf("10.1038/s41586-026-11422-6"), "Nature");
  assert.equal(journalOf("10.1126/science.aeg3072"), "Science");
  assert.equal(journalOf("10.1016/j.cell.2026.11.031"), "Cell");
  // Nature Medicine, Nature's news pages, Science Advances, Cell Reports, Cancer Cell
  for (const doi of ["10.1038/s41591-026-01234-5", "10.1038/d41586-026-04144-2", "10.1126/sciadv.abc1234", "10.1016/j.celrep.2026.11.031", "10.1016/j.ccell.2026.11.031"]) assert.equal(journalOf(doi), undefined);
  // Neither a sister journal nor the wrong section
  for (const doi of ["10.1126/sciadv.abc1234", "10.1126/science.aeg3072"]) assert.match(paperProblems(week(paper({doi})), "2027-01-07").join(), /not from the main Nature/);
});

test("a draft paper cannot be published, and a finished one can", () => {
  assert.deepEqual(paperProblems(week(paper()), "2027-01-07"), []);
  assert.match(paperProblems(week(paper({summary: "", org: ""})), "2027-01-07").join(), /organization.*summary/);
  assert.match(paperProblems(week(paper({summary: `${"word ".repeat(31).trim()}.`})), "2027-01-07").join(), /at most 30 words/);
  assert.match(paperProblems(week(paper()), "2027-01-05").join(), /in the future/);
});

test("a lab at another institution names it, and one at the same does not", () => {
  const problems = (changes) => paperProblems(week(paper(changes)), "2027-01-07").join();
  assert.equal(problems({lab_org: "B University"}), "");
  assert.match(problems({lab_org: "A University"}), /same as org/);
  assert.match(problems({lab: undefined, lab_org: "B University"}), /without a lab/);
});

test("names and places come from the PubMed record", () => {
  const person = (fore_name, last_name, ...affiliations) => ({fore_name, last_name, affiliations});
  const people = peopleOf({authors: [
    person("Ada B", "First", "Department of Physics, University of California, San Diego, CA, USA."),
    person("Cy", "Middle", "TetraMem Inc., San Jose, CA, USA. cy@example.com."),
    person("Dee E", "O'Last", "Howard Hughes Medical Institute, Baylor College of Medicine, Houston, TX, USA. dee@example.edu.", "Another place."),
  ]});
  assert.deepEqual(people, {author: "Ada B. First", org: "University of California, San Diego", lab: "Dee E. O’Last", lab_org: "Baylor College of Medicine", corresponding: ["Cy Middle", "Dee E. O’Last"]});
  assert.deepEqual(peopleOf({authors: [person("Al", "One", "GlobalFoundries, Malta, NY, USA.")]}), {author: "Al One", org: "GlobalFoundries"});
  assert.deepEqual(["Department of Medicine, Stanford University School of Medicine, Stanford, CA, USA", "Laboratorium für Physikalische Chemie, ETH Zürich, Zürich, Switzerland; Elsewhere", "Division of Cell Biology, The Netherlands Cancer Institute, Amsterdam", undefined].map(placeOf), ["Stanford University", "ETH Zürich", "Netherlands Cancer Institute", ""]);
});

test("a line of names has the first author, the corresponding one and the lab", () => {
  const line = (paper) => whoWrote(paper).map(({name, corresponding}) => name + (corresponding ? "*" : "")).join(", ");
  assert.equal(line({author: "A", lab: "Z", corresponding: ["Z"], org: "Here"}), "A, Z*, Here");
  assert.equal(line({author: "A", lab: "Z", corresponding: ["A", "Y", "Z"], org: "Here", lab_org: "There"}), "A*, Z and 1 other*, There");
  assert.equal(line({author: "A", lab: "Z", corresponding: ["A"], org: "Here"}), "A*, Z lab, Here"); // the lab's head is not the one to write to
  assert.equal(line({author: "A", lab: "Z", corresponding: ["X", "Y"], org: "Here"}), "A, Y and 1 other*, Z lab, Here");
  assert.equal(line({author: "A", corresponding: ["A", "B", "C"], org: "Here"}), "A and 2 others*, Here");
  assert.equal(line({author: "A", lab: "Z", org: "Here"}), "A, Z lab, Here"); // Science does not say
});

test("weeks run Monday to Sunday, and a paper sits in its own", () => {
  assert.equal(weekOf("2027-01-04"), "2027-01-04");
  assert.equal(weekOf("2027-01-10"), "2027-01-04");
  assert.equal(weekOf("2027-01-01"), "2026-12-28");
  assert.match(paperProblems({...week(paper()), week: "2027-01-05"}, "2027-01-07").join(), /named after the Monday/);
  assert.match(paperProblems(week(paper({date: "2027-01-11"})), "2027-01-12").join(), /in the week of 2027-01-04/);
});

test("a pick has a line that fits a phone", () => {
  assert.match(paperProblems(week(paper({line: undefined})), "2027-01-07").join(), /needs a line/);
  assert.match(paperProblems(week(paper({line: "x".repeat(71)})), "2027-01-07").join(), /at most 70 characters/);
});

test("a pick has a short headline that fits the board, measured in lamps", () => {
  assert.match(paperProblems(week(paper({short: undefined})), "2027-01-07").join(), /needs a short headline/);
  assert.match(paperProblems(week(paper({short: "Tumor mutation mutes a gene."})), "2027-01-07").join(), /no period/);
  assert.equal(paperProblems(week(paper({short: "i".repeat(38)})), "2027-01-07").join(), ""); // narrow letters
  assert.match(paperProblems(week(paper({short: "W".repeat(27)})), "2027-01-07").join(), /6 lamps too wide/); // wide ones
});

test("the front page has one line for each topic that moved this week, and three at least", () => {
  const {topics} = current(busySite());
  const lines = (list) => latest(list, topics[0].checkedAt).map(({topic, headline}) => `${topic}: ${headline}`.slice(0, 60));
  assert.deepEqual(latest(topics, topics[0].checkedAt).map(({topic}) => topic), ["Commercial Aviation", "Frontier models", "Semiconductor export controls in Asia", "Fusion", "New products"]);
  assert.deepEqual(lines(topics.filter(({id}) => id === "launches")), ["New products: Example Roadster 0 and Mercedes-Benz AMG GT 4-"]);
  assert.deepEqual(lines(topics.filter(({id}) => id === "models")), ["Frontier models: Example AI releases Model 7.7 Colossus-XXL"]);
  assert.deepEqual(latest(topics.filter(({id}) => ["quiet", "two-stories"].includes(id)), topics[0].checkedAt).map(({topic}) => topic), ["Rail", "Tidal power"]); // both older than a week
});

test("a big model from a lab without a row has a line for one day", () => {
  const models = busySite().topics.find(({id}) => id === "models");
  const line = (checkedAt, blocks = models.blocks.slice(2)) => latest([{...models, blocks, checkedAt}], checkedAt).map(({id, headline}) => `${id}: ${headline}`).join();
  assert.equal(line("2027-03-10T06:00:00-05:00"), "models: Example Labs Ltd releases Behemoth 12.5 Ultra XL");
  assert.match(line("2027-03-11T06:00:00-05:00"), /^openai: OpenAI releases GPT-6.3 Astra/);
  assert.match(line("2027-03-10T06:00:00-05:00", models.blocks), /^example-ai: /, "the newest one has the line");
});

test("a board has five papers, from the week before too when a week has just begun", () => {
  const [nature] = busySite().science.journals;
  assert.deepEqual(topFive(nature).map(({date}) => date), ["2027-03-08", "2027-03-08", "2027-03-01", "2027-03-01", "2027-03-01"]);
});

test("five picks are on show even when a week has just begun", () => {
  const picks = (n) => ({picks: Array(n).fill({})});
  const open = (...counts) => splitWeeks(counts.map(picks)).map((part) => part.length);
  assert.deepEqual(open(5, 5, 5), [1, 2]);
  assert.deepEqual(open(2, 5, 5), [2, 1]);
  assert.deepEqual(open(1), [1, 0]);
});

test("a week shows five picks, or all of its papers when it has fewer", () => {
  const papers = [1, 2, 3, 4, 5, 6, 7].map((n) => paper({doi: `10.1038/s41586-026-0000${n}-1`}));
  const problems = (picks, others) => paperProblems({...week(), picks, others: others.map(({line, summary, ...rest}) => rest)}, "2027-01-07").join();
  assert.equal(problems(papers.slice(0, 5), papers.slice(5)), "");
  assert.equal(problems(papers.slice(0, 2), []), "");
  assert.match(problems([], papers), /needs 5 picks and has 0/); // a fresh draft
  assert.match(problems(papers.slice(0, 6), papers.slice(6)), /needs 5 picks and has 6/);
  assert.match(problems(papers.slice(0, 2), papers.slice(2, 4)), /needs 4 picks and has 2/);
});

test("a paper is listed once", () => {
  assert.deepEqual(repeatedPapers([week(paper()), week(paper({doi: "10.1126/science.aeg3072"}))]), []);
  assert.match(repeatedPapers([week(paper()), week(paper())]).join(), /listed twice/);
  assert.match(repeatedPapers([{...week(paper()), others: [paper()]}]).join(), /listed twice/);
});

test("a topic's test is optional, but never empty", () => {
  const problems = (test) => briefProblems({id: "aviation", name: "Commercial Aviation", about: "Planes.", adds_a_block: ["x"], leaves_it_alone: ["x"], searches: ["x"], test}, "aviation").join();
  assert.equal(problems(undefined), "");
  assert.equal(problems("Would anyone else care?"), "");
  assert.match(problems(" "), /test must be/);
});

test("a topic's picture says whose photos it is made from", () => {
  const credit = {what: "Boeing 777", by: "Boeing Dreamscape", url: "https://example.com/photo", license: "CC BY 2.0", license_url: "https://example.com/license"};
  const problems = (picture) => briefProblems({id: "aviation", name: "Commercial Aviation", about: "Planes.", adds_a_block: ["x"], leaves_it_alone: ["x"], searches: ["x"], picture}, "aviation").join();
  assert.equal(problems(undefined), "");
  assert.equal(problems({alt: "A plane", credits: [credit]}), "");
  assert.match(problems({credits: [credit]}), /alt text/);
  assert.match(problems({alt: "A plane"}), /needs its credits/);
  assert.equal(problems({alt: "A plane", drawn_here: true}), "");
  assert.match(problems({alt: "A plane", credits: [{...credit, license_url: undefined}]}), /each picture credit/);
});

test("the story so far rests on the blocks, and is never older than the newest", () => {
  const blocks = [{id: "2027-01-04-first-order", added_on: "2027-01-05"}];
  const now = (story = {}, coming_up = []) => ({story: {text: "Things stand here.", written_on: "2027-01-05", rests_on: ["2027-01-04-first-order"], ...story}, coming_up});
  const problems = (...changes) => nowProblems(now(...changes), blocks, "2027-01-06").join();
  assert.equal(problems(), "");
  assert.match(problems({written_on: "2027-01-04"}), /a block was added after the story was written/);
  assert.match(problems({written_on: "2027-01-07"}), /not in the future/);
  assert.match(problems({rests_on: ["2027-01-01-missing"]}), /not a block of this topic/);
  assert.match(problems({text: "word ".repeat(96).trim()}), /longer than 95 words/);
});

test("a date that is coming up is short, sourced and in order", () => {
  const blocks = [{id: "2027-01-04-first-order", added_on: "2027-01-05"}];
  const date = (changes = {}) => ({when: "January 27", until: "2027-01-27", what: "Boeing reports its results", source: source("https://example.com/calendar"), ...changes});
  const problems = (...dates) => nowProblems({story: {text: "Here.", written_on: "2027-01-05", rests_on: ["2027-01-04-first-order"]}, coming_up: dates}, blocks, "2027-01-06").join();
  assert.equal(problems(date(), date({until: "2027-02-18"})), "");
  assert.equal(problems(date({until: "2027-01-01"})), ""); // one that has passed is skipped, so a late run still publishes
  assert.match(problems(date({until: "2027-02-18"}), date()), /out of order/);
  assert.match(problems(date({what: "Boeing reports its results."})), /no period/);
  assert.match(problems(date({source: undefined})), /needs a source/);
  assert.match(problems(date(), date(), date(), date()), /at most three/);
});
