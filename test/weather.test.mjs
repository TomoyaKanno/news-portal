import assert from "node:assert/strict";
import {test} from "node:test";
import {current, hours, noteworthy, warnings} from "../src/weather.js";
import {QUIET, SNOWY, weatherFixture} from "./weather-fixture.mjs";

const MORNING = Date.parse("2027-01-12T11:20:00-05:00"); // a Tuesday
const say = ({forecast, grid}, now = MORNING) => noteworthy(forecast, grid, now).items.map(({when, kind, text}) => `${when}: ${kind}. ${text}`);

test("a quiet week says nothing", () => {
  const {forecast, grid} = QUIET();
  assert.deepEqual(noteworthy(forecast, grid, MORNING), {items: [], until: "Monday"});
});

test("a snowy week names each thing once, in order, with the worst of it", () => {
  assert.deepEqual(say(SNOWY()), [
    "Tomorrow to Thursday: Snow. About 9 cm on the snowiest day.",
    "Tomorrow: Strong wind. Gusts up to about 70 km/h.",
    "Thursday to Friday: Bitter cold. It could feel like −17°.",
    "Saturday: Much warmer. A high of 4°, up from −5° the day before.",
    "Sunday: Snow possible. A 40% chance. Too early to say how much.",
  ]);
});

test("ordinary rain and breeze are left out; heavy rain, heat and ice are not", () => {
  const week = (...days) => weatherFixture("2027-01-12T11:20:00-05:00", days);
  assert.deepEqual(say(week({high: 10, low: 4, rain: 12, gust: 45, chance: 80}, {high: 11, low: 5})), []);
  assert.deepEqual(say(week({high: 10, low: 4}, {high: 11, low: 5, rain: 34.4})), ["Tomorrow: Heavy rain. About 34 mm."]);
  assert.deepEqual(say(week({high: 33, low: 25, feels: 38}, {high: 32, low: 25})), ["Today: Dangerous heat. It could feel like 38°."]);
  assert.deepEqual(say(week({high: 1, low: -2, ice: 0.6}, {high: 2, low: -1})), ["Today: Freezing rain. Ice could form on roads and sidewalks."]);
});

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

test("temperatures sent as objects are read too", () => {
  const {forecast} = QUIET();
  forecast.properties.periods.forEach((period) => { period.temperature = {unitCode: "wmoUnit:degC", value: period.temperature}; });
  assert.equal(current(forecast, MORNING).main.temperature, "7°");
});

test("a warning does not repeat its own name", () => {
  const [{event, headline}] = warnings(SNOWY().alerts, MORNING);
  assert.equal(event, "Winter Storm Warning");
  assert.match(headline, /^Issued January 12 at 10:41AM EST until/);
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
