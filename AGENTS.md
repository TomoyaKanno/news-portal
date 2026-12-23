# Working on this repository

Stet is a small public news site. Each topic is one running list of collapsed blocks, and a block is added only when something meaningful happens. A scheduled Claude run edits it every morning by following `EDITOR.md`. Read `README.md` first.

- The blocks are the product. The morning run, the log and the code exist to serve them.
- Do not add features that report activity. "Nothing changed" must never reach the reader as a message.
- The Science page is a selection: for each journal and each week, the five papers most worth the reader's time, best first, with the titles of the rest behind one tap. Five are always on show without a tap, so a week that has just begun keeps the one before it open. The reader can switch between two layouts, five lines or a lead story; keep both working. The choosing is the morning run's judgement, so do not turn it into categories, filters or scores. The owner tried field filters and dropped them. What the reader works on is described only in the scheduled task's own instructions, never in this repository.
- Journal covers are copyrighted, so link to the current issue and never copy or embed a cover here. The headers in `src/art/` are our own pictures (1600 × 210, WebP), slim on purpose. The journal's name starts at the left and is taller than the picture, so its top and bottom are cut off, and the art has the rest of the strip to itself. The lettering is not the journal's logo. The flowers in Nature's come from Köhler's Medizinal-Pflanzen (1887, public domain).
- A news topic can have a picture across its top: `src/art/<id>.webp` in the same size, with a `picture` in its brief that gives the alt text and the credits. The title is real text laid over it in white, so keep the left 60% dark; the browser check measures the contrast behind the letters and fails under 4.5. Boeing and Airbus shows a 777 and an A350 nose to nose, the 777 coming out of the night. Rapidus shows a real wafer photo, with the lens and the exposure light drawn on top. The licenses ask for the credits and the note about changes in the page footer, so keep them there. Use only real photos that are free to edit and share, never a company's press photos or an AI-made picture, and never mirror a plane, because its lettering would read backwards.
- `src/papers.mjs` holds the rules for papers. Drafts come from `npm run papers`, so titles and links are never typed by hand.
- One topic is one segment. Do not split a topic into several stories.
- `src/content.mjs` is the one place that decides whether content is valid. Put new content rules there, with a test.
- Published blocks are permanent. The only edit they can receive is a `correction`.
- News pages are plain HTML and must read fully without scripts: marks, dots and the line from the weather note are extras. Keep runtime dependencies at zero; fonts ship with the build.
- The weather page is the one exception: it reads the National Weather Service in the visitor's browser, so it is never stale. `src/weather.js` turns that data into what the page shows, and is pure and tested. Warnings are shown exactly as issued.
- The weather is one card: the city, any official warnings, the note, then the day. In the hours, the temperatures stand higher or lower as they rise and fall, and bars show the chance of rain or snow. On a dry day a sentence replaces the bars.
- The colored note on the weather page is the morning run's own judgement, in `weather/note.json`. Do not turn it back into rules. The page takes it down after 30 hours and greys it out when a warning appears that the note did not know about. Keep both: old or overtaken advice must never look current.
- Green, yellow and red belong to that note only, and always come with words.
- Blue (`--new`) means new. Do not use it for anything else. A story is marked until it is opened, or until the day after its headline was on screen, so nobody has to clear marks by hand. A dot on a tab means something new is waiting on that page (`src/nav.js`).
- On a yellow or red day the first sentence of the weather note stands above the news until the reader has opened the weather page. It is never shown on a green day, never when it is old, and it gives way to a newer official warning.
- Each section sits in a thin border (`--edge`), a little darker than the lines between its blocks (`--rule`). Keep the two apart, so a section reads as one box.
- Design for a phone first. The page must be useful with every block closed. The first screen belongs to stories: explain the site in the footer or the log, not above the first headline.
- When a block has an `edit`, the closed block already shows it: the old fact struck out, the new one written in. That is the site's own way of saying what changed, so keep it short enough for one or two lines.
- On a wide screen the sections stand side by side. They are laid out by their own width (`@container section`), so a narrow column on a computer looks like a phone.
- Pull requests build and test but never publish. Only `main` publishes, and only after every page opens cleanly in a browser. Do not weaken that check to get something out.
- The repository is public. Keep anything personal out of it. News comes from public web sources, never from the owner's email.

Publish with `npm run release -- "message"`, which stops before committing if any check fails. Look at the screenshots too (`SMOKE_SCREENSHOTS=shots`); the check cannot tell whether a page reads well.
