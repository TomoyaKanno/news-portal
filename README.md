# Stet

[Open the site](https://tomoyakanno.github.io/news-portal/)

A news page for people who follow a few things closely and don't want a daily report about them. Each topic is one running list of major developments, collapsed to their headlines. The three newest are on show and the rest sit behind "Show more". A new one appears only when something meaningful happens, and it leaves again after 90 days.

The front page shows the day at a glance: the weather, the newest story of each topic, and the week's five best papers from *Nature*, *Science* and *Cell* on three small departure boards. Everything on it leads to the page where the rest is.

On a wide screen the topics stand side by side. A dot on a tab means something new is waiting there, and a "New" mark goes away once you have opened the story or the day after you saw its headline.

*Stet* is a proofreader's mark. It means "let it stand".

## How it works

1. Every morning a scheduled Claude run looks for news on each topic, following [EDITOR.md](EDITOR.md).
2. It compares what it finds with the blocks already there and the topic's own rules for what counts. Usually nothing does, and only the "last checked" time moves.
3. When something has happened, it adds one block with its sources. Published blocks are never rewritten, only corrected.
4. It keeps two parts of each topic true: the next known date, and one paragraph on the story so far, written only from the blocks.
5. It reads the new research papers in *Nature*, *Science* and *Cell* on PubMed and keeps the five most worth knowing about from each week, each with a one-line finding, a short headline for the front page and a one-sentence summary.
6. It reads the week's forecast and writes the day's weather note.
7. GitHub checks the content, builds the site, opens every page in a browser and publishes only if all of that works.

| Location | Contents |
| --- | --- |
| `topics/<topic>/brief.json` | What the topic is, and what does and does not earn a block |
| `topics/<topic>/blocks/` | One file per development, or per product in a list such as new cars |
| `topics/ai/models.json` | The AI labs: the current public models of each, and what is known about the next |
| `topics/ai/release-day.json` | The last model that was big enough for the plane on the front page |
| `topics/<topic>/now.json` | The next known dates, and the story so far in one paragraph |
| `papers/<journal>/<Monday>.json` | The week's five picks from *Nature*, *Science* or *Cell*, and the titles of the rest, shown on `/science/` |
| `log/` | What each morning looked at and decided |
| `weather/note.json` | This morning's weather note and its color |
| `src/` | The content rules, the templates in `src/pages/`, and in `src/site/` the styles, scripts and pictures the browser gets |
| `scripts/`, `test/` | The commands below, the browser checks, and a made-up site they run on beside the real one |

The blocks live on `main` next to the code. All of them are kept there, also after they have left the page. The built site is never committed.

## News

`/news/` holds the topics. The front page links to its stories, and so does the feed.

## Weather

`/weather/` shows today in Philadelphia, any official warnings, and one short note on what to plan around. Today and the warnings are read from the National Weather Service each time the page is opened. The note is written every morning by the same Claude run that edits the news, after it reads the week's forecast. It is a judgement, not a rule, and so is its color: green for nothing to plan around, yellow for something that is, red for danger.

If no fresh forecast could be read, there is no note that day. "The weather note" in [EDITOR.md](EDITOR.md) says how it is written. Change that if it speaks too often, too rarely, or picks the wrong color.

## Science

`/science/` shows the week's five best papers from the main *Nature*, *Science* and *Cell*, best first. Each is one line that opens to the paper. A switch at the top changes to a lead story, where the first paper is already open, and the choice is remembered on each device. The titles of the rest are one tap away. [EDITOR.md](EDITOR.md) says how they are chosen, and `PICKS` in `src/papers.mjs` sets how many. What the reader cares about is kept in the scheduled task's instructions, not here.

## Common changes

**Follow something new.** Add a folder in `topics/` with a `brief.json`, a `now.json`, at least one block, and an entry in the log.

**Too many blocks, or too few.** Edit `adds_a_block` and `leaves_it_alone` in the topic's brief.

**Stop following something.** Delete its folder.

**Keep stories longer, or let them go sooner.** Change the numbers at the top of `src/current.mjs`.

## Run it locally

You need Node.js 22 and Google Chrome.

```bash
npm ci
npm run check    # content rules
npm test
npm run build    # writes dist/
npm run smoke    # opens every page
npm run release -- "message"   # all of the above, then commit and push
```
