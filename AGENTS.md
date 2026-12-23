# Working on this repository

Stet is a small public news site. Each topic is one running list of collapsed blocks, and a block is added only when something meaningful happens. A scheduled Claude run edits it every morning by following `EDITOR.md`. Read `README.md` first.

- The blocks are the product. The morning run, the log and the code exist to serve them.
- Do not add features that report activity. "Nothing changed" must never reach the reader as a message.
- The Science page is a complete list, not a selection: every research paper in the main *Nature*, *Science* and *Cell*, with a section for each journal and a block for each day. It stays off the News page, which is for developments. Readers narrow it with the field buttons, so do not thin the list to make it shorter.
- Journal covers are copyrighted, so link to the current issue and never copy or embed a cover here. The headers in `src/art/` are our own pictures (1600 × 600, WebP) with the journal's name drawn in at full height, in lettering that is not the journal's logo. The flowers in Nature's come from Köhler's Medizinal-Pflanzen (1887, public domain). `src/papers.mjs` holds its rules. Drafts come from `npm run papers`, so titles and links are never typed by hand.
- One topic is one segment. Do not split a topic into several stories.
- `src/content.mjs` is the one place that decides whether content is valid. Put new content rules there, with a test.
- Published blocks are permanent. The only edit they can receive is a `correction`.
- News pages are plain HTML and must read fully without scripts. Keep runtime dependencies at zero; fonts ship with the build.
- The weather page is the one exception: it reads the National Weather Service in the visitor's browser, so it is never stale. `src/weather.js` turns that data into what the page shows, and is pure and tested. Warnings are shown exactly as issued.
- The colored note on the weather page is the morning run's own judgement, in `weather/note.json`. Do not turn it back into rules. The page takes it down after 30 hours and greys it out when a warning appears that the note did not know about. Keep both: old or overtaken advice must never look current.
- Green, yellow and red belong to that note only, and always come with words.
- Blue (`--new`) means new. Do not use it for anything else.
- Design for a phone first. The page must be useful with every block closed.
- Pull requests build and test but never publish. Only `main` publishes, and only after every page opens cleanly in a browser. Do not weaken that check to get something out.
- The repository is public. Keep anything personal out of it. News comes from public web sources, never from the owner's email.

Publish with `npm run release -- "message"`, which stops before committing if any check fails. Look at the screenshots too (`SMOKE_SCREENSHOTS=shots`); the check cannot tell whether a page reads well.
