// Reads every story, brief and log entry, and refuses anything that breaks the
// rules in EDITOR.md. The site is only ever built from content that passed.
import {readdir, readFile} from "node:fs/promises";
import path from "node:path";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const VERSION = /^\d{4}-\d{2}-\d{2}(-[2-9])?$/;
const KINDS = ["first", "update", "correction"];
const OUTCOMES = ["first", "unchanged", "updated", "failed"];
const LONGEST_QUOTE = 14; // words

const readJson = async (file) => {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    throw new Error(`${file}: ${error.message}`);
  }
};

const isText = (value) => typeof value === "string" && value.trim() !== "" && value === value.trim();
const isDate = (value) => DATE.test(value) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

export function versionProblems(version, slug, previous) {
  const problems = [];
  const need = (ok, message) => ok || problems.push(message);

  need(KINDS.includes(version.kind), `kind must be one of ${KINDS.join(", ")}`);
  need((version.kind === "first") === !previous, "only the oldest version is \"first\"");
  need(isDate(version.changed_on) && version.changed_on <= slug.slice(0, 10), "changed_on must be a real date, not after the version");
  need(!previous || version.changed_on >= previous.changed_on, "changed_on cannot be earlier than the previous version's");
  for (const field of ["headline", "summary", "why"]) need(isText(version[field]), `${field} is missing`);
  need((version.headline ?? "").length <= 110, "headline is longer than 110 characters");

  const sources = version.sources ?? {};
  const cited = new Set();
  const cites = (item, where) => {
    need(Array.isArray(item?.sources) && item.sources.length > 0, `${where} has no source`);
    for (const id of item?.sources ?? []) {
      need(id in sources, `${where} cites "${id}", which is not listed`);
      cited.add(id);
    }
  };

  const {edit = {}, body = [], facts = [], timeline = [], watch = []} = version;
  need(isText(edit.subject) && isText(edit.was) && isText(edit.now), "edit needs subject, was and now");
  need(edit.was !== edit.now, "edit.was and edit.now are the same, so nothing changed");
  cites(edit, "edit");
  need(body.length > 0, "body is empty");
  body.forEach((item, i) => (need(isText(item.text), `paragraph ${i + 1} is empty`), cites(item, `paragraph ${i + 1}`)));
  facts.forEach((item) => (need(isText(item.label) && isText(item.value), "a fact needs label and value"), cites(item, `fact "${item.label}"`)));
  timeline.forEach((item, i) => {
    need(isDate(item.date) && isText(item.text), `timeline entry ${i + 1} needs a date and text`);
    need(i === 0 || timeline[i - 1].date <= item.date, `timeline entry ${i + 1} is out of order`);
    cites(item, `timeline ${item.date}`);
  });
  watch.forEach((item) => need(isText(item.what) && isText(item.when), "a watch item needs what and when"));

  for (const [id, source] of Object.entries(sources)) {
    need(isText(source.publisher) && isText(source.title), `source "${id}" needs publisher and title`);
    need(/^https:\/\/[^\s]+$/.test(source.url ?? ""), `source "${id}" needs an https link`);
    need(isDate(source.date) && source.date <= slug.slice(0, 10), `source "${id}" needs a date, not after the version`);
    need(cited.has(id), `source "${id}" is listed but never cited`);
  }

  // A rewrite with nothing new behind it is drift, not news.
  if (previous && version.kind === "update") {
    const known = new Set(Object.values(previous.sources).map((source) => source.url));
    need(edit.sources?.some((id) => sources[id] && !known.has(sources[id].url)), "an update must rest on a source the last version did not have");
  }

  const prose = [version.headline, version.summary, version.why, edit.was, edit.now, ...[...body, ...timeline].map((item) => item.text)];
  for (const quote of prose.join("\n").matchAll(/[“"]([^”"\n]+)[”"]/g)) {
    need(quote[1].split(/\s+/).length <= LONGEST_QUOTE, `quote is longer than ${LONGEST_QUOTE} words: "${quote[1].slice(0, 40)}…"`);
  }
  return problems;
}

export function briefProblems(brief, id) {
  const problems = [];
  if (brief.id !== id) problems.push(`id must be "${id}"`);
  for (const field of ["topic", "question"]) if (!isText(brief[field])) problems.push(`${field} is missing`);
  for (const field of ["changes_the_story", "leaves_it_alone", "searches"]) {
    if (!Array.isArray(brief[field]) || brief[field].length === 0 || !brief[field].every(isText)) problems.push(`${field} needs at least one line`);
  }
  return problems;
}

export function logProblems(entries, ids, now = Date.now()) {
  const problems = [];
  entries.forEach((entry, i) => {
    const where = `check ${i + 1}`;
    if (Number.isNaN(Date.parse(entry.checked_at)) || !/[+-]\d{2}:\d{2}$/.test(entry.checked_at)) problems.push(`${where}: checked_at needs a time with its offset`);
    if (Date.parse(entry.checked_at) > now + 300_000) problems.push(`${where}: checked_at is in the future; use the real time`);
    if (i > 0 && Date.parse(entry.checked_at) <= Date.parse(entries[i - 1].checked_at)) problems.push(`${where}: checks must run oldest to newest`);
    for (const [id, result] of Object.entries(entry.stories ?? {})) {
      if (!ids.includes(id)) problems.push(`${where}: unknown story "${id}"`);
      if (!OUTCOMES.includes(result.outcome)) problems.push(`${where}: ${id} needs an outcome from ${OUTCOMES.join(", ")}`);
      if (!isText(result.note)) problems.push(`${where}: ${id} needs a note`);
      for (const item of result.set_aside ?? []) {
        if (!isText(item.title) || !isText(item.reason) || !/^https:\/\//.test(item.url ?? "")) problems.push(`${where}: ${id} has a set-aside item without title, link or reason`);
      }
    }
    if (Object.keys(entry.stories ?? {}).length === 0) problems.push(`${where}: no stories`);
  });
  return problems;
}

export async function loadContent(root) {
  const problems = [];
  const stories = [];
  const folders = (await readdir(path.join(root, "stories"), {withFileTypes: true})).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();

  for (const id of folders) {
    const folder = path.join(root, "stories", id);
    const brief = await readJson(path.join(folder, "brief.json"));
    problems.push(...briefProblems(brief, id).map((problem) => `${id}/brief: ${problem}`));
    const slugs = (await readdir(folder)).filter((file) => file !== "brief.json").map((file) => file.replace(/\.json$/, "")).sort();
    const versions = [];
    for (const slug of slugs) {
      if (!VERSION.test(slug)) {
        problems.push(`${id}/${slug}: a version is named after its date, such as 2027-01-15.json`);
        continue;
      }
      const version = await readJson(path.join(folder, `${slug}.json`));
      problems.push(...versionProblems(version, slug, versions.at(-1)).map((problem) => `${id}/${slug}: ${problem}`));
      versions.push({...version, slug});
    }
    if (versions.length === 0) problems.push(`${id}: no version yet`);
    else stories.push({id, brief, versions, current: versions.at(-1)});
  }

  const log = [];
  for (const file of (await readdir(path.join(root, "log"))).filter((name) => name.endsWith(".json")).sort()) {
    log.push(...await readJson(path.join(root, "log", file)));
  }
  problems.push(...logProblems(log, folders).map((problem) => `log: ${problem}`));

  if (problems.length > 0) throw new Error(`Content problems:\n  ${problems.join("\n  ")}`);

  // A failed check does not count: the page must not claim a story was looked at.
  for (const story of stories) {
    story.checkedAt = log.findLast((entry) => story.id in entry.stories && entry.stories[story.id].outcome !== "failed")?.checked_at;
    if (!story.checkedAt) throw new Error(`Content problems:\n  ${story.id}: never checked, so it cannot be published`);
  }
  stories.sort((a, b) => b.current.changed_on.localeCompare(a.current.changed_on) || a.id.localeCompare(b.id));
  return {stories, log};
}
