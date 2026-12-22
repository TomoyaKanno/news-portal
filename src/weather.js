// Works out what to say about the weather from the National Weather Service's
// data. No page or network code in here, so every rule can be tested.
export const TIME_ZONE = "America/New_York";

// What counts as noteworthy for Philadelphia. Metric, as the service sends it.
export const NOTABLE = {
  snowCm: 1, // a coating is enough to matter here
  iceMm: 0.2,
  rainMm: 20, // in one day
  gustKmh: 65,
  feelsHotC: 35,
  feelsColdC: -12,
  swingC: 8, // one day's high against the day before
};

const dayKey = new Intl.DateTimeFormat("en-CA", {timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit"});
const weekday = new Intl.DateTimeFormat("en-US", {timeZone: "UTC", weekday: "long"});
const hour = new Intl.DateTimeFormat("en-US", {timeZone: TIME_ZONE, hour: "numeric"});
export const dateOf = (time) => dayKey.format(new Date(time));
const addDays = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export function dayName(date, today) {
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  return weekday.format(new Date(`${date}T00:00:00Z`));
}

// The service is moving plain numbers to {value, unitCode}; it sends either.
const number = (field) => (typeof field === "object" && field !== null ? field.value : field) ?? null;
const degrees = (value) => `${Math.round(value)}°`.replace("-", "−");

// "2026-12-22T18:00:00+00:00/PT6H" is a start and a length.
const startOf = ({validTime}) => new Date(validTime.split("/")[0]);

function byDay(series, combine) {
  const days = new Map();
  for (const item of series?.values ?? []) {
    if (item.value === null) continue;
    const date = dateOf(startOf(item));
    days.set(date, days.has(date) ? combine(days.get(date), item.value) : item.value);
  }
  return days;
}
const sum = (a, b) => a + b;

// "Partly Sunny Then Chance Rain" reads better as a sentence.
const sentenceStart = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const sentence = (text) => sentenceStart(text.toLowerCase());

// The part of the forecast the reader is in now: today while there is daylight
// left in it, otherwise tonight and then tomorrow.
export function current(forecast, now) {
  const today = dateOf(now);
  const periods = forecast.properties.periods.filter((period) => Date.parse(period.endTime) > now);
  const day = periods.find((period) => period.isDaytime && dateOf(period.startTime) === today);
  const describe = (period) => ({
    temperature: degrees(number(period.temperature)),
    summary: sentence(period.shortForecast),
    detail: period.detailedForecast,
  });
  if (day) {
    const night = periods.find((period) => !period.isDaytime && Date.parse(period.startTime) >= Date.parse(day.endTime));
    return {title: "Today", main: {...describe(day), label: "High"}, next: night && {...describe(night), title: "Tonight", label: "low"}};
  }
  const night = periods.find((period) => !period.isDaytime);
  const tomorrow = periods.find((period) => period.isDaytime);
  return {title: "Tonight", main: {...describe(night), label: "Low"}, next: tomorrow && {...describe(tomorrow), title: "Tomorrow", label: "high"}};
}

// Every third hour from now, seven in all: enough to see the day turn.
export function hours(hourly, now) {
  return hourly.properties.periods
    .filter((period) => Date.parse(period.endTime) > now)
    .filter((_, i) => i % 3 === 0)
    .slice(0, 7)
    .map((period, i) => ({
      time: i === 0 ? "Now" : hour.format(new Date(period.startTime)),
      temperature: degrees(number(period.temperature)),
      chance: number(period.probabilityOfPrecipitation) ?? 0,
    }));
}

const about = (value) => (value < 10 ? Math.round(value * 2) / 2 : Math.round(value));

// Each rule names a kind of weather, when it is worth a mention, which day of a
// run is the worst, and what to say.
function rules({snow, ice, rain, gust, hot, cold, highs}) {
  const drop = new Map();
  const rise = new Map();
  for (const [date, high] of highs) {
    const before = highs.get(addDays(date, -1));
    if (before === undefined) continue;
    if (before - high >= NOTABLE.swingC) drop.set(date, {high, before});
    if (high - before >= NOTABLE.swingC) rise.set(date, {high, before});
  }
  const above = (days, limit) => new Map([...days].filter(([, value]) => value >= limit));
  const more = (a, b) => b - a;
  return [
    {kind: "Snow", days: above(snow, NOTABLE.snowCm), worst: more, say: (cm, many) => `About ${about(cm)} cm${many ? " on the snowiest day" : ""}.`},
    {kind: "Freezing rain", days: above(ice, NOTABLE.iceMm), worst: more, say: () => "Ice could form on roads and sidewalks."},
    {kind: "Heavy rain", days: above(rain, NOTABLE.rainMm), worst: more, say: (mm, many) => `About ${Math.round(mm)} mm${many ? " on the wettest day" : ""}.`},
    {kind: "Strong wind", days: above(gust, NOTABLE.gustKmh), worst: more, say: (kmh) => `Gusts up to about ${Math.round(kmh / 5) * 5} km/h.`},
    {kind: "Dangerous heat", days: above(hot, NOTABLE.feelsHotC), worst: more, say: (c) => `It could feel like ${degrees(c)}.`},
    {kind: "Bitter cold", days: new Map([...cold].filter(([, value]) => value <= NOTABLE.feelsColdC)), worst: (a, b) => a - b, say: (c) => `It could feel like ${degrees(c)}.`},
    {kind: "Much colder", days: drop, worst: (a, b) => (b.before - b.high) - (a.before - a.high), say: ({high, before}) => `A high of ${degrees(high)}, down from ${degrees(before)} the day before.`},
    {kind: "Much warmer", days: rise, worst: (a, b) => (b.high - b.before) - (a.high - a.before), say: ({high, before}) => `A high of ${degrees(high)}, up from ${degrees(before)} the day before.`},
  ];
}

// Wintry weather further out than the service gives amounts for.
function laterSnow(forecast, snow, today) {
  const last = [...snow.keys()].sort().at(-1) ?? today;
  const days = new Map();
  for (const period of forecast.properties.periods) {
    const date = dateOf(period.startTime);
    const chance = number(period.probabilityOfPrecipitation) ?? 0;
    if (date <= last || chance < 30 || !/snow|sleet|freezing|wintry/i.test(period.shortForecast)) continue;
    days.set(date, Math.max(days.get(date) ?? 0, chance));
  }
  return {kind: "Snow possible", days, worst: (a, b) => b - a, say: (chance) => `A ${chance}% chance. Too early to say how much.`};
}

export function noteworthy(forecast, grid, now) {
  const today = dateOf(now);
  const {properties} = grid;
  const highs = byDay(properties.maxTemperature, Math.max);
  const snow = byDay(properties.snowfallAmount, sum);
  for (const [date, mm] of snow) snow.set(date, mm / 10);
  const found = [
    ...rules({
      snow, highs,
      ice: byDay(properties.iceAccumulation, sum),
      rain: byDay(properties.quantitativePrecipitation, sum),
      gust: byDay(properties.windGust, Math.max),
      hot: byDay(properties.apparentTemperature, Math.max),
      cold: byDay(properties.apparentTemperature, Math.min),
    }),
    laterSnow(forecast, snow, today),
  ].flatMap(({kind, days, worst, say}) => {
    // Neighbouring days of the same thing are one item.
    const runs = [];
    for (const date of [...days.keys()].filter((key) => key >= today).sort()) {
      if (runs.at(-1)?.at(-1) === addDays(date, -1)) runs.at(-1).push(date);
      else runs.push([date]);
    }
    return runs.map((run) => {
      const peak = [...run].sort((a, b) => worst(days.get(a), days.get(b)))[0];
      const when = run.length === 1 ? dayName(run[0], today) : `${dayName(run[0], today)} to ${dayName(run.at(-1), today)}`;
      return {date: run[0], when, kind, text: say(days.get(peak), run.length > 1)};
    });
  }).sort((a, b) => a.date.localeCompare(b.date));

  const until = [...forecast.properties.periods].map((period) => dateOf(period.startTime)).sort().at(-1);
  return {items: found, until: dayName(until, today)};
}

export function warnings(alerts, now) {
  const rank = {Extreme: 0, Severe: 1, Moderate: 2, Minor: 3};
  return alerts.features.map((feature) => feature.properties)
    .filter((alert) => alert.status === "Actual" && Date.parse(alert.ends ?? alert.expires) > now)
    .sort((a, b) => (rank[a.severity] ?? 4) - (rank[b.severity] ?? 4))
    .map(({event, headline, description, instruction}) => ({
      event,
      // The headline repeats the name of the warning, which is already in bold.
      headline: sentenceStart((headline ?? "").replace(event, "").trim()),
      text: [description, instruction].filter(Boolean).join("\n\n"),
    }));
}
