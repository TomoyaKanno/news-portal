import {isList} from "./content.mjs";

// The site is a dashboard, not an archive. Stories and papers leave it by themselves
// as they age. Their files stay in the repository, where nothing is ever deleted.
const DAYS = 90; // a story's time on the page, counted from the day it happened
const MOST = 10; // stories in one topic, however busy it is
const MOST_LISTED = 20; // the same for a list, where each is one line
const WEEKS = 4; // of papers from each journal
export const NEWEST = 3; // stories that are always there, so a quiet topic is never empty
export const NEWEST_LISTED = 5; // lines of a list on show before "Show more"

// Counted up to the topic's last check, not the clock: if the mornings stop, the
// page stays as it was instead of slowly emptying.
export function currentBlocks({brief, blocks, checkedAt}) {
  const most = isList({brief}) ? MOST_LISTED : MOST;
  const oldest = new Date(Date.parse(checkedAt.slice(0, 10)) - DAYS * 86_400_000).toISOString().slice(0, 10);
  return blocks.filter(({happened_on: day}, i) => i < NEWEST || (i < most && day >= oldest));
}

export const current = ({topics, science, ...rest}) => ({
  ...rest,
  topics: topics.map((topic) => ({...topic, blocks: currentBlocks(topic)})),
  science: {...science, journals: science.journals.map(({journal, weeks}) => ({journal, weeks: weeks.slice(0, WEEKS)}))},
});
