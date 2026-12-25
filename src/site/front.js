// The front page: how old each story is, the lamps on the boards, and the weather now.
import {light} from "./board.js";
import {PLANE, ago, daysSince, hasFlown, onReturn, releaseDay, showDots, store} from "./nav.js";
import {STALE, getForecasts, getWarnings} from "./service.js";
import {calm, lampsAllowed} from "./sign.js";
import {current, unknownTo, warnings} from "./weather.js";

// The news used to be here, so an old link to a story goes on to where it is now.
const {hash} = location;
if (hash.length > 1 && !document.getElementById(hash.slice(1))) location.replace(`news/${hash}`);

const $ = (id) => document.getElementById(id);
const $$ = (selector, within = document) => [...within.querySelectorAll(selector)];

// New is what came out today or yesterday. A day later it is just a day.
const freshness = (date) => (daysSince(date) <= 0 ? "New: Today" : daysSince(date) === 1 ? "New: Yesterday" : null);

for (const age of $$(".latest .age")) {
  const time = age.firstElementChild;
  const fresh = freshness(time.dateTime);
  if (fresh) age.classList.add("just");
  time.textContent = fresh ?? ago(time.dateTime) ?? time.textContent;
}

// The name on a frame is lit while the journal has something new.
for (const board of $$(".board")) {
  const age = board.querySelector(".age > span");
  const {dateTime: date} = age.firstElementChild;
  const fresh = freshness(date);
  if (fresh) board.classList.add("just");
  if (!lampsAllowed()) {
    board.classList.add("plain");
    if (fresh) age.textContent = fresh;
    continue;
  }
  light(board, $$("li", board).map((paper) => ({line: paper.textContent, short: paper.dataset.short})), {
    fresh, date: new Date(date).toLocaleDateString("en-US", {month: "short", day: "numeric", timeZone: "UTC"}),
  });
  if (fresh) age.prepend(`${fresh}, `);
}

// The note was written this morning. A warning that came out after it takes its place, and
// an old one gives way to the forecast itself: advice about yesterday is worse than none.
const sky = $("sky");
const {level, knew} = sky.dataset;
const advice = $("advice").textContent;
const until = ({event, when}) => `${event} ${when.replace("today ", "").replace(/^Until/, "until")}`;
const say = (now, sentence, line) => {
  sky.dataset.level = now;
  $("advice").textContent = sentence;
  $("official").textContent = line;
};
const isOld = () => Date.now() > Date.parse(sky.dataset.until);
if (isOld()) say("none", "Philadelphia", "");

async function readSky() {
  const forecast = getForecasts();
  const [official, days] = await Promise.all([
    getWarnings().then((alerts) => warnings(alerts, Date.now())),
    forecast("forecast").then((answer) => (Date.now() - Date.parse(answer.properties.updateTime) > STALE ? null : current(answer, Date.now()))),
  ].map((answer) => answer.catch((error) => {
    console.warn("No answer from the National Weather Service:", error);
    return null;
  })));
  const small = document.createElement("span");
  small.textContent = days?.next ? `${days.next.temperature} ${days.next.title.toLowerCase()}` : "no forecast";
  $("degrees").replaceChildren(days?.main.temperature ?? "–", small);

  const summary = days?.main.summary ?? "";
  const [first, ...more] = official ?? [];
  const line = first ? until(first) + (more.length > 0 ? ` and ${more.length} more` : "") : null;
  const [newer] = unknownTo(knew, official ?? []);
  if (newer) say("alert", newer.event, `${newer.when}${official.length > 1 ? `, and ${official.length - 1} more` : ""}`);
  else if (isOld()) say("none", summary || "Philadelphia", line ?? "");
  else say(level, advice, official === null ? "The official warnings could not be read" : line ?? summary);
}
readSky();
onReturn(30, readSky);

// A big model came out yesterday, and this reader has not heard: a plane says so, once. The
// tabs make room for its dot at once, so they do not move when it lands.
if (releaseDay !== null && !hasFlown()) {
  const dot = document.querySelector(".masthead a[data-release] .dot");
  dot.className = "dot release waiting";
  dot.hidden = false;
  const takeOff = () => {
    store.set(PLANE, {day: releaseDay});
    if (calm()) showDots();
    else import("./plane.js").then(({fly}) => fly(dot, showDots)).catch(showDots);
  };
  const soon = () => setTimeout(takeOff, 900); // the weather first
  if (document.hidden) document.addEventListener("visibilitychange", soon, {once: true}); else soon();
}
