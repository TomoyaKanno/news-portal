import assert from "node:assert/strict";
import {test} from "node:test";
import {logProblems, versionProblems} from "../src/content.mjs";
import {esc} from "../src/render.mjs";

const source = (url, date = "2027-01-04") => ({publisher: "Example News", title: "A report", url, date});
const make = (changes = {}) => ({
  kind: "first", changed_on: "2027-01-04", headline: "A headline", summary: "A summary.", why: "A reason.",
  edit: {subject: "Date", was: "2027", now: "2028", sources: ["a"]},
  body: [{text: "A paragraph.", sources: ["a"]}],
  sources: {a: source("https://example.com/a")},
  ...changes,
});
const fails = (version, slug, previous, pattern) => assert.match(versionProblems(version, slug, previous).join("\n"), pattern);

test("a complete first version passes", () => {
  assert.deepEqual(versionProblems(make(), "2027-01-05"), []);
});

test("every claim needs a listed source, and every source must be used", () => {
  fails(make({body: [{text: "Unsupported.", sources: []}]}), "2027-01-05", undefined, /paragraph 1 has no source/);
  fails(make({body: [{text: "Typo.", sources: ["b"]}]}), "2027-01-05", undefined, /cites "b", which is not listed/);
  fails(make({sources: {a: source("https://example.com/a"), b: source("https://example.com/b")}}), "2027-01-05", undefined, /"b" is listed but never cited/);
});

test("an update must rest on something new", () => {
  fails(make({kind: "update"}), "2027-01-06", make(), /must rest on a source the last version did not have/);
  assert.deepEqual(versionProblems(make({kind: "update", changed_on: "2027-01-06", sources: {a: source("https://example.com/new", "2027-01-06")}}), "2027-01-06", make()), []);
});

test("a correction may use the same sources", () => {
  assert.deepEqual(versionProblems(make({kind: "correction"}), "2027-01-06", make()), []);
});

test("an edit that changes nothing is refused", () => {
  fails(make({edit: {subject: "Date", was: "2027", now: "2027", sources: ["a"]}}), "2027-01-05", undefined, /nothing changed/);
});

test("dates must be real and not in the future", () => {
  fails(make({changed_on: "2027-02-30"}), "2027-03-05", undefined, /changed_on must be a real date/);
  fails(make({sources: {a: source("https://example.com/a", "2027-01-09")}}), "2027-01-05", undefined, /not after the version/);
});

test("long quotes are refused", () => {
  fails(make({summary: `He said “${"word ".repeat(15).trim()}”.`}), "2027-01-05", undefined, /quote is longer/);
});

test("the log needs a verdict and a note for each story", () => {
  const entry = {checked_at: "2027-01-05T05:41:00-05:00", stories: {x: {outcome: "unchanged", note: "Nothing new."}}};
  const now = Date.parse("2027-01-05T06:00:00-05:00");
  assert.deepEqual(logProblems([entry], ["x"], now), []);
  assert.match(logProblems([entry], ["x"], now - 3_600_000).join(), /in the future/);
  assert.match(logProblems([{...entry, stories: {x: {outcome: "fine", note: ""}}}], ["x"], now).join(), /needs an outcome.*needs a note/);
  assert.match(logProblems([entry, entry], ["x"], now).join(), /oldest to newest/);
});

test("text from the web cannot become markup", () => {
  assert.equal(esc(`<img src=x onerror="a('b')">`), "&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;");
});
