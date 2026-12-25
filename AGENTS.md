# Working on this repository

Stet is a small public news site. Each topic is one running list of collapsed blocks, and a block is added only when something meaningful happens. A scheduled Claude run edits it every morning by following `EDITOR.md`. Read `README.md` first.

## What must stay true

- The blocks are the product. The morning run, the log and the code exist to serve them. Never add a feature that reports activity: "nothing changed" must not reach the reader as a message.
- It is a dashboard, not an archive. `src/current.mjs` decides what is still on the page: stories for 90 days, ten at most and the newest three always, and papers for four weeks. What has left stays in the repository. Do not add an archive page.
- A topic is a running list of stories unless its brief says `"format": "launches"`. Then it is a list of products with one line each: new or refresh, maker and model. The owner wants no text there, so do not add any. He also wants only launches that have just happened: one that was missed for weeks stays out (`STILL_NEWS` in `src/content.mjs`), because this is a news site and not a catalog. It always stands last on the page, however new its lines are.
- Frontier AI has `"format": "models"`: one row for each of three labs, Anthropic, OpenAI and Google, kept in `topics/ai/models.json` and changed in place. The owner asked for the models, the days since their release, and at most three credible rumors about the next one behind a tap. Keep it that lean. He wants it short, so the three labs share one soft, raised tile with one line each: the newest model at the left, and the others as cards beside it that take turns, one short round of all labs and then six seconds of rest (`src/site/cards.js`). The expected date waits inside. There are three kinds of card and no more: the standard one, a bright one with a shimmer and three small sparkles for a model's first ten days, and a slightly yellowed one after ninety. The owner tried cards made of metal, wood, cloth and paper, and dropped them as distracting, so readability comes first here, and words keep full contrast. A lab's logo takes the place of the first word of its names as soon as somebody puts a file in `src/site/logos/`; the owner adds those himself, so do not draw any. An open lab shows all its cards. Without scripts, or for a reader who wants less motion, they are a plain list. It stands at the bottom too, just above the cars, however new a model is.
- One topic is one segment. Do not split it into several stories.
- Published blocks are permanent. The only edit they can receive is a `correction`. `now.json` is the one part of a topic that is rewritten: "Coming up" shows the next known date and never one that has passed, and "The story so far" rests on the blocks alone, so it can never say more than they do.
- The repository is public. Keep anything personal out of it, including what the reader works on: that is only in the scheduled task's own instructions. News comes from public web sources, never from the owner's email.
- News and Science are plain HTML and must read fully without scripts. Marks, dots and the line from the weather note are extras. There are no runtime dependencies, and fonts ship with the build.

## Where things are

- `topics/<topic>/brief.json` says what counts as news for a topic: two lists of examples, and an optional `test`, one question to judge by. The log page shows all three.
- `src/content.mjs` decides whether content is valid, and `src/papers.mjs` does so for papers. Put a new content rule there, with a test.
- `src/pages/` has one file for each page, and `parts.mjs` for what they share. `src/build.mjs` writes the site to a folder.
- `src/site/` is what the browser gets. `weather.js` turns the forecast into what the page shows, with no page or network code, so it can be tested. `service.js` asks for it. `sign.js` has the lamps and what makes a sign run, and `board.js` the boards.
- `test/busy-site.mjs` is a made-up site that uses every feature at the limit of the rules. The browser checks run on it as well as on the real one. When you add a feature, put it there and check it in `scripts/smoke/`.

## The front page

- It answers "is there anything new?" on one or two screens of a phone: the weather, the newest story of each topic, and the top five of three journals. Every line leads to its own page. It holds nothing that is not on one of them, and nothing to open or set.
- A topic stands there for seven days after its newest story, and the three newest topics always do. New cars come last.
- The three journals each have a board like the ones over a platform, in a dark metal frame with the name printed on it (`src/site/board.js`). The owner designed this step by step: the names on the frame and not in lamps, three boards and not one that turns, a small window that flips between "New: Yesterday" and the date. The name is lit from behind while the journal has something from today or yesterday.
- Lamps stay on the boards. The owner tried little lamp signs in the news box and took them out, because the box is flat. What is new there says so in plain green type.
- "New" here means that it happened today or yesterday, the same for every reader. The blue mark on the other pages means new to this reader. Keep the two apart.
- A board shows a pick's `line` where it fits and its `short` headline elsewhere. The text stays under the lamps for a screen reader, and takes their place for a reader who set large letters or high contrast.
- The weather there is the note's first sentence, with the temperature and any warning read live. A newer warning takes the note's place, and an old note gives way to the forecast.
- The day after a big AI model came out, a small plane pulls "Happy Frontier Model Release Day" across the page, once for each browser, and the balloon on its banner becomes a purple dot beside News until the news is opened (`src/site/plane.js`). The owner's joke and his design: brief, over the page and not part of it, nothing hidden, no names. A strip, a lamp sign over the tabs and sad fireworks were tried and dropped. Which models count is in `EDITOR.md`, and the last one is in `topics/ai/release-day.json`. Purple is for this alone. A reader who wants less motion gets the dot only.
- The news was on the front page until December 2026. `src/site/front.js` sends old links to a story on to `/news/`, so keep that.

## How it should look and behave

- Design for a phone first. The page must be useful with every block closed, and the first screen belongs to stories. Explain the site in the footer or the log, not above the first headline.
- Each section is one box with a thin border (`--edge`), a little darker than the lines between its blocks (`--rule`). Keep the two apart.
- Sections are laid out by their own width (`@container section`), so a narrow column on a computer looks like a phone. From 72rem they stand side by side.
- Blue (`--new`) means new to this reader, and nothing else is blue. A story is marked until it is opened, or until the day after its headline was on screen, so nobody has to clear marks by hand. A dot on a tab means something new is waiting on that page.
- A block with an `edit` shows it while closed: the old fact struck out, the new one written in. Keep it short enough for one or two lines.
- A page that was left open checks for a newer edition when the reader comes back to it, and loads it (`src/site/nav.js`). Yesterday's page must not pass for today's.
- Nothing may move once the page is up. Safari does not hold the reader's place when something appears higher up.

## Science

- For each journal and week, the five papers most worth the reader's time, best first, with the titles of the rest behind one tap. Five are always on show, so a week that has just begun keeps the one before it open.
- The choosing is the morning run's judgement. Do not turn it into categories, filters or scores: the owner tried field filters and dropped them.
- The reader can switch between five lines and a lead story. Keep both working.
- Drafts come from `npm run papers`, so titles and links are never typed by hand.

- Each pick also has a `short` headline for the front page. `ROOM` in `src/site/board.js` is how many lamps it may take on the narrowest phone, and the content check measures it.
- The titles that were not picked stand in a closed list under the five, with the first author, the corresponding author and the lab, which the owner asked for. In December 2026 Nature's went by on a lamp sign on that line for a short while. The owner had it taken off, so leave this page without lamps.

## Weather

- Today's forecast and the warnings are read from the National Weather Service in the visitor's browser, so they are never stale. Warnings are shown exactly as issued.
- The colored note is the morning run's own judgement, in `weather/note.json`. Do not turn it back into rules. The page takes it down after 30 hours and greys it out when a warning appears that the note did not know about. Keep both: old or overtaken advice must never look current.
- A lamp sign at the end of the page, like the ones in old bullet trains (`hangSign` in `src/site/sign.js`), tells the weather in five other cities, which the owner chose (`src/site/elsewhere.js`). It runs only while it is in sight and its list is closed, and it is a picture of the text in that list. It comes from Open-Meteo, because the National Weather Service covers the United States only. It is an extra: when that service does not answer, the page says nothing about it.
- Green, yellow and red papers belong to that note only, and always come with words.

## Pictures

- The headers in `src/site/art/` are 1600 × 210 AVIF files, slim on purpose. The originals, source photos and scripts are on the `pictures` branch.
- News and weather titles are real text laid over the picture in white, so keep its left 60% dark. The browser check measures the contrast behind the letters and fails under 4.5.
- A topic's picture is `<topic>.avif`, with a `picture` in its brief that gives the alt text and the credits. The licenses ask for the credits and the note about changes in the footer, so keep them there.
- Use real photos that are free to edit and share, never a company's press photos. A picture drawn in code for this site is fine too, as DRAM's is; its brief says `drawn_here` instead of naming credits. No generated images. Never mirror a plane, because its lettering would read backwards.
- Journal covers are copyrighted. Link to the current issue, and never copy or embed a cover. The lettering on our own headers is not the journals' logos.

## Publishing

Publish with `npm run release -- "message"`. It stops before committing if any check fails. Look at the screenshots too (`SMOKE_SCREENSHOTS=shots`), because the check cannot tell whether a page reads well.

Only `main` publishes, and only after every page opens cleanly in Chrome. A second workflow repeats the browser checks in the engines behind Safari and Firefox when the code changes. It does not hold up the news, so look at its result yourself. Do not weaken a check to get something out. A check has to pass on every future morning too, so it must not depend on today's date, the year or how much news there is: one that only works this year would stop the site on January 1.
