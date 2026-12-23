import assert from "node:assert/strict";
import {test} from "node:test";
import {blockProblems, logProblems, sharedNameProblems} from "../src/content.mjs";
import {journalOf, paperProblems, repeatedPapers} from "../src/papers.mjs";
import {esc} from "../src/render.mjs";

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

test("two topics cannot share a block name", () => {
  const topic = (...ids) => ({blocks: ids.map((id) => ({id}))});
  assert.deepEqual(sharedNameProblems([topic("2027-01-04-job-cuts"), topic("2027-01-05-job-cuts")]), []);
  assert.match(sharedNameProblems([topic("2027-01-04-job-cuts"), topic("2027-01-04-job-cuts")]).join(), /used by two topics/);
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

const paper = (changes = {}) => ({doi: "10.1038/s41586-026-11422-6", title: "A title", author: "A. Author", lab: "B. Senior", org: "A University", summary: "It found a thing.", ...changes});
const day = (...papers) => ({journal: "Nature", date: "2027-01-06", headline: "A finding, and another", picks: papers, others: []});

test("only the main journals are listed", () => {
  assert.equal(journalOf("10.1038/s41586-026-11422-6"), "Nature");
  assert.equal(journalOf("10.1126/science.aeg3072"), "Science");
  assert.equal(journalOf("10.1016/j.cell.2026.11.031"), "Cell");
  // Nature Medicine, Nature's news pages, Science Advances, Cell Reports, Cancer Cell
  for (const doi of ["10.1038/s41591-026-01234-5", "10.1038/d41586-026-04144-2", "10.1126/sciadv.abc1234", "10.1016/j.celrep.2026.11.031", "10.1016/j.ccell.2026.11.031"]) assert.equal(journalOf(doi), undefined);
  // Neither a sister journal nor the wrong section
  for (const doi of ["10.1126/sciadv.abc1234", "10.1126/science.aeg3072"]) assert.match(paperProblems(day(paper({doi})), "2027-01-07").join(), /not from the main Nature/);
});

test("a draft paper cannot be published, and a finished one can", () => {
  assert.deepEqual(paperProblems(day(paper()), "2027-01-07"), []);
  assert.match(paperProblems(day(paper({summary: "", org: ""})), "2027-01-07").join(), /organization.*summary/);
  assert.match(paperProblems(day(paper({summary: `${"word ".repeat(31).trim()}.`})), "2027-01-07").join(), /at most 30 words/);
  assert.match(paperProblems(day(paper()), "2027-01-05").join(), /in the future/);
});

test("a day shows five picks, or all of its papers when it has fewer", () => {
  const papers = [1, 2, 3, 4, 5, 6, 7].map((n) => paper({doi: `10.1038/s41586-026-0000${n}-1`}));
  const problems = (picks, others) => paperProblems({...day(), picks, others: others.map(({doi, title}) => ({doi, title}))}, "2027-01-07").join();
  assert.equal(problems(papers.slice(0, 5), papers.slice(5)), "");
  assert.equal(problems(papers.slice(0, 2), []), "");
  assert.match(problems([], papers), /needs 5 picks and has 0/); // a fresh draft
  assert.match(problems(papers.slice(0, 6), papers.slice(6)), /needs 5 picks and has 6/);
  assert.match(problems(papers.slice(0, 2), papers.slice(2, 4)), /needs 4 picks and has 2/);
});

test("a paper is listed once", () => {
  assert.deepEqual(repeatedPapers([day(paper()), day(paper({doi: "10.1126/science.aeg3072"}))]), []);
  assert.match(repeatedPapers([day(paper()), day(paper())]).join(), /listed twice/);
  assert.match(repeatedPapers([{...day(paper()), others: [paper()]}]).join(), /listed twice/);
});
