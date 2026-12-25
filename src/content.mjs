// Reads every topic, block and log entry, and refuses anything that breaks the
// rules in EDITOR.md. The site is only ever built from content that passed.
import {existsSync} from "node:fs";
import {readdir, readFile} from "node:fs/promises";
import path from "node:path";
import {allPapers, loadPapers, paperProblems, repeatedPapers} from "./papers.mjs";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const BLOCK = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(-[a-z0-9]+)*$/;
const OUTCOMES = ["added", "nothing", "failed"];
const LONGEST_HEADLINE = 90; // characters, about two lines on a phone
const LONGEST_BODY = 150; // words
const LONGEST_QUOTE = 14; // words

const readJson = async (file) => {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    throw new Error(`${file}: ${error.message}`);
  }
};

const isText = (value) => typeof value === "string" && value.trim() !== "" && value === value.trim();
const isDate = (value) => DATE.test(value) && !Number.isNaN(Date.parse(value)) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
const words = (text) => text.split(/\s+/).length;

// `earlier` holds the topic's older blocks, oldest first.
export function blockProblems(block, id, earlier = []) {
  const problems = [];
  const need = (ok, message) => ok || problems.push(message);

  need(BLOCK.test(id), "a block is named after its date and subject, such as 2027-01-15-first-order.json");
  need(isDate(block.happened_on) && id.startsWith(`${block.happened_on}-`), "happened_on must be a real date that matches the file name");
  need(isDate(block.added_on) && block.added_on >= block.happened_on, "added_on must be a real date, not before it happened");
  need(isText(block.headline) && block.headline.length <= LONGEST_HEADLINE, `headline is missing or longer than ${LONGEST_HEADLINE} characters`);
  need(block.follows === undefined || earlier.some((item) => item.id === block.follows), "follows must name an earlier block of this topic");

  const sources = block.sources ?? {};
  const cited = new Set();
  const cites = (item, where) => {
    need(Array.isArray(item?.sources) && item.sources.length > 0, `${where} has no source`);
    for (const source of item?.sources ?? []) {
      need(source in sources, `${where} cites "${source}", which is not listed`);
      cited.add(source);
    }
  };

  const body = block.body ?? [];
  need(body.length > 0, "body is empty");
  body.forEach((item, i) => (need(isText(item.text), `paragraph ${i + 1} is empty`), cites(item, `paragraph ${i + 1}`)));
  need(words(body.map((item) => item.text).join(" ")) <= LONGEST_BODY, `body is longer than ${LONGEST_BODY} words`);
  if (block.edit) {
    need(isText(block.edit.subject) && isText(block.edit.was) && isText(block.edit.now), "edit needs subject, was and now");
    need(block.edit.was !== block.edit.now, "edit.was and edit.now are the same");
    cites(block.edit, "edit");
  }
  if (block.correction) {
    need(isDate(block.correction.date) && isText(block.correction.text), "a correction needs a date and text");
    cites(block.correction, "correction");
  }

  const latest = block.correction?.date ?? block.added_on;
  for (const [name, source] of Object.entries(sources)) {
    need(isText(source.publisher) && isText(source.title), `source "${name}" needs publisher and title`);
    need(/^https:\/\/[^\s]+$/.test(source.url ?? ""), `source "${name}" needs an https link`);
    need(isDate(source.date) && source.date <= latest, `source "${name}" needs a real date, not after the block was written`);
    need(cited.has(name), `source "${name}" is listed but never cited`);
  }

  // A block with nothing new behind it is a repeat, not a development.
  const known = new Set(earlier.flatMap((item) => Object.values(item.sources).map((source) => source.url)));
  need(Object.values(sources).some((source) => !known.has(source.url)), "a block must rest on a source no earlier block used");

  const prose = [block.headline, block.edit?.was, block.edit?.now, block.correction?.text, ...body.map((item) => item.text)].filter(Boolean);
  for (const quote of prose.join("\n").matchAll(/[“"]([^”"\n]+)[”"]/g)) {
    need(words(quote[1]) <= LONGEST_QUOTE, `quote is longer than ${LONGEST_QUOTE} words: "${quote[1].slice(0, 40)}…"`);
  }
  return problems;
}

// A topic whose brief says `"format": "launches"` is a list of products, one line
// each: a new generation or a refresh, the maker and the model. It has no stories.
export const isList = ({brief}) => brief.format === "launches";
const KINDS = ["new", "refresh"];
const LONGEST_NAME = 40; // characters, one line on a phone
const STILL_NEWS = 14; // days after it was shown; whatever is found later than that is history
const BEGAN = "2026-12-23"; // the day a list of cars began, with those of the 90 days before

// The reader sees no date, but the day the maker showed it decides whether it is news,
// where it stands and when it leaves. `earlier` holds the older lines, so that a car is
// not listed twice.
export function launchProblems({shown_on: shown, added_on: day, kind, maker, model, source, ...rest}, id, earlier = []) {
  const problems = [];
  const need = (ok, message) => ok || problems.push(message);
  need(isDate(shown) && shown <= day, "shown_on must be the day the maker showed it, not after added_on");
  need(day === BEGAN || !(Date.parse(day) - Date.parse(shown) > STILL_NEWS * 86_400_000), `was shown on ${shown}, more than ${STILL_NEWS} days before it was added, so it is not news; leave it out`);
  need(BLOCK.test(id) && isDate(day) && id.startsWith(`${day}-`), "added_on must be a real date that starts the file name, such as 2027-01-15-honda-civic.json");
  need(KINDS.includes(kind), `kind must be ${KINDS.join(" or ")}`);
  need(isText(maker) && isText(model) && `${maker} ${model}`.length <= LONGEST_NAME, `needs a maker and a model, ${LONGEST_NAME} characters at most together`);
  need(isText(source?.publisher) && isText(source?.title) && /^https:\/\/\S+$/.test(source?.url ?? ""), "needs a source with publisher, title and https link");
  need(Object.keys(rest).every((field) => field === "id"), `a launch is one line, so it has no ${Object.keys(rest).filter((field) => field !== "id").join(", ")}`);
  const before = earlier.find((item) => item.maker === maker && item.model === model && Date.parse(day) - Date.parse(item.added_on) < 365 * 86_400_000);
  need(!before, `${maker} ${model} was already listed on ${before?.added_on}`);
  return problems;
}

// A topic whose brief says `"format": "models"` is a table with one row for each AI
// lab: its current public models, when the next one is expected, and the last
// credible things said about it. All of it stands in `models.json`, which is brought
// up to date in place.
export const isModels = ({brief}) => brief.format === "models";
export const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const [LINEUP, RUMORS] = [5, 3];
const isSource = (source) => isText(source?.publisher) && isText(source?.title) && /^https:\/\/\S+$/.test(source?.url ?? "");

export function modelProblems({lab, expected, models, next}, today, earlier = []) {
  const problems = [];
  const need = (ok, message) => ok || problems.push(message);
  need(isText(lab) && lab.length <= 10, "needs a lab, 10 characters at most");
  need(!earlier.some((row) => row.lab === lab), `${lab} already has a row; each lab has one`);
  need(isText(expected) && expected.length <= 22, 'needs "expected", 22 characters at most, such as "early 2027" or "no date yet"');
  if (!Array.isArray(models) || models.length === 0 || models.length > LINEUP) return [...problems, `needs its current public models, ${LINEUP} at most`];
  models.forEach(({name, released_on: day, source}, i) => {
    need(isText(name) && name.length <= 22, "each model needs a name, 22 characters at most, so it stays on one line");
    need(isDate(day) && day <= today, `${name} needs a real released_on date, not in the future`);
    need(isSource(source), `${name} needs a source with publisher, title and https link`);
    need(i === 0 || models[i - 1].released_on >= day, "the newest model comes first");
  });
  if (!Array.isArray(next) || next.length > RUMORS) return [...problems, `next must hold ${RUMORS} rumors at most, or be empty`];
  next.forEach(({when, what, said_on: said, source}, i) => {
    need(isText(when) && when.length <= 24, `rumor ${i + 1} needs a "when", 24 characters at most, such as "Early 2027" or "No date"`);
    need(isText(what) && words(what) <= 25, `rumor ${i + 1} needs a "what" of 25 words at most`);
    need(isDate(said) && said <= today, `rumor ${i + 1} needs a real said_on date, not in the future`);
    need(isSource(source), `rumor ${i + 1} needs a source with publisher, title and https link`);
    need(i === 0 || next[i - 1].said_on >= said, "the newest rumor comes first");
  });
  return problems;
}

// `release-day.json` holds the last model that was big enough for the plane on the front
// page (src/site/plane.js). It can come from a lab without a row.
export function releaseProblems({lab, model, released_on: day, source}, rows, today) {
  const problems = [];
  const need = (ok, message) => ok || problems.push(message);
  need(isText(lab) && lab.length <= 16, "needs a lab, 16 characters at most");
  need(isText(model) && model.length <= 22, "needs a model, 22 characters at most");
  need(isDate(day) && day <= today, "needs a real released_on date, not in the future");
  need(isSource(source), "needs a source with publisher, title and https link");
  const row = rows.find((one) => one.lab === lab);
  const recent = Date.parse(today) - Date.parse(day) <= 2 * 86_400_000; // later on, a newer model may have taken its place there
  need(!row || !recent || row.models.some((one) => one.name === model && one.released_on === day), `${model} must stand in models.json too, with the same released_on`);
  return problems;
}

const LONGEST_NOTE = 45; // words: one glance

export function noteProblems(note, now = Date.now()) {
  const problems = [];
  if (!["green", "yellow", "red"].includes(note.level)) problems.push("level must be green, yellow or red");
  if (!Array.isArray(note.official_warnings) || !note.official_warnings.every(isText)) problems.push("official_warnings must list the watches, warnings and advisories in force, or be empty");
  else if (note.level === "green" && note.official_warnings.some((name) => !name.endsWith("Statement"))) problems.push("a day with an official watch, warning or advisory cannot be green");
  const timed = (field) => !Number.isNaN(Date.parse(note[field])) && /[+-]\d{2}:\d{2}$/.test(note[field]);
  if (!isText(note.text) || note.text.includes("\n")) problems.push("text must be one paragraph");
  else if (words(note.text) > LONGEST_NOTE) problems.push(`text is longer than ${LONGEST_NOTE} words`);
  for (const field of ["written_at", "forecast_issued_at"]) if (!timed(field)) problems.push(`${field} needs a time with its offset`);
  if (Date.parse(note.written_at) > now + 300_000) problems.push("written_at is in the future; use the real time");
  const age = Date.parse(note.written_at) - Date.parse(note.forecast_issued_at);
  if (age < 0 || age > 18 * 3_600_000) problems.push("the note must rest on a forecast issued in the 18 hours before it");
  return problems;
}

export function briefProblems(brief, id) {
  const problems = [];
  if (brief.id !== id) problems.push(`id must be "${id}"`);
  for (const field of ["name", "about"]) if (!isText(brief[field])) problems.push(`${field} is missing`);
  for (const field of ["adds_a_block", "leaves_it_alone", "searches"]) {
    if (!Array.isArray(brief[field]) || brief[field].length === 0 || !brief[field].every(isText)) problems.push(`${field} needs at least one line`);
  }
  if (brief.format !== undefined && !["launches", "models"].includes(brief.format)) problems.push('format must be "launches" or "models", or left out');
  if (brief.test !== undefined && !isText(brief.test)) problems.push("test must be one paragraph, or left out");
  // A picture made from other people's photos must say whose they are. One that was
  // drawn for this site says so instead.
  if (brief.picture) {
    const {alt, credits, drawn_here: drawn} = brief.picture;
    if (!isText(alt)) problems.push("the picture needs alt text");
    if (drawn === true && credits === undefined) return problems;
    if (!Array.isArray(credits) || credits.length === 0) problems.push("the picture needs its credits");
    else if (!credits.every((credit) => ["what", "by", "license"].every((field) => isText(credit[field])) && ["url", "license_url"].every((field) => /^https:\/\/\S+$/.test(credit[field] ?? "")))) problems.push("each picture credit needs what, by, url, license and license_url");
  }
  return problems;
}

const LONGEST_STORY = 95; // words: half a minute
const LONGEST_AHEAD = 80; // characters, two lines on a phone

// `now.json` holds the two things that are rewritten as a topic moves: the story
// so far, and the dates that are known. `blocks` holds the topic's blocks.
export function nowProblems({story, coming_up: ahead}, blocks, today) {
  const problems = [];
  if (!isText(story?.text) || story.text.includes("\n")) problems.push("the story must be one paragraph");
  else if (words(story.text) > LONGEST_STORY) problems.push(`the story is longer than ${LONGEST_STORY} words`);
  if (!isDate(story?.written_on) || story.written_on > today) problems.push("the story needs a real written_on date, not in the future");
  else if (blocks.some((block) => block.added_on > story.written_on)) problems.push("a block was added after the story was written; bring the story up to date, or confirm it by changing written_on");
  if (!Array.isArray(story?.rests_on) || story.rests_on.length === 0) problems.push("the story must name the blocks it rests on");
  else for (const id of story.rests_on) if (!blocks.some((block) => block.id === id)) problems.push(`the story rests on "${id}", which is not a block of this topic`);
  if (!Array.isArray(ahead) || ahead.length > 3) problems.push("coming_up must list at most three dates, or be empty");
  else ahead.forEach((item, i) => {
    const where = `coming_up ${i + 1}`;
    if (!isText(item.when) || item.when.length > 24) problems.push(`${where} needs a short when, such as "January 27" or "Late January"`);
    if (!isDate(item.until)) problems.push(`${where} needs until, the last day it can still be ahead`);
    else if (i > 0 && item.until < ahead[i - 1].until) problems.push(`${where} is out of order; put the soonest first`);
    if (!isText(item.what) || item.what.length > LONGEST_AHEAD || item.what.endsWith(".")) problems.push(`${where} needs what, at most ${LONGEST_AHEAD} characters and no period`);
    const {publisher, title, url, date} = item.source ?? {};
    if (!isText(publisher) || !isText(title) || !/^https:\/\/\S+$/.test(url ?? "") || !isDate(date) || date > today) problems.push(`${where} needs a source with publisher, title, https link and date`);
  });
  return problems;
}

export function logProblems(entries, now = Date.now()) {
  const problems = [];
  entries.forEach((entry, i) => {
    const where = `check ${i + 1}`;
    if (Number.isNaN(Date.parse(entry.checked_at)) || !/[+-]\d{2}:\d{2}$/.test(entry.checked_at)) problems.push(`${where}: checked_at needs a time with its offset`);
    if (Date.parse(entry.checked_at) > now + 300_000) problems.push(`${where}: checked_at is in the future; use the real time`);
    if (i > 0 && Date.parse(entry.checked_at) <= Date.parse(entries[i - 1].checked_at)) problems.push(`${where}: checks must run oldest to newest`);
    for (const [id, result] of Object.entries(entry.topics ?? {})) {
      if (!OUTCOMES.includes(result.outcome)) problems.push(`${where}: ${id} needs an outcome from ${OUTCOMES.join(", ")}`);
      if (!isText(result.note)) problems.push(`${where}: ${id} needs a note`);
      for (const item of result.set_aside ?? []) {
        if (!isText(item.title) || !isText(item.reason) || !/^https:\/\//.test(item.url ?? "")) problems.push(`${where}: ${id} has a set-aside item without title, link or reason`);
      }
    }
    if (entry.weather && !(["written", "failed"].includes(entry.weather.outcome) && isText(entry.weather.note))) problems.push(`${where}: weather needs an outcome, written or failed, and a note`);
    if (Object.keys(entry.topics ?? {}).length === 0 && !entry.weather) problems.push(`${where}: nothing was checked`);
  });
  return problems;
}

const timeZone = "America/New_York"; // where a day begins and ends for this site

// Everything wrong with a whole site, as one list.
export function siteProblems({topics, science, log, note}, time = Date.now()) {
  const today = new Intl.DateTimeFormat("en-CA", {timeZone}).format(time);
  const problems = [];
  const add = (where, found) => problems.push(...found.map((problem) => `${where}: ${problem}`));

  const names = new Map(); // blocks are linked by name on one page, so two topics cannot share one
  for (const topic of topics) {
    const {id, brief, now, blocks} = topic;
    const problemsOf = isModels(topic) ? (row, _, earlier) => modelProblems(row, today, earlier) : isList(topic) ? launchProblems : blockProblems;
    add(`${id}/brief`, briefProblems(brief, id));
    if (blocks.length === 0) add(id, ["no blocks yet"]);
    const oldestFirst = blocks.toReversed();
    oldestFirst.forEach((block, i) => {
      add(`${id}/${block.id}`, problemsOf(block, block.id, oldestFirst.slice(0, i)));
      if (names.has(block.id)) add(`${id}/${block.id}`, [`${names.get(block.id)} has a block of this name too; give one a more specific name`]);
      names.set(block.id, id);
    });
    if (topic.release) add(`${id}/release-day`, releaseProblems(topic.release, blocks, today));
    if (!isList(topic) && !isModels(topic)) add(`${id}/now`, nowProblems(now, blocks, today));
  }
  const weeks = science.journals.flatMap((journal) => journal.weeks);
  for (const week of weeks) add(`papers/${week.journal.toLowerCase()}/${week.week}`, paperProblems(week, today));
  add("papers", repeatedPapers(weeks));
  add("log", logProblems(log, time));
  add("weather note", noteProblems(note, time));
  for (const {id, checkedAt} of [...topics, science]) if (!checkedAt) add(id, ["never checked, so it cannot be published"]);
  return problems;
}

const jsonIn = async (folder) => {
  const files = (await readdir(folder)).filter((file) => file.endsWith(".json")).sort();
  return Promise.all(files.map(async (file) => [file.replace(/\.json$/, ""), await readJson(path.join(folder, file))]));
};

// Reads the whole site from its folders. Refuses it if anything is wrong.
export async function loadContent(root) {
  const log = (await jsonIn(path.join(root, "log"))).flatMap(([, entries]) => entries);
  // A failed check does not count: the page must not claim a topic was looked at.
  const checkedAt = (id) => log.findLast(({topics}) => topics?.[id] && topics[id].outcome !== "failed")?.checked_at;

  const folders = (await readdir(path.join(root, "topics"), {withFileTypes: true})).filter((entry) => entry.isDirectory());
  const topics = await Promise.all(folders.map(async ({name: id}) => {
    const folder = path.join(root, "topics", id);
    const brief = await readJson(path.join(folder, "brief.json"));
    if (isModels({brief})) {
      const rows = await readJson(path.join(folder, "models.json")); // the labs keep their order
      const named = ({lab, models, ...row}) => ({lab, ...row, id: slug(lab), models: models.map((model) => ({...model, id: `${model.released_on}-${slug(model.name)}`}))});
      const release = existsSync(path.join(folder, "release-day.json")) ? await readJson(path.join(folder, "release-day.json")) : null;
      return {id, brief, now: null, blocks: rows.map(named), release, checkedAt: checkedAt(id)};
    }
    const blocks = (await jsonIn(path.join(folder, "blocks"))).map(([name, block]) => ({...block, id: name})).reverse(); // newest first, as readers see them
    if (isList({brief})) blocks.sort((a, b) => b.shown_on.localeCompare(a.shown_on) || a.id.localeCompare(b.id)); // by name within a day
    const now = isList({brief}) ? null : await readJson(path.join(folder, "now.json"));
    return {id, brief, now, blocks, checkedAt: checkedAt(id)};
  }));
  // The story with the latest development comes first. What is looked up rather than read
  // stands at the bottom, however new it is: the models, then the launches.
  const place = ({brief}) => ["models", "launches"].indexOf(brief.format);
  const latest = ({blocks}) => blocks[0]?.id ?? "";
  topics.sort((a, b) => place(a) - place(b) || latest(b).localeCompare(latest(a)) || a.id.localeCompare(b.id));

  const journals = await loadPapers(path.join(root, "papers"));
  const science = {id: "science", journals, total: journals.flatMap(({weeks}) => weeks.flatMap(allPapers)).length, checkedAt: checkedAt("science")};
  const site = {topics, science, log, note: await readJson(path.join(root, "weather/note.json"))};
  const problems = siteProblems(site);
  if (problems.length > 0) throw new Error(`Content problems:\n  ${problems.join("\n  ")}`);
  return site;
}
