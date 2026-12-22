// Research papers from three journals, one file per day of publication.
import {readdir, readFile} from "node:fs/promises";
import path from "node:path";

// A DOI names its journal, so sister journals such as Nature Medicine or Cell
// Reports can never slip in. This is also the order on the page.
const JOURNALS = {Nature: /^10\.1038\/s41586-[\w-]+$/, Science: /^10\.1126\/science\.\w+$/, Cell: /^10\.1016\/j\.cell\.[\d.]+$/};
export const JOURNAL_NAMES = Object.keys(JOURNALS);
export const journalOf = (doi) => JOURNAL_NAMES.find((name) => JOURNALS[name].test(doi));

const LONGEST_SUMMARY = 30; // words: one sentence, one breath
const LONGEST_HEADLINE = 90; // characters
const isText = (value) => typeof value === "string" && value !== "" && value === value.trim();

export function paperProblems({date, headline, papers}, today) {
  const problems = [];
  const need = (ok, message) => ok || problems.push(message);
  need(/^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && date <= today, "a file is named after the day its papers came out, which cannot be in the future");
  need(isText(headline) && headline.length <= LONGEST_HEADLINE, `headline is missing or longer than ${LONGEST_HEADLINE} characters`);
  need(Array.isArray(papers) && papers.length > 0, "no papers");
  for (const {doi, title, author, lab, org, summary} of papers ?? []) {
    need(journalOf(doi), `${doi} is not from the main Nature, Science or Cell`);
    need(isText(title) && isText(author) && isText(org), `${doi} needs a title, an author and an organization`);
    need(lab === undefined || (isText(lab) && lab !== author), `${doi} has a lab that is empty or the same as the author; leave it out`);
    need(isText(summary) && summary.split(/\s+/).length <= LONGEST_SUMMARY && /[.?]$/.test(summary), `${doi} needs a one-sentence summary of at most ${LONGEST_SUMMARY} words`);
  }
  return problems;
}

export function repeatedPapers(days) {
  const all = days.flatMap(({papers}) => papers.map(({doi}) => doi));
  return [...new Set(all.filter((doi, i) => all.indexOf(doi) !== i))].map((doi) => `${doi} is listed twice`);
}

// Newest day first.
export async function loadPapers(folder) {
  const files = (await readdir(folder).catch(() => [])).filter((file) => file.endsWith(".json")).sort().reverse();
  return Promise.all(files.map(async (file) => ({date: file.replace(/\.json$/, ""), ...JSON.parse(await readFile(path.join(folder, file), "utf8"))})));
}
