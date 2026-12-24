// What the pages do over days: marks that come and go, dates that pass, advice that
// ages. Each check is a reader of its own. These run on the busy site, which always
// has every feature, whatever today's news is.
import {SNOWY} from "../../test/weather-fixture.mjs";
import {alert, iso, PHONE, reader} from "./browser.mjs";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const FRESH = ".fresh";
const DOTS = "header .dot";

export const behaviourChecks = (site) => {
  const {now, content, expect, shot} = site;
  const [{id: topic, blocks, now: {coming_up: ahead}}] = content.topics;
  const [newest, oldest] = [blocks[0].id, blocks.at(-1).id];
  const picks = content.science.journals[0].weeks.map((week) => week.picks[0].doi);
  const visit = async (name, settings) => {
    const session = await reader(site, name, settings);
    session.calm(now);
    await session.at(now);
    return session;
  };

  return [
    async function lateWarning() {
      const session = await visit("four days late");
      await session.at(now + 4 * DAY);
      await session.open("");
      expect(await session.count(".checked.late") === 1, "news: no warning four days after the last check");
      await session.close();
    },

    async function newMarks() {
      const session = await visit("new marks");
      await session.open("");
      expect(await session.count(FRESH) === 0, "news: everything is marked as new on a first visit");
      expect(await session.count(DOTS) === 0, "news: a dot for a page that was never opened");

      await session.forget([newest]);
      await session.open("science/");
      expect(await session.count(DOTS) === 1, "science: no dot on the News tab when a story is new");
      await session.open("weather/");
      expect(await session.count(DOTS) === 1, "weather: no dot on the News tab when a story is new");
      await session.open("");
      expect(await session.count(FRESH) === 1, "news: a new story is not marked");
      await session.open("science/");
      expect(await session.count(DOTS) === 0, "science: the News tab keeps its dot after the headline was seen");
      await session.open("");
      expect(await session.count(FRESH) === 1, "news: a new story loses its mark on the day it was seen");
      await session.page.locator(`[id="${newest}"] > summary`).click();
      await session.page.waitForFunction((id) => JSON.parse(localStorage.getItem("stet-seen-blocks")).includes(id), newest, {timeout: 5000}).catch(() => expect(false, "news: opening a story is not remembered"));
      await session.open("");
      expect(await session.count(FRESH) === 0, "news: a story that was read is still marked");

      await session.forget([oldest]);
      await session.open("");
      expect(await session.count(".more > summary .fresh") === 1, 'news: "Show more" does not say that something behind it is new');
      await session.open("science/");
      expect(await session.count(DOTS) === 0, 'science: the News tab keeps its dot for a story behind "Show more"');
      await session.at(now + DAY);
      await session.open("");
      expect(await session.count(FRESH) === 0, "news: a headline seen yesterday is still marked");
      await session.close();
    },

    async function modelTable() {
      const session = await visit("model table");
      await session.open("");
      const {blocks: rows} = content.topics.find(({id}) => id === "models");
      expect(await session.count("#models .logo") === 1 && (await session.page.locator("#models .newest strong").allTextContents()).join() === "7.7 Colossus-XXL,Claude Fable 5.2,GPT-6.3 Astra", "news: a logo does not take the place of the first word, or does so where there is none");
      const days = () => session.page.locator("#models [data-since]").allTextContents();
      const before = await days();
      expect(before[0] === "0", `news: a model released today is ${before[0]} days old`);
      const rumor = await session.page.locator(`[id="${rows[0].id}"]`).evaluate((row) => row.dataset.marks.split(" ").at(-1));
      await session.forget([rumor]);
      await session.open("");
      expect(await session.count(`[id="${rows[0].id}"] ${FRESH}`) === 1 && await session.count(FRESH) === 1, "news: a new rumor does not mark its lab, or marks more than that");
      await session.page.locator(`[id="${rows[0].id}"] > summary`).click();
      await session.page.waitForFunction((id) => JSON.parse(localStorage.getItem("stet-seen-blocks")).includes(id), rumor, {timeout: 5000}).catch(() => expect(false, "news: reading a rumor is not remembered"));
      await session.at(now + DAY);
      await session.open("");
      expect((await days()).every((count, i) => Number(count) === Number(before[i]) + 1), "news: the days since a release do not go up by one overnight");
      expect(await session.count(FRESH) === 0, "news: a rumor that was read is still marked");
      await session.close();
    },

    // The checks of the pages ask for less motion and see every card. This one does not.
    async function modelCards() {
      const session = await visit("model cards", PHONE);
      await session.open("");
      const lab = session.page.locator("#models .model").first();
      const shows = (names) => session.page.waitForFunction((wanted) => [...document.querySelector(".cards").children].filter((card) => getComputedStyle(card).opacity === "1").map((card) => card.querySelector("strong").textContent).join() === wanted, names.join(), {timeout: 15_000}).catch(() => expect(false, `news: the cards never show ${names.join(" and ")}`));
      const [, ...others] = content.topics.find(({id}) => id === "models").blocks[0].models.map(({name}) => name.replace("Model ", "")); // the first word is the lab's
      await shows([others[0]]);
      await lab.scrollIntoViewIfNeeded();
      await session.page.waitForTimeout(1500); // for the glint of a new card to pass
      await shot(session.page, "cards");
      await shows([others[1]]);
      await lab.locator("summary").click();
      await shows(others);
      await session.page.waitForTimeout(6500);
      await shows(others); // nothing moves while a lab is open
      await lab.locator("summary").click();
      await shows([others[1]]);
      await session.close();
    },

    // On the sign a number stands still while its title goes by twice, and then gives way.
    async function paperSign() {
      const session = await visit("paper sign", PHONE);
      await session.open("science/");
      const others = session.page.locator("#nature [data-sign]").first();
      const says = (what, timeout = 60_000) => session.page.waitForFunction((wanted) => document.querySelector("#nature .sign").dataset.shows === wanted, what, {timeout}).catch(() => expect(false, `science: the sign never shows "${what}"`));
      expect(await session.count(".sign") === await session.count("#nature [data-sign]"), "science: a sign is missing, or stands outside Nature");
      expect(await others.locator("li:has(a):has([data-mail])").count() === await others.locator("li").count(), "science: a paper behind the sign has no corresponding author");
      await others.locator("summary").scrollIntoViewIfNeeded();
      const total = await others.locator("li").count();
      await says(`1/${total} pass`);
      await shot(session.page, "sign");
      await says(`2/${total} rest`);
      await others.locator("summary").click();
      const before = await others.locator(".sign").getAttribute("data-shows");
      await session.page.waitForTimeout(1500);
      expect(await others.locator("li").first().isVisible() && await others.locator(".sign").getAttribute("data-shows") === before, "science: the sign does not stop while its list is open");
      await others.locator("summary").click();
      await says(`2/${total} pass`);
      await session.close();
    },

    async function newPapers() {
      const session = await visit("new papers");
      await session.open("science/");
      await session.open("");
      await session.forget([picks[0]]);
      await session.open("");
      expect(await session.count(DOTS) === 1, "news: no dot on the Science tab when a pick is new");
      await session.open("science/");
      expect(await session.count(FRESH) === 1, "science: a new pick is not marked");
      await session.open("science/");
      expect(await session.count(FRESH) === 0, "science: a pick that was seen is still marked");
      await session.forget([picks.at(2)]);
      await session.open("science/");
      expect(await session.count(".block > summary .fresh") === 1, "science: an older week with a new pick is not marked");
      await session.open("");
      expect(await session.count(FRESH) + await session.count(DOTS) === 0, "news: an older week changed what is new here");
      await session.close();
    },

    async function links() {
      const session = await visit("links");
      const lands = (id) => session.page.locator(`[id="${id}"]`).evaluate((block) => ({open: block.open, away: Math.round(block.getBoundingClientRect().top), end: scrollY + innerHeight >= document.documentElement.scrollHeight - 2}));
      for (const id of [newest, oldest]) {
        await session.open(`#${id}`);
        const {open, away, end} = await lands(id);
        expect(open, `news: a link to ${id} does not open it`);
        expect(id === newest || Math.abs(away) <= 20 || end, `news: a link to ${id} lands ${away}px away from it`);
      }
      // From one story to the one before it, inside "Show more".
      await session.open(`#${newest}`);
      await session.page.locator(`[id="${newest}"] .thread a`).click();
      await session.page.waitForFunction((id) => document.getElementById(id).open, oldest, {timeout: 5000}).catch(() => expect(false, 'news: "Before this" does not open the earlier story'));
      await session.close();
    },

    async function comingUp() {
      const session = await visit("coming up");
      const wanted = [[now, ahead[0]], [Date.parse(`${ahead[0].until}T20:00:00-05:00`), ahead[0]], [Date.parse(`${ahead[0].until}T20:00:00-05:00`) + DAY, ahead[1]], [now + 60 * DAY, null]];
      for (const [time, date] of wanted) {
        await session.at(time);
        await session.open("");
        const shown = await session.page.locator(`#${topic} .ahead:visible a`).allTextContents();
        expect(shown.join() === (date?.what ?? ""), `news: on ${iso(time)} "${shown.join()}" is coming up, not "${date?.what ?? ""}"`);
      }
      await session.close();
    },

    async function weatherAboveNews() {
      const session = await visit("weather above the news", PHONE);
      const {level, official_warnings: known} = content.note;
      const shows = async (time, events) => {
        session.calm(time, events.map((event) => alert(event, time)));
        await session.at(time);
        await session.open("");
        await session.page.waitForLoadState("networkidle");
        return await session.count(".heads-up") === 0 ? "nothing" : session.page.locator(".heads-up").getAttribute("data-level");
      };
      expect(await shows(now, known) === level, "news: the weather note is not shown on the day it was written");
      await shot(session.page, "weather-above-news");
      expect(await shows(now, [...known, "Made-up Warning"]) === "none", "news: the weather note is shown over a newer warning");
      expect(await shows(now + 40 * HOUR, []) === "nothing", "news: an old weather note is still shown");
      await shows(now, known);
      await session.open("weather/");
      expect(await shows(now, known) === "nothing", "news: the weather note is repeated after it was read");
      await session.close();
    },

    async function wakingUp() {
      const session = await visit("waking up");
      await session.open("");
      const wakes = async (time) => {
        await session.at(time);
        await session.page.evaluate(() => { window.old = true; document.dispatchEvent(new Event("visibilitychange")); });
        return session.page.waitForFunction(() => !window.old, null, {timeout: 1500}).then(() => true, () => false);
      };
      expect(!await wakes(now + HOUR), "news: a page that wakes up loads again although nothing was published");
      site.publish();
      expect(await wakes(now + 2 * HOUR), "news: a page that wakes up stays old after a new one was published");
      await session.close();
    },

    async function layouts() {
      const session = await visit("science layouts", {...PHONE, reducedMotion: "reduce"});
      await session.open("science/");
      const weeks = await session.page.locator(".week").count();
      const open = () => session.page.locator(".week .pick[open]").count();
      expect(await open() === 0, "science: five lines starts with a paper open");
      await session.page.getByRole("button", {name: "Lead story"}).click();
      expect(await open() === weeks, "science: the lead story does not open");
      await session.open("science/");
      expect(await open() === weeks && await session.page.locator('.views [aria-pressed="true"]').textContent() === "Lead story", "science: the chosen layout is not remembered");
      expect(await session.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "science: the lead story is wider than the screen");
      await shot(session.page, "science-lead");
      await session.page.getByRole("button", {name: "Five lines"}).click();
      expect(await open() === 0, "science: going back to five lines leaves a paper open");
      await session.close();
    },

    async function weatherStates() {
      const session = await visit("weather", PHONE);
      for (const [label, time, answers, wanted] of [
        ["snowy", "2027-01-12T11:20:00-05:00", SNOWY(), {title: "Today", warnings: 1, cells: 21}],
        ["evening", "2027-01-12T20:10:00-05:00", SNOWY("2027-01-12T20:10:00-05:00"), {title: "Tonight", warnings: 1, cells: 21}],
        ["quiet", "2027-01-12T11:20:00-05:00", null, {title: "Today", warnings: 0, cells: 14}],
      ]) {
        await session.at(time);
        if (answers) session.weather(answers); else session.calm(Date.parse(time));
        await session.open("weather/");
        await session.page.waitForSelector('[data-state="ready"]', {timeout: 10_000}).catch(() => expect(false, `weather, ${label}: the forecast never appears`));
        const found = {title: await session.page.locator("#title").textContent(), warnings: await session.count(".warning"), cells: await session.page.locator("#hours td").count()};
        expect(JSON.stringify(found) === JSON.stringify(wanted), `weather, ${label}: expected ${JSON.stringify(wanted)}, found ${JSON.stringify(found)}`);
        expect(await session.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `weather, ${label}: wider than the screen`);
        await shot(session.page, `weather-${label}`);
      }
      await session.close();
    },

    async function weatherElsewhere() {
      const session = await visit("weather elsewhere", PHONE);
      await session.open("weather/");
      await session.page.locator("#elsewhere .sign").waitFor({timeout: 10_000}).catch(() => expect(false, "weather: no sign with the other cities"));
      await session.page.locator("#elsewhere > summary").click();
      await session.page.waitForTimeout(500);
      expect(await session.page.locator("#elsewhere table").evaluate((table) => table.scrollWidth <= table.parentElement.clientWidth && table.getBoundingClientRect().right <= table.closest(".weather").getBoundingClientRect().right), "weather: the list of cities is cut off");
      expect(await session.count("#cities tr") === 5, "weather: not five cities in the list");
      await shot(session.page, "weather-elsewhere");
      session.calm(now, [], {abroad: null});
      await session.open("weather/");
      await session.page.waitForSelector('[data-state="ready"]', {timeout: 10_000});
      await session.page.waitForTimeout(7500); // for every try
      expect(await session.count("#elsewhere") === 0, "weather: the other cities leave a hole when their service is down");
      await session.close();
    },

    async function weatherNote() {
      const session = await visit("weather note", PHONE);
      const level = async (time, events) => {
        session.calm(time, events.map((event) => alert(event, time)));
        await session.at(time);
        await session.open("weather/");
        await session.page.waitForSelector('[data-state="ready"]', {timeout: 10_000});
        return session.page.locator("#note").getAttribute("data-level");
      };
      const {level: written, official_warnings: known} = content.note;
      expect(await level(now, known) === written, "weather: the note loses its level on the day it was written");
      expect(await level(now, [...known, "Made-up Warning"]) === "none", "weather: the note keeps its color when a newer warning is out");
      await shot(session.page, "note-overtaken");
      expect(await level(now + 40 * HOUR, []) === "none" && await session.page.locator("#text").count() === 0, "weather: yesterday's advice is still shown");
      await session.close();
    },

    async function halfAnOutage() {
      const session = await visit("half an outage", PHONE);
      const ends = (state) => session.page.waitForSelector(`[data-state="${state}"]`, {timeout: 20_000}).catch(() => expect(false, `weather: half an outage does not end up ${state}`));
      await session.at("2027-01-12T11:20:00-05:00"); // the day of the snow
      session.weather({...SNOWY(), forecast: null});
      await session.open("weather/");
      await ends("failed");
      expect(await session.count(".warning") === 1, "weather: a warning is hidden when only the forecast fails");
      session.weather({...SNOWY(), alerts: null, hourly: null});
      await session.page.locator("#retry").click();
      await ends("ready");
      expect(await session.count("#unread") === 1 && await session.count(".warning") === 1, "weather: does not say that the warnings could not be read");
      expect(await session.count("#temperature") === 1 && await session.count("#hours td") === 0, "weather: the day is not shown when only the hours fail");
      await shot(session.page, "weather-half");
      await session.close();
    },

    async function outage() {
      const session = await visit("outage");
      session.weather(null);
      await session.open("weather/");
      await session.page.waitForSelector('[data-state="failed"] .failed', {timeout: 20_000}).catch(() => expect(false, "weather: an outage is not explained"));
      await shot(session.page, "weather-outage");
      session.calm(now);
      await session.page.locator("#retry").click();
      await session.page.waitForSelector('[data-state="ready"]', {timeout: 10_000}).catch(() => expect(false, "weather: does not recover after an outage"));
      await session.close();
    },
  ];
};
