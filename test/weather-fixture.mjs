// Answers shaped like the National Weather Service's, for one made-up week.
// `days` lists each day from today: high and low in C, with optional snow (cm),
// rain (mm), ice (mm), gust (km/h), chance (%), text and feels.
const HOUR = 3_600_000;
const iso = (time) => new Date(time).toISOString().replace(".000Z", "+00:00");
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function weatherFixture(now, days, alerts = []) {
  // Winter in Philadelphia is five hours behind UTC.
  const midnight = Date.parse(`${new Date(Date.parse(now) - 5 * HOUR).toISOString().slice(0, 10)}T05:00:00Z`);
  const at = (day, hour) => midnight + (day * 24 + hour) * HOUR;
  const start = Date.parse(now);
  const percent = (value) => ({unitCode: "wmoUnit:percent", value});
  const periods = days.flatMap((day, i) => {
    const name = WEEKDAYS[new Date(at(i, 12)).getUTCDay()];
    const common = {temperatureUnit: "C", probabilityOfPrecipitation: percent(day.chance ?? null), shortForecast: day.text ?? "Mostly Sunny", windSpeed: "10 km/h", windDirection: "NW"};
    return [
      {...common, name, isDaytime: true, startTime: iso(at(i, 6)), endTime: iso(at(i, 18)), temperature: day.high, detailedForecast: `${day.text ?? "Mostly sunny"}, with a high near ${day.high}. Northwest wind around 10 km/h.`},
      {...common, name: `${name} Night`, isDaytime: false, startTime: iso(at(i, 18)), endTime: iso(at(i + 1, 6)), temperature: day.low, detailedForecast: `${day.text ?? "Mostly clear"}, with a low around ${day.low}.`},
    ];
  }).filter((period) => Date.parse(period.endTime) > start);
  const hourly = Array.from({length: 48}, (_, i) => {
    const time = Math.floor(start / HOUR) * HOUR + i * HOUR;
    const day = days[Math.floor((time - midnight) / (24 * HOUR))] ?? days.at(-1);
    const warmth = Math.cos((((time - midnight) / HOUR) % 24 - 15) / 24 * 2 * Math.PI);
    return {startTime: iso(time), endTime: iso(time + HOUR), temperature: Math.round((day.high + day.low) / 2 + warmth * (day.high - day.low) / 2), probabilityOfPrecipitation: percent(day.chance ?? 0)};
  });
  const series = (uom, field, hour, length, value = (day) => day[field] ?? 0) => ({uom, values: days.map((day, i) => ({validTime: `${iso(at(i, hour))}/${length}`, value: value(day)}))});
  return {
    points: {properties: {forecast: "https://api.weather.gov/gridpoints/PHI/50,76/forecast", forecastHourly: "https://api.weather.gov/gridpoints/PHI/50,76/forecast/hourly", forecastGridData: "https://api.weather.gov/gridpoints/PHI/50,76"}},
    forecast: {properties: {updateTime: iso(start - HOUR), periods}},
    hourly: {properties: {periods: hourly}},
    grid: {properties: {
      maxTemperature: series("wmoUnit:degC", "high", 7, "PT13H"),
      apparentTemperature: series("wmoUnit:degC", "feels", 5, "PT6H", (day) => day.feels ?? day.low),
      windGust: series("wmoUnit:km_h-1", "gust", 12, "PT6H", (day) => day.gust ?? 20),
      quantitativePrecipitation: series("wmoUnit:mm", "rain", 13, "PT6H"),
      iceAccumulation: series("wmoUnit:mm", "ice", 13, "PT6H"),
      // Amounts come only for the first three days, in two halves.
      snowfallAmount: {uom: "wmoUnit:mm", values: days.slice(0, 3).flatMap((day, i) => [7, 13].map((hour) => ({validTime: `${iso(at(i, hour))}/PT6H`, value: (day.snow ?? 0) * 5})))},
    }},
    alerts: {features: alerts.map((properties) => ({properties: {status: "Actual", ...properties}}))},
  };
}

export const SNOWY = (now = "2027-01-12T11:20:00-05:00") => weatherFixture(now, [
  {high: 7, low: -1, chance: 20, text: "Partly Sunny"},
  {high: 1, low: -4, chance: 90, snow: 9, gust: 72, text: "Snow"},
  {high: -3, low: -9, chance: 60, snow: 2, feels: -15, text: "Snow Showers Likely"},
  {high: -5, low: -11, feels: -17},
  {high: 4, low: -2},
  {high: 6, low: 1, chance: 40, text: "Chance Rain And Snow"},
  {high: 5, low: 0},
], [{event: "Winter Storm Warning", severity: "Severe", headline: "Winter Storm Warning issued January 12 at 10:41AM EST until January 14 at 7:00AM EST by NWS Mount Holly NJ", description: "* WHAT...Heavy snow expected. Total snow accumulations between 8 and 12 cm.\n\n* WHERE...Philadelphia and nearby counties.", instruction: "If you must travel, keep an extra flashlight, food\nand water in your vehicle.", onset: "2027-01-13T10:00:00+00:00", expires: "2027-01-14T12:00:00+00:00", ends: "2027-01-14T12:00:00+00:00"}]);

export const QUIET = (now = "2027-01-12T11:20:00-05:00") => weatherFixture(now, [7, 8, 6, 9, 10, 8, 7].map((high) => ({high, low: high - 7})));
