// Answers shaped like the National Weather Service's, for one made-up week.
// `days` lists each day from today: high and low in C, with an optional chance
// of rain or snow (%) and a few words of forecast.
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
  return {
    points: {properties: {forecast: "https://api.weather.gov/gridpoints/PHI/50,76/forecast", forecastHourly: "https://api.weather.gov/gridpoints/PHI/50,76/forecast/hourly"}},
    forecast: {properties: {updateTime: iso(start - HOUR), periods}},
    hourly: {properties: {periods: hourly}},
    alerts: {features: alerts.map((properties) => ({properties: {status: "Actual", ...properties}}))},
  };
}

export const SNOWY = (now = "2027-01-12T11:20:00-05:00") => weatherFixture(now, [
  {high: 7, low: -1, chance: 20, text: "Partly Sunny"},
  {high: 1, low: -4, chance: 90, text: "Snow"},
  {high: -3, low: -9, chance: 60, text: "Snow Showers Likely"},
  {high: -5, low: -11},
  {high: 4, low: -2},
  {high: 6, low: 1, chance: 40, text: "Chance Rain And Snow"},
  {high: 5, low: 0},
], [{event: "Winter Storm Warning", severity: "Severe", headline: "Winter Storm Warning issued January 12 at 10:41AM EST until January 14 at 7:00AM EST by NWS Mount Holly NJ", description: "* WHAT...Heavy snow expected. Total snow accumulations between 8 and 12 cm.\n\n* WHERE...Philadelphia and nearby counties.", instruction: "If you must travel, keep an extra flashlight, food\nand water in your vehicle.", onset: "2027-01-13T10:00:00+00:00", expires: "2027-01-14T12:00:00+00:00", ends: "2027-01-14T12:00:00+00:00"}]);

export const QUIET = (now = "2027-01-12T11:20:00-05:00") => weatherFixture(now, [7, 8, 6, 9, 10, 8, 7].map((high) => ({high, low: high - 7})));

// An answer shaped like Open-Meteo's, for the five cities elsewhere.
export const ABROAD = [[6.2, 61, 8.1, 2.4], [-3.4, 73, 1.2, -6.8], [-0.4, 86, 2, -4.4], [4.9, 3, 7.7, 3.1], [-11.6, 66, -5, -15.2]].map(([now, code, high, low]) => ({
  current: {time: "2027-01-12T21:15", temperature_2m: now, weather_code: code},
  daily: {temperature_2m_max: [high], temperature_2m_min: [low]},
}));
