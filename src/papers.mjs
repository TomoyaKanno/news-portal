// Research papers from three journals: a folder for each, a file for each week,
// named after its Monday.
import {readdir, readFile} from "node:fs/promises";
import path from "node:path";
import {ROOM} from "./site/board.js";
import {lampsWide} from "./site/sign.js";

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

// How many papers a week shows. The rest are listed by title under them.
export const PICKS = 5;
export const allPapers = ({picks = [], others = []}) => [...picks, ...others];

const LONGEST_SUMMARY = 30; // words: one sentence, one breath
const LONGEST_LINE = 70; // characters, two lines on a phone
const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const isText = (value) => typeof value === "string" && value !== "" && value === value.trim();

// Weeks run Monday to Sunday.
export function weekOf(date) {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7);
  return day.toISOString().slice(0, 10);
}

// Who wrote a paper, from its PubMed record: the first author, the last one, who usually
// runs the lab, where each works, and whom to write to. Nature and Cell give the address
// of every corresponding author. Science gives none.
const nameOf = (author) => (author.collective_name ?? [author.fore_name, author.last_name].filter(Boolean).join(" ")).replace(/\b([A-Z])(?=[\s-])/g, "$1.").replaceAll("'", "’");
const UNIVERSITY = /Universi|\bETH\b|Polytechni|Institute of (Science and )?Technology|\bMIT\b/;
const INSTITUTION = /Institut|Hospital|Cent(er|re)\b|College|School|Academy|Laborator|Observator|Museum/;
// The everyday name is the editor's to give. This finds the part of an address to start from.
export function placeOf(address = "") {
  const parts = address.split(/[;.](?=\s|$)/)[0].split(/,\s+/);
  const at = [UNIVERSITY, INSTITUTION].map((kind) => parts.findLastIndex((part) => kind.test(part))).find((i) => i >= 0) ?? 0;
  const campus = /^University of California$/.test(parts[at]) ? `, ${parts[at + 1]}` : "";
  return (parts[at] + campus).replace(/ School of .*| \([^)]*\)$/, "").replace(/^The /, "").replaceAll("'", "’");
}
export function peopleOf({authors}) {
  const [first, last] = [authors[0], authors.at(-1)];
  const [org, labOrg] = [first, last].map(({affiliations}) => placeOf(affiliations?.[0]));
  const corresponding = authors.filter(({affiliations}) => affiliations?.some((address) => address.includes("@"))).map(nameOf);
  return {
    author: nameOf(first), org,
    ...(last !== first && {lab: nameOf(last), ...(labOrg !== org && {lab_org: labOrg})}),
    ...(corresponding.length > 0 && {corresponding}),
  };
}

// How a line of names goes: the first author, whom to write to, and the lab. When the
// corresponding authors are many, the one who runs the lab stands for them.
export function whoWrote({author, corresponding = [], lab, lab_org: labOrg, org}) {
  const lead = [lab, author].find((name) => corresponding.includes(name)) ?? corresponding.at(-1);
  const more = corresponding.filter((name) => name !== lead && name !== author).length;
  const others = more > 0 ? ` and ${more} other${more > 1 ? "s" : ""}` : "";
  return [
    {name: author + (lead === author ? others : ""), corresponding: corresponding.includes(author)},
    ...(lead && lead !== author ? [{name: lead + others, corresponding: true}] : []),
    {name: [lab && lab !== lead && `${lab} lab`, labOrg ?? org].filter(Boolean).join(", ")},
  ];
}

export function paperProblems({journal, week, picks, others}, today) {
  const problems = [];
  const need = (ok, message) => ok || problems.push(message);
  const papers = allPapers({picks, others});
  need(isDate(week) && weekOf(week) === week && week <= today, "a file is named after the Monday of its week, which cannot be in the future");
  need(papers.length > 0, "no papers");
  const wanted = Math.min(PICKS, papers.length);
  need(picks?.length === wanted, `needs ${wanted} picks and has ${picks?.length ?? 0}`);
  for (const {doi, title, date, author, corresponding, lab, lab_org: labOrg, org} of papers) {
    need(journalOf(doi) === journal, `${doi} is not from the main ${journal}`);
    need(isText(title), `${doi} needs a title`);
    need(isText(author) && isText(org), `${doi} needs an author and an organization`);
    need(corresponding === undefined || (corresponding.length > 0 && corresponding.every(isText)), `${doi} has an empty name among its corresponding authors; copy them, or leave the field out`);
    need(lab === undefined || (isText(lab) && lab !== author), `${doi} has a lab that is empty or the same as the author; leave it out`);
    need(labOrg === undefined || (lab && isText(labOrg) && labOrg !== org), `${doi} has a lab_org without a lab, or the same as org; leave it out`);
    need(isDate(date) && weekOf(date) === week && date <= today, `${doi} needs the day it came out, in the week of ${week} and not in the future`);
  }
  for (const {doi, line, short, summary} of picks ?? []) {
    need(isText(line) && line.length <= LONGEST_LINE && !/[.]$/.test(line), `${doi} needs a line of at most ${LONGEST_LINE} characters, with no period`);
    need(isText(short) && !/[.]$/.test(short), `${doi} needs a short headline for the board on the front page, with no period`);
    need(!isText(short) || lampsWide(short) <= ROOM, `${doi} has a short headline that is ${lampsWide(short ?? "") - ROOM} lamps too wide for the board, and a letter takes about six`);
    need(isText(summary) && summary.split(/\s+/).length <= LONGEST_SUMMARY && /[.?]$/.test(summary), `${doi} needs a one-sentence summary of at most ${LONGEST_SUMMARY} words`);
  }
  return problems;
}

export function repeatedPapers(weeks) {
  const all = weeks.flatMap(allPapers).map(({doi}) => doi);
  return [...new Set(all.filter((doi, i) => all.indexOf(doi) !== i))].map((doi) => `${doi} is listed twice`);
}

// The three journals in order, each with its newest week first.
export async function loadPapers(folder) {
  return Promise.all(JOURNAL_NAMES.map(async (journal) => {
    const own = path.join(folder, journal.toLowerCase());
    const files = (await readdir(own).catch(() => [])).filter((file) => file.endsWith(".json")).sort().reverse();
    return {journal, weeks: await Promise.all(files.map(async (file) => ({journal, week: file.replace(/\.json$/, ""), ...JSON.parse(await readFile(path.join(own, file), "utf8"))})))};
  }));
}
