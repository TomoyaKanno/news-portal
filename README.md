# Stet

[Open the site](https://tomoyakanno.github.io/news-portal/)

A news page for people who follow a few things closely and don't want a daily report about them. Each topic has one story that says where things stand now. It changes only when the facts do.

*Stet* is a proofreader's mark. It means "let it stand".

## How it works

1. Every morning a scheduled Claude run reads each story and looks for news, following [EDITOR.md](EDITOR.md).
2. It compares what it finds with the story's own rules for what counts as a change. Usually nothing does, and only the "last checked" time moves.
3. When something has changed, it adds a new version of the story with its sources. Earlier versions stay readable.
4. GitHub checks the content, builds the site, opens every page in a browser and publishes only if all of that works.

| Location | Contents |
| --- | --- |
| `stories/<id>/brief.json` | What the story is about, and what does and does not change it |
| `stories/<id>/<date>.json` | One version of the story. The newest is the current one. |
| `log/` | What each morning looked at and decided |
| `src/`, `scripts/` | Content rules, page templates, build and checks |

The stories live on `main` next to the code, because every version is meant to be kept and read. The built site is never committed.

## Common changes

**Follow something new.** Add a folder in `stories/` with a `brief.json`. Keep the question narrow: "When will Rapidus make 2nm chips?" works, "semiconductors" does not. The first version needs a file named after its date and an entry in the log.

**Too many updates, or too few.** Edit `changes_the_story` and `leaves_it_alone` in that story's brief.

**Stop following something.** Delete its folder.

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
