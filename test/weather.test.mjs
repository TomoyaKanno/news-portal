import assert from "node:assert/strict";
import {test} from "node:test";
import {noteProblems} from "../src/content.mjs";
import {CITIES, ELSEWHERE, elsewhere, skyOf} from "../src/site/elsewhere.js";
import {current, hours, warnings} from "../src/site/weather.js";
import {ABROAD, QUIET, SNOWY} from "./weather-fixture.mjs";

const MORNING = Date.parse("2027-01-12T11:20:00-05:00"); // a Tuesday

test("by day it shows today, then tonight", () => {
  const {title, main, next} = current(SNOWY().forecast, MORNING);
  assert.equal(title, "Today");
  assert.deepEqual([main.label, main.temperature, main.summary], ["High", "7°", "Partly sunny"]);
  assert.deepEqual([next.title, next.label, next.temperature], ["Tonight", "low", "−1°"]);
});

test("in the evening it shows tonight, then tomorrow", () => {
  const evening = "2027-01-12T20:10:00-05:00";
  const {title, main, next} = current(SNOWY(evening).forecast, Date.parse(evening));
  assert.equal(title, "Tonight");
  assert.deepEqual([main.label, main.temperature], ["Low", "−1°"]);
  assert.deepEqual([next.title, next.label, next.temperature], ["Tomorrow", "high", "1°"]);
});

test("after midnight it shows the day ahead, not the night that is ending", () => {
  const night = "2027-01-12T02:30:00-05:00";
  assert.equal(current(SNOWY(night).forecast, Date.parse(night)).title, "Today");
});

test("hours start now and step by three", () => {
  const steps = hours(SNOWY().hourly, MORNING);
  assert.deepEqual(steps.map((step) => step.time), ["Now", "2 PM", "5 PM", "8 PM", "11 PM", "2 AM", "5 AM"]);
  assert.equal(steps[0].chance, 20);
});

test("a gap in the hours is left out, not shown as 0° or as a dry day", () => {
  const {hourly} = SNOWY();
  hourly.properties.periods[0].temperature = null;
  hourly.properties.periods[3].temperature = {unitCode: "wmoUnit:degC", value: null};
  hourly.properties.periods[6].probabilityOfPrecipitation = {unitCode: "wmoUnit:percent", value: null};
  const steps = hours(hourly, MORNING);
  assert.deepEqual(steps.map((step) => step.time), ["5 PM", "8 PM", "11 PM", "2 AM", "5 AM"]);
  assert.equal(steps[0].chance, null);
});

test("temperatures sent as objects are read too", () => {
  const {forecast} = QUIET();
  forecast.properties.periods.forEach((period) => { period.temperature = {unitCode: "wmoUnit:degC", value: period.temperature}; });
  assert.equal(current(forecast, MORNING).main.temperature, "7°");
});

test("a warning says when it applies, and loses the teletype line breaks", () => {
  const [{event, when, text}] = warnings(SNOWY().alerts, MORNING);
  assert.equal(event, "Winter Storm Warning");
  assert.equal(when, "Tomorrow 5 AM to Thursday 7 AM");
  assert.match(text, /keep an extra flashlight, food and water/);
  assert.match(text, /12 cm\.\n\n\* WHERE/);
  assert.equal(warnings(SNOWY().alerts, Date.parse("2027-01-13T12:00:00-05:00"))[0].when, "Until tomorrow 7 AM");
});

test("only live official warnings are shown, worst first", () => {
  const later = "2027-01-13T12:00:00+00:00";
  const alerts = {features: [
    {event: "Wind Advisory", severity: "Moderate", status: "Actual", expires: later},
    {event: "Test Message", severity: "Extreme", status: "Test", expires: later},
    {event: "Old Warning", severity: "Extreme", status: "Actual", expires: "2027-01-12T10:00:00+00:00"},
    {event: "Blizzard Warning", severity: "Extreme", status: "Actual", expires: "2027-01-12T10:00:00+00:00", ends: later},
  ].map((properties) => ({properties}))};
  assert.deepEqual(warnings(alerts, MORNING).map((alert) => alert.event), ["Blizzard Warning", "Wind Advisory"]);
});

test("the note is short, recent, and rests on a fresh forecast", () => {
  const now = Date.parse("2027-01-12T05:50:00-05:00");
  const note = {written_at: "2027-01-12T05:46:00-05:00", forecast_issued_at: "2027-01-12T03:30:00-05:00", official_warnings: [], level: "green", text: "Nothing to plan around this week."};
  assert.deepEqual(noteProblems(note, now), []);
  const fails = (changes, pattern) => assert.match(noteProblems({...note, ...changes}, now).join("\n"), pattern);
  fails({text: "word ".repeat(46).trim()}, /longer than 45 words/);
  fails({level: "orange"}, /green, yellow or red/);
  fails({written_at: "2027-01-12T09:00:00-05:00"}, /in the future/);
  fails({forecast_issued_at: "2027-01-10T03:30:00-05:00"}, /18 hours/);
});

test("a day with an official warning cannot be green", () => {
  const now = Date.parse("2027-01-12T05:50:00-05:00");
  const note = {written_at: "2027-01-12T05:46:00-05:00", forecast_issued_at: "2027-01-12T03:30:00-05:00", level: "green", text: "A calm day."};
  assert.match(noteProblems({...note, official_warnings: ["Flood Watch"]}, now).join(), /cannot be green/);
  assert.deepEqual(noteProblems({...note, official_warnings: ["Flood Watch"], level: "yellow"}, now), []);
  assert.deepEqual(noteProblems({...note, official_warnings: ["Special Weather Statement"]}, now), []);
});

test("the weather elsewhere has a line for each city, on its own clock", () => {
  const [washington, morioka, hachinohe, , salt] = elsewhere(ABROAD);
  assert.deepEqual(washington, {name: "Washington DC", clock: "Tue 9:15 PM", now: "6°", sky: "Rain", high: "8°", low: "2°"});
  assert.deepEqual([morioka.now, morioka.sky, morioka.low], ["−3°", "Snow", "−7°"]);
  assert.equal(hachinohe.now, "0°", "never minus zero");
  assert.deepEqual([salt.now, salt.sky], ["−12°", "Freezing rain"]);
  assert.deepEqual([0, 1, 2, 3, 48, 53, 65, 77, 82, 99].map(skyOf), ["Clear", "Clear", "Partly cloudy", "Cloudy", "Fog", "Drizzle", "Rain", "Snow", "Showers", "Thunderstorm"]);
});

test("a city without weather is an error, never a wrong line", () => {
  assert.throws(() => elsewhere(ABROAD.slice(1)), /each city/);
  assert.throws(() => elsewhere({error: true}), /each city/);
  assert.throws(() => elsewhere(ABROAD.map((answer) => ({...answer, current: {...answer.current, temperature_2m: null}}))), /no weather for Washington DC/);
});

test("the cities are asked about in one question", () => {
  const {searchParams: asked} = new URL(ELSEWHERE);
  assert.equal(asked.get("latitude").split(",").length, CITIES.length);
  assert.equal(asked.get("longitude").split(",").length, CITIES.length);
});
