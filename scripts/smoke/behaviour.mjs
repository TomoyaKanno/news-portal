// What the pages do over days: marks that come and go, dates that pass, advice that
// ages. Each check is a reader of its own. These run on the busy site, which always
// has every feature, whatever today's news is.
import {SNOWY} from "../../test/weather-fixture.mjs";
import {alert, iso, PHONE, reader} from "./browser.mjs";
import {LIT, litBoards} from "./pages.mjs";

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
      expect(await session.count(".checked.late") === 1, "today: no warning four days after the last check");
      await session.close();
    },

    async function newMarks() {
      const session = await visit("new marks");
      await session.open("news/");
      expect(await session.count(FRESH) === 0, "news: everything is marked as new on a first visit");
      expect(await session.count(DOTS) === 0, "news: a dot for a page that was never opened");

      await session.forget([newest]);
      await session.open("science/");
      expect(await session.count(DOTS) === 1, "science: no dot on the News tab when a story is new");
      await session.open("weather/");
      expect(await session.count(DOTS) === 1, "weather: no dot on the News tab when a story is new");
      await session.open("news/");
      expect(await session.count(FRESH) === 1, "news: a new story is not marked");
      await session.open("science/");
      expect(await session.count(DOTS) === 0, "science: the News tab keeps its dot after the headline was seen");
      await session.open("news/");
      expect(await session.count(FRESH) === 1, "news: a new story loses its mark on the day it was seen");
      await session.page.locator(`[id="${newest}"] > summary`).click();
      await session.page.waitForFunction((id) => JSON.parse(localStorage.getItem("stet-seen-blocks")).includes(id), newest, {timeout: 5000}).catch(() => expect(false, "news: opening a story is not remembered"));
      await session.open("news/");
      expect(await session.count(FRESH) === 0, "news: a story that was read is still marked");

      await session.forget([oldest]);
      await session.open("news/");
      expect(await session.count(".more > summary .fresh") === 1, 'news: "Show more" does not say that something behind it is new');
      await session.open("science/");
      expect(await session.count(DOTS) === 0, 'science: the News tab keeps its dot for a story behind "Show more"');
      await session.at(now + DAY);
      await session.open("news/");
      expect(await session.count(FRESH) === 0, "news: a headline seen yesterday is still marked");
      await session.close();
    },

    async function modelTable() {
      const session = await visit("model table");
      await session.open("news/");
      const {blocks: rows} = content.topics.find(({id}) => id === "models");
      expect(await session.count("#models .logo") === 1 && (await session.page.locator("#models .newest strong").allTextContents()).join() === "7.7 Colossus-XXL,Claude Fable 5.2,GPT-6.3 Astra", "news: a logo does not take the place of the first word, or does so where there is none");
      const days = () => session.page.locator("#models [data-since]").allTextContents();
      const before = await days();
      expect(before[0] === "0", `news: a model released today is ${before[0]} days old`);
      const rumor = await session.page.locator(`[id="${rows[0].id}"]`).evaluate((row) => row.dataset.marks.split(" ").at(-1));
      await session.forget([rumor]);
      await session.open("news/");
      expect(await session.count(`[id="${rows[0].id}"] ${FRESH}`) === 1 && await session.count(FRESH) === 1, "news: a new rumor does not mark its lab, or marks more than that");
      await session.page.locator(`[id="${rows[0].id}"] > summary`).click();
      await session.page.waitForFunction((id) => JSON.parse(localStorage.getItem("stet-seen-blocks")).includes(id), rumor, {timeout: 5000}).catch(() => expect(false, "news: reading a rumor is not remembered"));
      await session.at(now + DAY);
      await session.open("news/");
      expect((await days()).every((count, i) => Number(count) === Number(before[i]) + 1), "news: the days since a release do not go up by one overnight");
      expect(await session.count(FRESH) === 0, "news: a rumor that was read is still marked");
      await session.close();
    },

    // The checks of the pages ask for less motion and see every card. This one does not.
    async function modelCards() {
      const session = await visit("model cards", PHONE);
      await session.open("news/");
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

    async function newPapers() {
      const session = await visit("new papers");
      await session.open("science/");
      await session.open("news/");
      await session.forget([picks[0]]);
      await session.open("news/");
      expect(await session.count(DOTS) === 1, "news: no dot on the Science tab when a pick is new");
      await session.open("science/");
      expect(await session.count(FRESH) === 1, "science: a new pick is not marked");
      await session.open("science/");
      expect(await session.count(FRESH) === 0, "science: a pick that was seen is still marked");
      await session.forget([picks.at(2)]);
      await session.open("science/");
      expect(await session.count(".block > summary .fresh") === 1, "science: an older week with a new pick is not marked");
      await session.open("news/");
      expect(await session.count(FRESH) + await session.count(DOTS) === 0, "news: an older week changed what is new here");
      await session.close();
    },

    async function links() {
      const session = await visit("links");
      const lands = (id) => session.page.locator(`[id="${id}"]`).evaluate((block) => ({open: block.open, away: Math.round(block.getBoundingClientRect().top), end: scrollY + innerHeight >= document.documentElement.scrollHeight - 2}));
      for (const id of [newest, oldest]) {
        await session.open(`news/#${id}`);
        const {open, away, end} = await lands(id);
        expect(open, `news: a link to ${id} does not open it`);
        expect(id === newest || Math.abs(away) <= 20 || end, `news: a link to ${id} lands ${away}px away from it`);
      }
      // From one story to the one before it, inside "Show more".
      await session.open(`news/#${newest}`);
      await session.page.locator(`[id="${newest}"] .thread a`).click();
      await session.page.waitForFunction((id) => document.getElementById(id).open, oldest, {timeout: 5000}).catch(() => expect(false, 'news: "Before this" does not open the earlier story'));
      await session.close();
    },

    async function comingUp() {
      const session = await visit("coming up");
      const wanted = [[now, ahead[0]], [Date.parse(`${ahead[0].until}T20:00:00-05:00`), ahead[0]], [Date.parse(`${ahead[0].until}T20:00:00-05:00`) + DAY, ahead[1]], [now + 60 * DAY, null]];
      for (const [time, date] of wanted) {
        await session.at(time);
        await session.open("news/");
        const shown = await session.page.locator(`#${topic} .ahead:visible a`).allTextContents();
        expect(shown.join() === (date?.what ?? ""), `news: on ${iso(time)} "${shown.join()}" is coming up, not "${date?.what ?? ""}"`);
      }
      await session.close();
    },

    async function weatherToday() {
      const session = await visit("weather today", PHONE);
      const {level, official_warnings: known, text} = content.note;
      const shows = async (time, events, more) => {
        session.calm(time, events.map((event) => alert(event, time)), more);
        await session.at(time);
        await session.open("");
        await session.page.waitForSelector("#degrees span", {timeout: 20_000});
        const [now, advice, official, degrees] = await Promise.all([session.page.locator("#sky").getAttribute("data-level"), ...["#advice", "#official", "#degrees"].map((id) => session.page.locator(id).textContent())]);
        return {now, advice, official, degrees};
      };
      const first = await shows(now, known);
      expect(first.now === level && text.startsWith(first.advice) && first.official.startsWith(`${known[0]} until`) && /^−?\d+°/.test(first.degrees), `today: the weather does not show the note, its warning and the temperature (${Object.values(first).join(" | ")})`);
      await shot(session.page, "today-weather");
      const newer = await shows(now, [...known, "Made-up Warning"]);
      expect(newer.now === "alert" && newer.advice === "Made-up Warning", "today: the weather note is shown over a newer warning");
      const old = await shows(now + 40 * HOUR, []);
      expect(old.now === "none" && !text.startsWith(old.advice) && old.advice !== "", "today: an old weather note is still shown");
      const unread = await shows(now, known, {alerts: null});
      expect(unread.official.includes("could not be read"), "today: does not say that the warnings could not be read");
      session.weather(null);
      await session.page.setViewportSize({width: 1000, height: 800}); // so wide that the advice takes one line, and the temperature is the taller part
      await session.open("");
      const top = () => session.page.locator(".latest").evaluate((news) => Math.round(news.getBoundingClientRect().top));
      const [before, waiting] = [await top(), await session.page.locator("#degrees span").count() === 0];
      await session.page.waitForSelector("#degrees span", {timeout: 20_000});
      expect(waiting && await top() === before, `today: the news moves from ${before} to ${await top()} when the temperature arrives`);
      expect((await session.page.locator("#degrees").textContent()).startsWith("–") && text.startsWith(await session.page.locator("#advice").textContent()), "today: an outage takes the note away, or is not explained");
      await session.close();
    },

    async function agesToday() {
      const session = await visit("ages today");
      for (const [days, label] of [[0, "New: Today"], [1, "New: Yesterday"], [2, "2 days ago"], [13, "13 days ago"], [14, "March 10"]] /* with the year, until it is this one */) {
        await session.at(now + days * DAY);
        await session.open("");
        const age = session.page.locator(`.latest li:has([href="news/#${newest}"]) .age`);
        expect((await age.textContent()).startsWith(label) && await age.evaluate((element) => element.classList.contains("just")) === days < 2, `today: a story from ${days} days ago is "${await age.textContent()}", not "${label}"`);
      }
      await session.close();
    },

    // The day after a big model came out, a plane brings a purple dot to the News tab, once.
    async function releaseDay() {
      const session = await visit("release day", PHONE);
      const [plane, purple] = [".flight", "header .dot.release:not(.waiting)"];
      const {page} = session;
      const flies = () => page.waitForSelector(plane, {state: "attached", timeout: 2500}).then(() => true, () => false);
      const look = () => page.evaluate(() => {
        const tabs = [...document.querySelectorAll("header nav a")];
        const reach = (tab) => { const box = tab.getBoundingClientRect(); return document.elementFromPoint(box.left + 5, box.top + box.height / 2) === tab; };
        return {places: [...tabs, ...document.querySelectorAll(".sky, .latest, .board")].map((element) => { const {left, top} = element.getBoundingClientRect(); return `${Math.round(left)},${Math.round(top)}`; }).join(" "), reach: tabs.every(reach), wide: document.documentElement.scrollWidth > innerWidth};
      });
      for (const [day, label] of [[-1, "on the day itself"], [1, "two days later"]]) {
        await session.at(now + day * DAY);
        await session.open("");
        expect(!await flies() && await session.count(purple) === 0, `today: the plane of the release day flies ${label}`);
      }
      await session.at(now);
      await session.open("");
      await page.waitForSelector("#degrees span");
      const before = await look();
      expect(await flies(), "today: no plane the day after a big model came out");
      await page.waitForTimeout(2500);
      await shot(page, "release-day");
      const during = await look();
      expect(during.reach && !during.wide, "today: the plane is in the way of the tabs, or makes the page wider");
      await page.waitForSelector(plane, {state: "detached", timeout: 15_000}).catch(() => expect(false, "today: the plane does not leave"));
      expect(await session.count(purple) === 1, "today: the plane leaves no dot beside News");
      expect(before.places === during.places && before.places === (await look()).places, "today: the page moves for the plane");
      await session.open("science/");
      expect(await session.count(purple) === 1, "science: the News tab does not have the dot of the release day");
      await session.open("");
      expect(!await flies() && await session.count(purple) === 1, "today: the plane flies twice, or its dot is gone before the news was opened");
      await session.open("news/");
      expect(await session.count(".guest a") === 1, "news: does not name the big model from a lab without a row");
      await session.open("");
      expect(!await flies() && await session.count(purple) === 0, "today: the dot of the release day stays after the news was opened");
      await session.close();
      const calm = await visit("release day, less motion", {...PHONE, reducedMotion: "reduce"});
      await calm.open("");
      await calm.page.waitForSelector(purple, {timeout: 5000}).catch(() => expect(false, "today: no dot on a release day for a reader who wants less motion"));
      expect(await calm.page.locator(plane).count() === 0, "today: the plane flies for a reader who wants less motion");
      await calm.close();
    },

    // The news used to be on the front page, and old links still point there.
    async function oldLinks() {
      const session = await visit("old links");
      await session.open(`#${newest}`);
      await session.page.waitForURL(`**/news/#${newest}`, {timeout: 5000}).catch(() => expect(false, "today: an old link to a story does not go on to the news"));
      await session.page.waitForFunction((id) => document.getElementById(id)?.open, newest, {timeout: 5000}).catch(() => expect(false, "today: an old link to a story does not open it"));
      await session.close();
    },

    // The boards were dark for some readers once: when the browser told in one go that they
    // were out of sight and in sight, and when the page changed its width and nothing moves.
    async function boards() {
      for (const reducedMotion of ["no-preference", "reduce"]) {
        const session = await visit(`boards, ${reducedMotion}`, {...PHONE, reducedMotion});
        await session.page.addInitScript(() => {
          const Real = window.IntersectionObserver;
          window.IntersectionObserver = class extends Real {
            constructor(report, options) {
              let first = true;
              super((reports) => { report(first ? [{isIntersecting: false}, ...reports] : reports); first = false; }, options);
            }
          };
        });
        await session.open("");
        const [total] = [await session.page.locator(".board").count()];
        const allLit = async (when) => {
          for (let i = 0; i < total; i++) {
            await session.page.locator(".board").nth(i).scrollIntoViewIfNeeded();
            await session.page.waitForTimeout(1600);
          }
          const lit = await session.page.evaluate(litBoards);
          expect(lit.length === total && lit.every((points) => points > LIT), `today: a board is dark ${when} (${lit.join(", ")} points are lit, ${reducedMotion})`);
        };
        await allLit("when it is opened");
        await session.page.setViewportSize({width: 360, height: 700});
        await allLit("after the page got narrower");
        await session.page.setViewportSize({width: 812, height: 375});
        await allLit("after the phone was turned");
        await session.close();
      }
    },

    async function boardsInLargeText() {
      const session = await visit("boards in large text", PHONE);
      await session.page.addInitScript(() => {
        const real = window.getComputedStyle;
        window.getComputedStyle = (element, ...more) => (element === document.documentElement ? {fontSize: "32px"} : real(element, ...more));
      });
      await session.open("");
      expect(await session.count(".board .sign") === 0 && await session.count(".board li") === await session.page.locator(".board li").count(), "today: the headlines on the boards are not there as text for a reader with large letters");
      expect(await session.page.locator(".board li").evaluateAll((all) => all.every((line) => line.scrollWidth <= line.clientWidth + 1)), "today: a headline is cut off on a board without lamps");
      await shot(session.page, "today-large-text");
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
      expect(!await wakes(now + HOUR), "today: a page that wakes up loads again although nothing was published");
      site.publish();
      expect(await wakes(now + 2 * HOUR), "today: a page that wakes up stays old after a new one was published");
      await session.at(now + 15 * HOUR); // 11 at night
      await session.open("");
      expect(!await wakes(now + 15 * HOUR + 60_000), "today: a page that wakes up a minute later loads again");
      expect(await wakes(now + 16 * HOUR + 60_000), 'today: a page that wakes up after midnight still says "Today" about yesterday');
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
      const line = session.page.locator("#elsewhere > summary");
      const picture = () => session.page.locator("#elsewhere canvas").evaluate((canvas) => canvas.toDataURL());
      const changes = async () => { // a city stands for three and a half seconds
        const before = await picture();
        await session.page.waitForTimeout(4800);
        return await picture() !== before;
      };
      await line.scrollIntoViewIfNeeded();
      expect(await changes(), "weather: the sign stays on one city");
      await line.click();
      expect(!await changes(), "weather: the sign does not stop while its list is open");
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
