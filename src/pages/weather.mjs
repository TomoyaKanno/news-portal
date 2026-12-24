import {esc, frame, moment, pictureCredits, titled} from "./parts.mjs";

// The color of the note, in words: color alone would leave some readers out.
const LEVELS = {green: "All clear", yellow: "Plan around it", red: "Be careful"};
const OFFICIAL = "https://forecast.weather.gov/MapClick.php?lat=39.9526&amp;lon=-75.1652";
const SKYLINE = {
  alt: "The Philadelphia skyline at dusk",
  credits: [{what: "Philadelphia", by: "King of Hearts", url: "https://commons.wikimedia.org/wiki/File:Philadelphia_from_South_Street_Bridge_July_2016_panorama_3.jpg", license: "CC BY-SA 3.0", license_url: "https://creativecommons.org/licenses/by-sa/3.0/"}],
};

// A note is good for a day, and for a morning run that is a few hours late.
export const noteEnds = (written) => new Date(Date.parse(written) + 30 * 3_600_000).toISOString();

// Today and any warnings are read live when the page opens. The note is written
// each morning, and the page drops it when it gets old.
export const weatherPage = (site) => frame(site, "weather/", {
  title: "Weather",
  description: "Today in Philadelphia, and anything worth knowing about in the coming days.",
  scripts: ["weather-page.js"],
  ahead: `  <link rel="modulepreload" href="../weather.js">\n  <link rel="preconnect" href="https://api.weather.gov" crossorigin>\n`,
  body: `    <div class="weather" id="weather" data-state="loading">
      ${titled(1, "Philadelphia", SKYLINE, `../${site.art.Philadelphia}`)}
      <div id="warnings"></div>
      <p class="unread" id="unread" hidden>The official warnings could not be read just now. <a href="${OFFICIAL}">Check them at the National Weather Service</a></p>
      <div class="page">
        <section class="note" id="note" data-level="${site.note.level}" data-written="${esc(site.note.written_at)}" data-until="${noteEnds(site.note.written_at)}" data-knew="${esc(site.note.official_warnings.join("|"))}">
          <h2 id="level">${LEVELS[site.note.level]}</h2>
          <p id="text">${esc(site.note.text)}</p>
          <p class="byline" id="byline">Claude, ${moment(site.note.written_at)}</p>
        </section>
        <section class="today">
          <p class="loading" role="status">Getting the forecast…</p>
          <div class="failed" role="alert">
            <p>The National Weather Service isn’t answering right now.</p>
            <p><button type="button" id="retry">Try again</button> <a href="${OFFICIAL}">Open its own forecast page</a></p>
          </div>
          <noscript><p>This page needs JavaScript to read the forecast. <a href="${OFFICIAL}">Open the National Weather Service forecast</a></p></noscript>
          <div class="ready">
            <h2 id="title">Today</h2>
            <p class="date" id="date"></p>
            <p class="temperature" id="temperature"></p>
            <p class="headline" id="summary"></p>
            <p id="detail"></p>
            <table><tbody id="hours"></tbody></table>
            <p class="key" id="key"></p>
            <p class="next" id="next"></p>
          </div>
        </section>
        <details class="others reveal elsewhere" id="elsewhere" hidden>
          <summary><span>Weather elsewhere</span></summary>
          <table><thead class="sr"><tr><th>City</th><th>Now</th><th>Sky</th><th>High and low today</th></tr></thead><tbody id="cities"></tbody></table>
        </details>
      </div>
    </div>`,
  footer: `<p id="updated"></p>
    <p>Temperatures are in Celsius. Today’s forecast and any warnings come straight from the National Weather Service each time you open this page. The note is written each morning by Claude, an AI, after reading the forecast. It can be wrong or overtaken by a newer forecast, so trust an official warning over it.</p>
    <p class="credits">The weather elsewhere is a model forecast from <a href="https://open-meteo.com/">Open-Meteo</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>).</p>
    <p><a href="${OFFICIAL}">Full forecast</a></p>${pictureCredits([SKYLINE])}`,
});
