// Turns the National Weather Service's data into what the page shows. No page or
// network code in here, so all of it can be tested. What to watch out for is not
// decided here: that is a judgement, written each morning in weather/note.json.
export const TIME_ZONE = "America/New_York";
export const PLACE = "39.9526,-75.1652"; // Philadelphia City Hall
export const API = "https://api.weather.gov";

// The warnings that came out after the note was written, so it cannot speak for them.
export const unknownTo = (knew, list) => list.filter(({event}) => !knew.split("|").includes(event));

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

// The service is moving plain numbers to {value, unitCode}; it sends either.
const number = (field) => (typeof field === "object" && field !== null ? field.value : field) ?? null;
const degrees = (value) => (value === null ? "–" : `${Math.round(value)}°`.replace("-", "−"));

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

// Every third hour from now, seven in all: enough to see the day turn. An hour
// without a temperature is left out, and a chance the service does not give is
// null: a gap must not look like 0° or like a dry day.
export function hours(hourly, now) {
  return hourly.properties.periods
    .filter((period) => Date.parse(period.endTime) > now)
    .filter((_, i) => i % 3 === 0)
    .slice(0, 7)
    .filter((period) => number(period.temperature) !== null)
    .map((period) => ({
      time: Date.parse(period.startTime) <= now ? "Now" : hour.format(new Date(period.startTime)),
      temperature: degrees(number(period.temperature)),
      value: number(period.temperature),
      chance: number(period.probabilityOfPrecipitation),
    }));
}

// The service breaks lines for a teletype. Keep its paragraphs and lists only.
const reflow = (text) => text.replace(/([^\n])\n(?![\n*-])/g, "$1 ").trim();

const exact = (time, now) => {
  const day = dayName(dateOf(time), dateOf(now));
  return `${["Today", "Tomorrow"].includes(day) ? day.toLowerCase() : day} ${hour.format(new Date(time))}`;
};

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
