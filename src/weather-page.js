// Fetches the forecast when the page opens and writes it in. All text from the
// service is set as text, never as markup.
import {TIME_ZONE, current, hours, warnings} from "./weather.js";

const API = "https://api.weather.gov";
const PLACE = "39.9526,-75.1652"; // Philadelphia City Hall
const STALE = 18 * 3_600_000;
const NOTE_LASTS = 30 * 3_600_000; // a day, and a morning run that is a few hours late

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
  $("temperature").replaceChildren(main.temperature, make("span", "", ` ${main.label.toLowerCase()}`));
  $("summary").textContent = main.summary;
  $("detail").textContent = main.detail;
  $("next").replaceChildren(...(next ? [make("strong", "", next.title), ` ${next.summary}, with a ${next.label} of ${next.temperature}.`] : []));
  const row = (label, cells) => make("tr", "", make("th", "", label), ...cells);
  $("hours").replaceChildren(
    row(make("span", "sr", "Time"), steps.map((step) => make("td", "time", step.time))),
    row(make("span", "sr", "Temperature"), steps.map((step) => make("td", "degrees", step.temperature))),
    row(make("span", "sr", "Chance of rain or snow"), steps.map((step) => make("td", step.chance >= 30 ? "chance likely" : "chance", `${step.chance}%`))),
  );
}

async function load() {
  $("weather").dataset.state = "loading";
  try {
    const now = Date.now();
    const {properties: place} = await get(`${API}/points/${PLACE}`);
    const [forecast, hourly, alerts] = await Promise.all([
      get(`${place.forecast}?units=si`), get(`${place.forecastHourly}?units=si`), get(`${API}/alerts/active?point=${PLACE}`),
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
  if (Date.now() - written > NOTE_LASTS) {
    setNote("none", "No note yet today");
    $("text").remove();
    $("byline").remove();
    return;
  }
  const day = (time) => new Intl.DateTimeFormat("en-US", {timeZone: TIME_ZONE, dateStyle: "short"}).format(time);
  const clock = written.toLocaleTimeString("en-US", {timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit"});
  $("byline").textContent = `Claude, ${day(written) === day(Date.now()) ? "today" : "yesterday"} at ${clock}`;
}

// A note written this morning cannot know about a warning from this afternoon,
// and must not go on calling the day clear.
function checkNote(list) {
  const knew = $("note").dataset.knew.split("|");
  if ($("note").dataset.level !== "none" && list.some(({event}) => !knew.includes(event))) setNote("none", "Written before the warning above");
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
