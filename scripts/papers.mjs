// Drafts entries for new papers from PubMed records, so titles, names and links
// are copied and never retyped. Give it the saved results of the PubMed lookup.
// It keeps research from the main Nature, Science and Cell, skips papers already
// listed, adds the rest to `others` in papers/<journal>/<Monday>.json, and prints the
// abstracts to pick from. `npm run check` refuses a week until its picks are made.
import {mkdir, readFile, writeFile} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {allPapers, journalOf, loadPapers, weekOf} from "../src/papers.mjs";

const folder = fileURLToPath(new URL("../papers", import.meta.url));
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const NOT_RESEARCH = ["Comment", "News", "Editorial", "Letter", "Published Erratum", "Retraction Notice", "Biography", "Interview"];
const SHORTEST_ABSTRACT = 400; // characters; commentaries have one line, papers a paragraph

const dayOf = ({electronic_publication_date: online, publication_date: printed}) => {
  const {year, month, day} = online ?? printed;
  const number = MONTHS.indexOf(month) + 1 || Number(month);
  return `${year}-${String(number).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
};
const nameOf = (author) => author?.collective_name ?? [author?.fore_name, author?.last_name].filter(Boolean).join(" ").replace(/\b([A-Z])(?=[\s-])/g, "$1.");

const weeks = (await loadPapers(folder)).flatMap((journal) => journal.weeks);
const listed = new Set(weeks.flatMap(allPapers).map(({doi}) => doi));
const added = new Map();
for (const file of process.argv.slice(2)) {
  for (const record of JSON.parse(await readFile(file, "utf8")).articles ?? []) {
    const doi = record.identifiers.doi ?? "";
    const abstract = record.abstract ?? "";
    if (!journalOf(doi) || listed.has(doi) || abstract.length < SHORTEST_ABSTRACT) continue;
    if (/\b[Tt]his (Perspective|Review)\b/.test(abstract) || record.article_types.some((type) => NOT_RESEARCH.includes(type))) continue;
    listed.add(doi);
    const [first, last] = [record.authors[0], record.authors.at(-1)];
    const date = dayOf(record);
    const key = `${journalOf(doi)} ${weekOf(date)}`;
    added.set(key, [...added.get(key) ?? [], {doi, title: record.title.replace(/\.$/, ""), author: nameOf(first), lab: nameOf(last), date}]);
    console.log(`${date} ${journalOf(doi)} ${doi}\n${record.title}\nFirst: ${nameOf(first)}, ${first?.affiliations?.[0] ?? "?"}\nLast: ${nameOf(last)}, ${last?.affiliations?.[0] ?? "?"}\n${abstract}\n`);
  }
}
for (const [key, papers] of added) {
  const [journal, week] = key.split(" ");
  const {picks, others} = weeks.find((item) => item.journal === journal && item.week === week) ?? {picks: [], others: []};
  await mkdir(path.join(folder, journal.toLowerCase()), {recursive: true});
  await writeFile(path.join(folder, journal.toLowerCase(), `${week}.json`), `${JSON.stringify({picks, others: [...papers, ...others]}, null, 2)}\n`);
}
console.log(added.size === 0 ? "No new papers." : `Drafted ${[...added].map(([key, papers]) => `${papers.length} for ${key.replace(" ", ", week of ")}`).join(", ")}.`);
