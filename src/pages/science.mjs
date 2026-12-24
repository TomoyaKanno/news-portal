import {issueOf, whoWrote} from "../papers.mjs";
import {blockList, checkedLine, esc, frame, shortDay, splitWeeks} from "./parts.mjs";

// PubMed writes H_2_O and ^13^C for lowered and raised characters.
const scientific = (text) => esc(text).replace(/_([^_\s]+)_/g, "<sub>$1</sub>").replace(/\^([^^\s]+)\^/g, "<sup>$1</sup>");
const paperLink = ({doi, title}) => `<a href="https://doi.org/${esc(doi)}">${scientific(title)}</a>`;
const byline = ({author, lab, lab_org: labOrg, org}) => esc(labOrg
  ? `${author}, ${org}; ${lab} lab, ${labOrg}`
  : [author, lab && `${lab} lab`, org].filter(Boolean).join(", "));

const names = (paper) => whoWrote(paper).map(({name, corresponding}) => (corresponding ? `<span data-mail>${esc(name)}</span> (corresponding)` : `<span>${esc(name)}</span>`)).join(", ");

// One line says what was found. The paper itself is a tap away.
const pickItem = (paper) => `          <li><details class="pick" data-mark="${esc(paper.doi)}">
            <summary><h4>${esc(paper.line)}<span class="fresh" hidden>New</span></h4></summary>
            <div class="paper">
              <p class="title">${paperLink(paper)}</p>
              <p>${esc(paper.summary)}</p>
              <p class="who">${byline(paper)}. Published ${shortDay(paper.date)}.</p>
            </div>
          </details></li>`;

// The picks, best first, then the titles of the rest. Nature has the most of those, so
// they go by on a sign while the list is closed: see sign.js.
const weekList = ({picks, others}, signed = false) => `        <ol class="papers">
${picks.map(pickItem).join("\n")}
        </ol>${others.length === 0 ? "" : `
        <details class="others reveal"${signed ? " data-sign" : ""}>
          <summary><span>The other ${others.length === 1 ? "one" : others.length}, by title</span></summary>
          <ul>
${others.map((paper) => `            <li>${paperLink(paper)}<p class="who">${names(paper)}</p></li>`).join("\n")}
          </ul>
        </details>`}`;

const weekId = ({journal, week}) => `${journal.toLowerCase()}-${week}`;
const weekTally = ({picks, others}) => (others.length > 0 ? `Top ${picks.length} of ${picks.length + others.length}` : `${picks.length} paper${picks.length === 1 ? "" : "s"}`);
const marks = ({picks}) => esc(picks.map(({doi}) => doi).join(" "));

const openWeek = (item) => `      <div class="week" id="${weekId(item)}" data-marks="${marks(item)}">
        <h3 class="when">Week of ${shortDay(item.week)}</h3>
        <p class="tally">${weekTally(item)}</p>
${weekList(item, item.journal === "Nature")}
      </div>`;

const closedWeek = (item) => `      <details class="block past" id="${weekId(item)}" data-marks="${marks(item)}">
        <summary>
          <h3>Week of ${shortDay(item.week)}<span class="fresh" hidden>New</span></h3>
          <span class="tally">${weekTally(item)}</span>
        </summary>
        <div class="inside">
${weekList(item)}
        </div>
      </details>`;

// Each journal's name is drawn in its picture, so the picture's alt text is the heading.
const journalSection = (art) => ({journal, open, closed}, index) => `    <section class="topic" id="${journal.toLowerCase()}">
      <h2><img class="banner" src="../${art[journal]}" width="1600" height="210" alt="${journal}"${index ? ' loading="lazy"' : ""}></h2>
${open.map(openWeek).join("\n")}
${closed.length === 0 ? "" : `${blockList(closed.map(closedWeek))}\n`}      <p class="issue"><a href="${issueOf(journal)}">Current issue and cover</a></p>
    </section>`;

export function sciencePage(site) {
  const journals = site.science.journals.map(({journal, weeks}) => {
    const [open, closed] = splitWeeks(weeks);
    return {journal, open, closed};
  }).filter(({open}) => open.length > 0);
  return frame(site, "science/", {
    title: "Science",
    description: "The five papers most worth knowing about each week in Nature, Science and Cell.",
    footer: `${checkedLine(site.science.checkedAt)}
    <p>Claude, an AI, finds the new papers through PubMed each morning, picks five from each week and sums them up from their abstracts, so a summary can miss something or be wrong. This week’s five can change as more papers come out. The picks lean toward what this site’s reader follows. Each entry names the first author and the lab of the last author, with both institutions when they differ. On the sign, an envelope marks the corresponding author. News, comments, reviews and sister journals are left out.</p>
    <p>The header pictures are this site’s own, with flowers from Köhler’s Medizinal-Pflanzen of 1887. The site has no connection to the journals.</p>
    <p><a href="../log/">Editor’s log</a></p>`,
    body: `    <h1 class="sr">Science</h1>
    <div class="views" role="group" aria-label="Layout" hidden>
      <button type="button" data-view="lines" aria-pressed="true">Five lines</button><button type="button" data-view="lead" aria-pressed="false">Lead story</button>
    </div>
    <div class="topics">
${journals.map(journalSection(site.art)).join("\n")}
    </div>`,
  });
}
