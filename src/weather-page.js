// Fetches the forecast when the page opens and writes it in. All text from the
// service is set as text, never as markup.
import {TIME_ZONE, current, hours, noteworthy, warnings} from "./weather.js";

const API = "https://api.weather.gov";
const PLACE = "39.9526,-75.1652"; // Philadelphia City Hall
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
  $("warnings").replaceChildren(...list.map(({event, headline, text}) => make("details", "warning",
    make("summary", "", make("strong", "", event), headline ? make("span", "", headline) : ""),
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

function showOutlook({items, until}) {
  $("outlook").replaceChildren(...(items.length === 0
    ? [make("p", "", `Nothing unusual in the forecast through ${until}.`)]
    : [make("ul", "", ...items.map(({when, kind, text}) => make("li", "", make("span", "when", when), make("strong", "", kind), make("span", "", text))))]));
}

async function load() {
  $("weather").dataset.state = "loading";
  try {
    const now = Date.now();
    const {properties: place} = await get(`${API}/points/${PLACE}`);
    const [forecast, hourly, grid, alerts] = await Promise.all([
      get(`${place.forecast}?units=si`), get(`${place.forecastHourly}?units=si`), get(place.forecastGridData), get(`${API}/alerts/active?point=${PLACE}`),
    ]);
    showWarnings(warnings(alerts, now));
    showToday(current(forecast, now), hours(hourly, now), now);
    showOutlook(noteworthy(forecast, grid, now));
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

$("retry").addEventListener("click", load);
load();
// A tab left open overnight should not show yesterday.
let opened = Date.now();
document.addEventListener("visibilitychange", () => {
  if (document.hidden || Date.now() - opened < 1_800_000) return;
  opened = Date.now();
  load();
});
