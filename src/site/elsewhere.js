// The weather in a few other cities, from Open-Meteo: the National Weather Service knows
// only the United States. No page and no network in here, so all of it can be tested.
export const CITIES = [
  {name: "Washington DC", at: [38.9072, -77.0369]},
  {name: "Morioka", at: [39.7036, 141.1527]},
  {name: "Hachinohe", at: [40.5123, 141.4884]},
  {name: "Paris", at: [48.8566, 2.3522]},
  {name: "Salt Lake City", at: [40.7608, -111.891]},
];
export const ELSEWHERE = `https://api.open-meteo.com/v1/forecast?${new URLSearchParams({
  latitude: CITIES.map(({at}) => at[0]).join(),
  longitude: CITIES.map(({at}) => at[1]).join(),
  current: "temperature_2m,weather_code",
  daily: "temperature_2m_max,temperature_2m_min",
  forecast_days: "1",
  timezone: "auto",
})}`;

// The codes are the World Meteorological Organization's. Each word holds from its code on.
const SKY = [[0, "Clear"], [2, "Partly cloudy"], [3, "Cloudy"], [45, "Fog"], [51, "Drizzle"], [56, "Freezing drizzle"], [61, "Rain"], [66, "Freezing rain"], [71, "Snow"], [80, "Showers"], [85, "Snow showers"], [95, "Thunderstorm"]];
export const skyOf = (code) => SKY.findLast(([from]) => code >= from)[1];
const degrees = (value) => `${Math.round(value)}°`.replace(/^-(?!0)/, "−").replace("-0", "0");

// One answer for each city, in the order of the question. A city's clock is its own.
export function elsewhere(answers) {
  if (!Array.isArray(answers) || answers.length !== CITIES.length) throw new Error("not an answer for each city");
  return answers.map(({current: {time, temperature_2m: now, weather_code: code}, daily}, i) => {
    if (![now, code, daily.temperature_2m_max[0], daily.temperature_2m_min[0]].every(Number.isFinite)) throw new Error(`no weather for ${CITIES[i].name}`);
    const clock = new Date(`${time}Z`).toLocaleString("en-US", {timeZone: "UTC", weekday: "short", hour: "numeric", minute: "2-digit"});
    return {name: CITIES[i].name, clock, now: degrees(now), sky: skyOf(code), high: degrees(daily.temperature_2m_max[0]), low: degrees(daily.temperature_2m_min[0])};
  });
}
