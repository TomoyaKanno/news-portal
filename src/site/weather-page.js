// Fetches the forecast when the page opens and writes it in. All text from the
// service is set as text, never as markup.
import {store} from "./nav.js";
import {API, PLACE, TIME_ZONE, current, hours, unknownTo, warnings} from "./weather.js";

const STALE = 18 * 3_600_000;

const $ = (id) => document.getElementById(id);
const make = (tag, className, ...children) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...children);
  return element;
};

// The service often fails once and then answers. It asks for about five seconds
// before trying again when it is busy.
async function get(url, waits = [1500, 5000]) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} from ${url}`);
    return await response.json();
  } catch (error) {
    if (waits.length === 0) throw error;
    await new Promise((resolve) => setTimeout(resolve, waits[0]));
    return get(url, waits.slice(1));
  }
}

function showWarnings(list) {
  $("warnings").replaceChildren(...list.map(({event, when, text}) => make("details", "warning",
    make("summary", "", make("strong", "", event), make("span", "", when)),
    make("p", "official", text))));
}

function showToday({title, main, next}, steps, now) {
  $("title").textContent = title;
  $("date").textContent = new Intl.DateTimeFormat("en-US", {timeZone: TIME_ZONE, weekday: "long", month: "long", day: "numeric"}).format(now);
  const beside = next ? make("span", "beside", `${next.title.toLowerCase()} `, make("b", "", next.temperature), ` ${next.label}`) : "";
  $("temperature").replaceChildren(main.temperature, make("span", "", ` ${main.label.toLowerCase()}`), beside);
  $("summary").textContent = main.summary;
  $("detail").textContent = main.detail;
  $("next").replaceChildren(...(next ? [make("strong", "", next.title), ` ${next.summary}.`] : []));
  showHours(steps);
}

// The numbers rise and fall with the temperature, and the bars with the chance
// of rain or snow. A dry day has no bars, only a line that says so.
function showHours(steps) {
  const row = (name, label, cells) => make("tr", name, make("th", "", make("span", "sr", label)), ...cells);
  const values = steps.map(({value}) => value);
  const top = Math.max(...values);
  const range = Math.max(top - Math.min(...values), 5); // a flat day looks flat
  const degrees = steps.map(({temperature, value}) => {
    const number = make("span", "", temperature);
    number.style.setProperty("--drop", ((top - value) / range).toFixed(2));
    return make("td", "degrees", number);
  });
  const wet = Math.max(...steps.map(({chance}) => chance)) >= 15;
  const chances = steps.map(({chance}) => {
    const bar = make("i", "");
    bar.style.setProperty("--chance", `${chance}%`);
    return make("td", chance >= 30 ? "chance likely" : "chance", make("span", "bar", bar), `${chance}%`);
  });
  $("hours").replaceChildren(
    row("temperatures", "Temperature", degrees),
    ...(wet ? [row("chances", "Chance of rain or snow", chances)] : []),
    row("times", "Time", steps.map((step) => make("td", "time", step.time))),
  );
  $("key").textContent = wet ? "Bars show the chance of rain or snow." : "Rain or snow is unlikely in these hours.";
}

async function load() {
  $("weather").dataset.state = "loading";
  try {
    const now = Date.now();
    const place = get(`${API}/points/${PLACE}`);
    const [forecast, hourly, alerts] = await Promise.all([
      place.then(({properties}) => get(`${properties.forecast}?units=si`)),
      place.then(({properties}) => get(`${properties.forecastHourly}?units=si`)),
      get(`${API}/alerts/active?point=${PLACE}`),
    ]);
    const official = warnings(alerts, now);
    showWarnings(official);
    checkNote(official);
    showToday(current(forecast, now), hours(hourly, now), now);
    const updated = new Date(forecast.properties.updateTime);
    const stale = now - updated > STALE;
    $("updated").classList.toggle("late", stale);
    $("updated").textContent = `${stale ? "This forecast is old and may be wrong. " : ""}Issued ${updated.toLocaleString("en-US", {timeZone: TIME_ZONE, weekday: "long", hour: "numeric", minute: "2-digit"})} by the National Weather Service.`;
    $("weather").dataset.state = "ready";
  } catch (error) {
    console.warn("Forecast unavailable:", error);
    $("weather").dataset.state = "failed";
  }
}

const setNote = (level, heading) => {
  $("note").dataset.level = level;
  $("level").textContent = heading;
};

// Yesterday's advice about today is worse than none.
function dateNote() {
  if ($("note").dataset.level === "none") return;
  const written = new Date($("note").dataset.written);
  if (Date.now() > Date.parse($("note").dataset.until)) {
    setNote("none", "No note yet today");
    $("text").remove();
    $("byline").remove();
    return;
  }
  store.set("stet-note-read", $("note").dataset.written); // so the news page need not repeat it
  const day = (time) => new Intl.DateTimeFormat("en-US", {timeZone: TIME_ZONE, dateStyle: "short"}).format(time);
  const clock = written.toLocaleTimeString("en-US", {timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit"});
  $("byline").textContent = `Claude, ${day(written) === day(Date.now()) ? "today" : "yesterday"} at ${clock}`;
}

// A note written this morning cannot know about a warning from this afternoon,
// and must not go on calling the day clear.
function checkNote(list) {
  if ($("note").dataset.level !== "none" && unknownTo($("note").dataset.knew, list).length > 0) setNote("none", "Written before the warning above");
}

$("retry").addEventListener("click", load);
dateNote();
load();
// A tab left open overnight should not show yesterday.
let opened = Date.now();
document.addEventListener("visibilitychange", () => {
  if (document.hidden || Date.now() - opened < 1_800_000) return;
  opened = Date.now();
  dateNote();
  load();
});
