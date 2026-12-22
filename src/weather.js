// Works out what to say about the weather from the National Weather Service's
// data. No page or network code in here, so every rule can be tested.
export const TIME_ZONE = "America/New_York";

// What counts as noteworthy for Philadelphia. Metric, as the service sends it.
export const NOTABLE = {
  snowCm: 1, // in 24 hours; a coating is enough to matter here
  rainMm: 20, // in 24 hours
  iceMm: 0.2, // in one day
  gustKmh: 65,
  feelsHotC: 35,
  feelsColdC: -12,
  swingC: 8, // one day's high against the day before
};

// "Partly Sunny Then Chance Rain" reads better as a sentence.
const sentenceStart = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const sentence = (text) => sentenceStart(text.toLowerCase());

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

// "this afternoon", "tomorrow evening", "early Friday"
const clockHour = new Intl.DateTimeFormat("en-US", {timeZone: TIME_ZONE, hour: "numeric", hourCycle: "h23"});
const partOf = (time) => {
  const at = Number(clockHour.format(new Date(time)));
  return at < 6 ? "early" : at < 12 ? "morning" : at < 18 ? "afternoon" : "evening";
};
function moment(time, now) {
  const today = dateOf(now);
  const date = dateOf(time);
  const part = partOf(time);
  if (date === today) return {early: "early today", morning: "this morning", afternoon: "this afternoon", evening: "tonight"}[part];
  const name = dayName(date, today).replace("Tomorrow", "tomorrow");
  return part === "early" ? `early ${name}` : `${name} ${part}`;
}
function span(start, end, now) {
  const last = end - 60_000; // something that ends at 6 PM ends in the afternoon
  const [from, to] = [moment(start, now), moment(last, now)];
  if (start <= now) return `Now until ${to}`;
  if (from === to) return sentenceStart(from);
  const sameDay = dateOf(start) === dateOf(last) && dateOf(start) !== dateOf(now);
  return sentenceStart(`${from} to ${sameDay ? partOf(last) : to}`);
}

// The service is moving plain numbers to {value, unitCode}; it sends either.
const number = (field) => (typeof field === "object" && field !== null ? field.value : field) ?? null;
const degrees = (value) => `${Math.round(value)}°`.replace("-", "−");

// "2026-12-22T18:00:00+00:00/PT6H" is a start and a length.
const startOf = ({validTime}) => new Date(validTime.split("/")[0]);
function endOf({validTime}) {
  const [start, length] = validTime.split("/");
  const [, days = 0, hoursLong = 0] = /^P(?:(\d+)D)?(?:T(\d+)H)?/.exec(length);
  return Date.parse(start) + (Number(days) * 24 + Number(hoursLong)) * 3_600_000;
}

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

// Rain and snow come in storms, not in calendar days. A storm is a run of
// amounts with no more than six dry hours inside it. It counts when some
// 24 hours of it pass the limit, and is described from start to end.
function storms(series, {scale = 1, trace, limit}, now) {
  const pieces = (series?.values ?? [])
    .map((item) => ({start: startOf(item).getTime(), end: endOf(item), amount: (item.value ?? 0) * scale}))
    .filter((piece) => piece.amount >= trace && piece.end > now)
    .sort((a, b) => a.start - b.start);
  const runs = [];
  for (const piece of pieces) {
    if (runs.length > 0 && piece.start - runs.at(-1).at(-1).end <= 6 * 3_600_000) runs.at(-1).push(piece);
    else runs.push([piece]);
  }
  return runs.filter((run) => run.some((first) => run
    .filter((piece) => piece.start >= first.start && piece.end <= first.start + 24 * 3_600_000)
    .reduce((total, piece) => total + piece.amount, 0) >= limit))
    .map((run) => ({start: run[0].start, end: run.at(-1).end, total: run.reduce((total, piece) => total + piece.amount, 0)}));
}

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
function rules({ice, gust, hot, cold, highs}) {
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
    {kind: "Freezing rain", days: above(ice, NOTABLE.iceMm), worst: more, say: () => "Ice could form on roads and sidewalks."},
    {kind: "Strong wind", days: above(gust, NOTABLE.gustKmh), worst: more, say: (kmh) => `Gusts up to about ${Math.round(kmh / 5) * 5} km/h.`},
    {kind: "Dangerous heat", days: above(hot, NOTABLE.feelsHotC), worst: more, say: (c) => `It could feel like ${degrees(c)}.`},
    {kind: "Bitter cold", days: new Map([...cold].filter(([, value]) => value <= NOTABLE.feelsColdC)), worst: (a, b) => a - b, say: (c) => `It could feel like ${degrees(c)}.`},
    {kind: "Much colder", days: drop, worst: (a, b) => (b.before - b.high) - (a.before - a.high), say: ({high, before}) => `A high of ${degrees(high)}, down from ${degrees(before)} the day before.`},
    {kind: "Much warmer", days: rise, worst: (a, b) => (b.high - b.before) - (a.high - a.before), say: ({high, before}) => `A high of ${degrees(high)}, up from ${degrees(before)} the day before.`},
  ];
}

// Wintry weather further out than the service gives amounts for.
function laterSnow(forecast, amounts) {
  const known = Math.max(0, ...(amounts?.values ?? []).map(endOf));
  const days = new Map();
  for (const period of forecast.properties.periods) {
    const date = dateOf(period.startTime);
    const chance = number(period.probabilityOfPrecipitation) ?? 0;
    if (Date.parse(period.startTime) < known || chance < 30 || !/snow|sleet|freezing|wintry/i.test(period.shortForecast)) continue;
    days.set(date, Math.max(days.get(date) ?? 0, chance));
  }
  return {kind: "Snow possible", days, worst: (a, b) => b - a, say: (chance) => `A ${chance}% chance. Too early to say how much.`};
}

export function noteworthy(forecast, grid, now) {
  const today = dateOf(now);
  const {properties} = grid;
  const highs = byDay(properties.maxTemperature, Math.max);
  const wet = [
    ...storms(properties.snowfallAmount, {scale: 0.1, trace: 0.2, limit: NOTABLE.snowCm}, now).map((storm) => ({...storm, kind: "Snow", text: `About ${about(storm.total)} cm.`})),
    ...storms(properties.quantitativePrecipitation, {trace: 1, limit: NOTABLE.rainMm}, now).map((storm) => ({...storm, kind: "Heavy rain", text: `About ${Math.round(storm.total)} mm.`})),
  ].map(({start, end, kind, text}) => ({date: dateOf(Math.max(start, now)), when: span(start, end, now), kind, text}));
  const found = [
    ...rules({
      highs,
      ice: byDay(properties.iceAccumulation, sum),
      gust: byDay(properties.windGust, Math.max),
      hot: byDay(properties.apparentTemperature, Math.max),
      cold: byDay(properties.apparentTemperature, Math.min),
    }),
    laterSnow(forecast, properties.snowfallAmount),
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
      return {date: run[0], when, kind, text: say(days.get(peak))};
    });
  });
  const items = [...wet, ...found].sort((a, b) => a.date.localeCompare(b.date));

  const until = [...forecast.properties.periods].map((period) => dateOf(period.startTime)).sort().at(-1);
  return {items, until: dayName(until, today)};
}

// The service breaks lines for a teletype. Keep its paragraphs and lists only.
const reflow = (text) => text.replace(/([^\n])\n(?![\n*-])/g, "$1 ").trim();

const exact = (time, now) => `${dayName(dateOf(time), dateOf(now)).toLowerCase().replace(/^\w+day$/, sentenceStart)} ${hour.format(new Date(time))}`;

export function warnings(alerts, now) {
  const rank = {Extreme: 0, Severe: 1, Moderate: 2, Minor: 3};
  return alerts.features.map((feature) => feature.properties)
    .filter((alert) => alert.status === "Actual" && Date.parse(alert.ends ?? alert.expires) > now)
    .sort((a, b) => (rank[a.severity] ?? 4) - (rank[b.severity] ?? 4))
    .map(({event, onset, ends, expires, description, instruction}) => {
      const end = exact(ends ?? expires, now);
      return {
        event,
        when: onset && Date.parse(onset) > now ? sentenceStart(`${exact(onset, now)} to ${end}`) : `Until ${end}`,
        text: [description, instruction].filter(Boolean).map(reflow).join("\n\n"),
      };
    });
}
