# Working on this repository

Stet is a small public news site. Each story stays the same until something in it stops being true. A scheduled Claude run edits it every morning by following `EDITOR.md`. Read `README.md` first.

- The stories are the product. The morning run, the log and the code exist to serve them.
- Do not add features that report activity. "Nothing changed" must never reach the reader as a message.
- `src/content.mjs` is the one place that decides whether content is valid. Put new content rules there, with a test.
- Dated story files are permanent. Fix a mistake by adding a `correction`.
- Pages are plain HTML and must read fully without scripts. Keep runtime dependencies at zero; fonts ship with the build.
- Blue (`--pencil`) means "this changed". Dots underneath mean "this stands". Do not use either for anything else.
- Design for a phone first.
- Pull requests build and test but never publish. Only `main` publishes, and only after every page opens cleanly in a browser. Do not weaken that check to get something out.
- The repository is public. Keep anything personal, including private news leads, out of it.

Publish with `npm run release -- "message"`, which stops before committing if any check fails. Look at the screenshots too (`SMOKE_SCREENSHOTS=shots`); the check cannot tell whether a page reads well.
