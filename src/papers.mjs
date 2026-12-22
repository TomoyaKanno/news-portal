// Research papers from three journals: a folder for each, a file for each day.
import {readdir, readFile} from "node:fs/promises";
import path from "node:path";

// A DOI names its journal, so sister journals such as Nature Medicine or Cell
// Reports can never slip in. This is also the order on the page.
const JOURNALS = {
  Nature: {doi: /^10\.1038\/s41586-[\w-]+$/, issue: "https://www.nature.com/nature/current-issue"},
  Science: {doi: /^10\.1126\/science\.\w+$/, issue: "https://www.science.org/toc/science/current"},
  Cell: {doi: /^10\.1016\/j\.cell\.[\d.]+$/, issue: "https://www.cell.com/cell/current"},
};
export const JOURNAL_NAMES = Object.keys(JOURNALS);
export const journalOf = (doi) => JOURNAL_NAMES.find((name) => JOURNALS[name].doi.test(doi));
export const issueOf = (journal) => JOURNALS[journal].issue;

// What a reader can filter by, in page order. A paper is listed under its first
// field and found under either. EDITOR.md says what belongs where.
export const FIELDS = {
  health: "Health",
  cells: "Cells",
  genes: "Genes and evolution",
  brain: "Brain",
  computing: "AI",
  earth: "Earth and space",
  physics: "Physics and materials",
};

const LONGEST_SUMMARY = 30; // words: one sentence, one breath
const LONGEST_HEADLINE = 90; // characters
const isText = (value) => typeof value === "string" && value !== "" && value === value.trim();

export function paperProblems({journal, date, headline, papers}, today) {
  const problems = [];
  const need = (ok, message) => ok || problems.push(message);
  need(/^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && date <= today, "a file is named after the day its papers came out, which cannot be in the future");
  need(isText(headline) && headline.length <= LONGEST_HEADLINE, `headline is missing or longer than ${LONGEST_HEADLINE} characters`);
  need(Array.isArray(papers) && papers.length > 0, "no papers");
  for (const {doi, title, author, lab, org, fields, summary} of papers ?? []) {
    need(journalOf(doi) === journal, `${doi} is not from the main ${journal}`);
    need(isText(title) && isText(author) && isText(org), `${doi} needs a title, an author and an organization`);
    need(Array.isArray(fields) && [1, 2].includes(fields.length) && new Set(fields).size === fields.length && fields.every((field) => field in FIELDS), `${doi} needs one or two fields from ${Object.keys(FIELDS).join(", ")}`);
    need(lab === undefined || (isText(lab) && lab !== author), `${doi} has a lab that is empty or the same as the author; leave it out`);
    need(isText(summary) && summary.split(/\s+/).length <= LONGEST_SUMMARY && /[.?]$/.test(summary), `${doi} needs a one-sentence summary of at most ${LONGEST_SUMMARY} words`);
  }
  return problems;
}

export function repeatedPapers(days) {
  const all = days.flatMap(({papers}) => papers.map(({doi}) => doi));
  return [...new Set(all.filter((doi, i) => all.indexOf(doi) !== i))].map((doi) => `${doi} is listed twice`);
}

// The three journals in order, each with its newest day first.
export async function loadPapers(folder) {
  return Promise.all(JOURNAL_NAMES.map(async (journal) => {
    const own = path.join(folder, journal.toLowerCase());
    const files = (await readdir(own).catch(() => [])).filter((file) => file.endsWith(".json")).sort().reverse();
    return {journal, days: await Promise.all(files.map(async (file) => ({journal, date: file.replace(/\.json$/, ""), ...JSON.parse(await readFile(path.join(own, file), "utf8"))})))};
  }));
}
