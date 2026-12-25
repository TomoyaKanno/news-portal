import {isList, isModels} from "./content.mjs";

// The site is a dashboard, not an archive. Stories and papers leave it by themselves
// as they age. Their files stay in the repository, where nothing is ever deleted.
const DAYS = 90; // a story's time on the page from the day it happened, or a list's line from the day it was shown
const MOST = 10; // stories in one topic, however busy it is
const WEEKS = 4; // of papers from each journal
export const NEWEST = 3; // stories that are always there, so a quiet topic is never empty
export const NEWEST_LISTED = 5; // the same for a list, where each is one line

// Counted up to the topic's last check, not the clock: if the mornings stop, the
// page stays as it was instead of slowly emptying.
export function currentBlocks({brief, blocks, checkedAt}) {
  if (isModels({brief})) return blocks; // one row for each lab, however old its model is
  const [always, most] = isList({brief}) ? [NEWEST_LISTED, Infinity] : [NEWEST, MOST];
  const oldest = new Date(Date.parse(checkedAt.slice(0, 10)) - DAYS * 86_400_000).toISOString().slice(0, 10);
  return blocks.filter(({shown_on: shown, happened_on: day = shown}, i) => i < always || (i < most && day >= oldest));
}

// A big model from a lab that has no row of its own is there for one day, the one after it
// came out, so that the dot of the release day leads to something.
export const guest = ({release, blocks, checkedAt}) => (release && !blocks.some(({lab}) => lab === release.lab) && Date.parse(checkedAt.slice(0, 10)) - Date.parse(release.released_on) <= 86_400_000 ? release : null);

export const current = ({topics, science, ...rest}) => ({
  ...rest,
  topics: topics.map((topic) => ({...topic, blocks: currentBlocks(topic)})),
  science: {...science, journals: science.journals.map(({journal, weeks}) => ({journal, weeks: weeks.slice(0, WEEKS)}))},
});
