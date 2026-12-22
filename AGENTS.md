# Working on this repository

Stet is a small public news site. Each topic is one running list of collapsed blocks, and a block is added only when something meaningful happens. A scheduled Claude run edits it every morning by following `EDITOR.md`. Read `README.md` first.

- The blocks are the product. The morning run, the log and the code exist to serve them.
- Do not add features that report activity. "Nothing changed" must never reach the reader as a message.
- One topic is one segment. Do not split a topic into several stories.
- `src/content.mjs` is the one place that decides whether content is valid. Put new content rules there, with a test.
- Published blocks are permanent. The only edit they can receive is a `correction`.
- Pages are plain HTML and must read fully without scripts. Keep runtime dependencies at zero; fonts ship with the build.
- Blue (`--new`) means new. Do not use it for anything else.
- Design for a phone first. The page must be useful with every block closed.
- Pull requests build and test but never publish. Only `main` publishes, and only after every page opens cleanly in a browser. Do not weaken that check to get something out.
- The repository is public. Keep anything personal out of it. News comes from public web sources, never from the owner's email.

Publish with `npm run release -- "message"`, which stops before committing if any check fails. Look at the screenshots too (`SMOKE_SCREENSHOTS=shots`); the check cannot tell whether a page reads well.
