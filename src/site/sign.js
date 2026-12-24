// Signs made of lamps, like the ones over the doors of old bullet trains and on their
// platforms. A sign is always a picture of text that stands beside it, for whoever cannot
// see it, or wants to read on. This file has the lamps, what makes any sign run, and the
// sign for a line that opens a list. The boards of the front page are in board.js.

// Five columns for each character from space to ~, top lamp first. The usual 5 by 7
// letters, with an eighth row for the tails of g, j, p, q and y.
const LETTERS = "0000000000 00005f0000 0007000700 147f147f14 242a7f2a12 2313086462 3649562050 0000070000 001c224100 0041221c00 2a1c7f1c2a 08083e0808 0080703000 0808080800 0000606000 2010080402 3e4141413e 00427f4000 4261514946 2241494936 1814127f10 2745454539 3c4a494930 0171090503 3649494936 064949291e 0036360000 0080763600 0814224100 1414141414 0041221408 0201510906 324979413e 7e1111117e 7f49494936 3e41414122 7f4141413e 7f49494941 7f09090901 3e4149497a 7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f020c027f 7f0408107f 3e4141413e 7f09090906 3e4151215e 7f09192946 4649494931 01017f0101 3f4040403f 1f2040201f 3f4038403f 6314081463 0708700807 6151494543 007f414100 0204081020 0041417f00 0402010204 4040404040 0001020400 2054545478 7f48444438 3844444420 384444487f 3854545418 087e090102 18a4a4a47c 7f08040478 00447d4000 4080847d00 7f10284400 00417f4000 7c04180478 7c08040478 3844444438 fc24242418 18242424fc 7c08040408 4854545420 043f444020 3c4040207c 1c2040201c 3c4030403c 4428102844 1ca0a0a07c 4464544c44 0008364100 00007f0000 0041360800 0804080408".split(" ")
  .map((hex) => hex.match(/../g).map((pair) => parseInt(pair, 16)));
const MORE = {
  "α": [56, 68, 68, 40, 124], "β": [254, 37, 37, 37, 26], "γ": [12, 16, 224, 16, 12], "δ": [50, 77, 73, 73, 50], "µ": [252, 64, 64, 32, 124],
  "°": [6, 9, 9, 6], "✉": [127, 67, 69, 73, 81, 73, 69, 67, 127],
};
// What stands over a small letter, or hangs under one: é, ñ, ü, ç and the like. Capitals
// leave no room over them, so they go without.
const MARKS = {
  "\u0300": [0, 1, 2, 0, 0], "\u0301": [0, 0, 2, 1, 0], "\u0302": [0, 2, 1, 2, 0], "\u0303": [0, 1, 1, 1, 0], "\u0304": [0, 1, 1, 1, 0], "\u0306": [0, 1, 2, 1, 0],
  "\u0307": [0, 0, 1, 0, 0], "\u0308": [0, 1, 0, 1, 0], "\u030a": [0, 0, 3, 0, 0], "\u030c": [0, 1, 2, 1, 0], "\u0327": [0, 0, 128, 0, 0], "\u0328": [0, 0, 0, 128, 0],
};
const marked = (letter) => {
  const [base, ...marks] = letter.normalize("NFD");
  const columns = LETTERS[base.charCodeAt(0) - 32] ?? LETTERS[31];
  const small = base === base.toLowerCase();
  const bare = small && base === "i" && marks.length > 0 ? [0, 68, 124, 64, 0] : columns; // the mark takes the place of the dot
  return bare.map((bits, i) => marks.reduce((sum, mark) => sum | (MARKS[mark]?.[i] ?? 0) & (small ? 255 : 128), bits));
};
const SAME = {"ł": "l", "Ł": "L", "ø": "o", "Ø": "O", "đ": "d", "ı": "i", "ß": "β", "–": "-", "—": "-", "‑": "-", "−": "-", "’": "'", "‘": "'", "“": '"', "”": '"', "μ": "µ", "×": "x"};
const lettersOf = (text) => [...text].flatMap((character) => {
  if (character === " ") return [0, 0, 0, 0];
  const letter = SAME[character] ?? character;
  const columns = MORE[letter] ?? marked(letter);
  const lit = columns.map((column) => column > 0);
  return [...columns.slice(lit.indexOf(true), lit.lastIndexOf(true) + 1), 0];
});
export const columnsOf = (parts) => parts.flatMap(([text, color]) => lettersOf(text).map((bits) => [bits, color]));

export const lampsWide = (text) => columnsOf([[text, "amber"]]).length - 1; // the last column is the space after it

const COLORS = {amber: "#ffb52e", green: "#74ff80", red: "#ff5f4a", soft: "#b98537"}; // the three that such signs had, and amber turned down
const [UNLIT, PANEL] = ["#2d272b", "#110e12"];
export const STEPS = 60; // a second: one in every frame, because an uneven step stutters
export const LEFT = 3; // where an entry begins
export const SPACE = 6; // after a number
export const at = (columns, x, row, within = {}) => ({columns, x, row, within: {top: 0, bottom: Infinity, left: 0, ...within}});

const surface = (width, height, paint) => {
  const canvas = Object.assign(document.createElement("canvas"), {width, height});
  paint(canvas.getContext("2d"));
  return canvas;
};
// One lamp, drawn once: a lit one spills a little light on its neighbors.
const lamp = (size, color, rings) => surface(size * 3, size * 3, (pen) => {
  pen.fillStyle = color;
  for (const [radius, strength] of rings) {
    pen.globalAlpha = strength;
    pen.beginPath();
    pen.arc(size * 1.5, size * 1.5, size * radius, 0, 7);
    pen.fill();
  }
});
// Lamps are small, so a screen with one dot to a pixel gets a picture with two.
const fine = () => Math.max(2, devicePixelRatio);
const dots = (size) => Math.max(2, Math.round(size * fine()));
export const lampSize = (size) => dots(size) / fine(); // what a lamp really measures on this screen

// Lamps cannot grow with the letters, and high contrast has colors of its own.
export const lampsAllowed = () => parseFloat(getComputedStyle(document.documentElement).fontSize) <= 22 && !matchMedia("(forced-colors: active)").matches;
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Hangs a sign in `box` and runs it while it is in sight. What it shows is a program: for a
// number of lamps side by side it gives the `rows`, the `steps` each entry takes, and
// `draw(entry, step)`, the columns that are lit then and where they are. With `ends` it comes
// to rest at that step. Signs with `together` keep the page's time, so they change in the
// same moment. A `still` one shows its last step, or its first if it has no end.
export function hang(box, program, {size, together = false, still = false, runs = () => true, tell = () => {}}) {
  const canvas = document.createElement("canvas");
  canvas.width = 0; // a new one is 300 wide, and a sign can really be that wide
  canvas.setAttribute("aria-hidden", "true");
  box.append(canvas);
  const pen = canvas.getContext("2d");
  let [show, board, lamps, dot, across] = [null, null, {}, 0, 0];
  let [entry, step, last] = [0, 0, ""];

  const paint = (anew = false) => {
    const lit = show.draw(entry, step);
    const now = lit.map(({x, row}) => `${x},${row}`).join();
    if (!anew && now === last) return;
    last = now;
    pen.drawImage(board, 0, 0);
    for (const {columns, x, row, within} of lit) for (let i = Math.max(0, within.left - x); i < columns.length && x + i < across; i++) {
      const [bits, color] = columns[i];
      for (let bit = 0; bit < 8; bit++) if (bits >> bit & 1 && row + bit >= within.top && row + bit < within.bottom) pen.drawImage(lamps[color], (x + i - 1) * dot, (row + bit - 1) * dot);
    }
  };
  const fit = () => {
    const width = Math.round(box.clientWidth * fine());
    if (width === 0 || width === canvas.width) return;
    dot = dots(size);
    across = Math.ceil(width / dot);
    show = program(across);
    if (still) step = show.ends ?? 0; // otherwise it goes on where it was
    const height = show.rows * dot;
    Object.assign(canvas, {width, height});
    canvas.style.width = `${width / fine()}px`;
    box.style.height = `${height / fine()}px`;
    const dark = surface(dot, dot, (pen) => { // one lamp that is off, on its bit of the panel
      pen.fillStyle = PANEL;
      pen.fillRect(0, 0, dot, dot);
      pen.drawImage(lamp(dot, UNLIT, [[.4, 1]]), -dot, -dot);
    });
    board = surface(width, height, (under) => {
      under.fillStyle = under.createPattern(dark, "repeat");
      under.fillRect(0, 0, width, height);
    });
    lamps = Object.fromEntries(Object.entries(COLORS).map(([name, color]) => [name, lamp(dot, color, [[1.35, .1], [.85, .24], [.56, 1]])]));
    paint(true);
    run();
  };

  let [frame, then, owed, inSight] = [0, 0, 0, false];
  const keepTime = () => {
    let left = Math.floor(performance.now() * STEPS / 1000) % show.steps.reduce((sum, steps) => sum + steps, 0);
    entry = 0;
    while (left >= show.steps[entry]) left -= show.steps[entry++];
    step = left;
  };
  const advance = (now) => {
    owed = Math.min(owed + (now - then) * STEPS / 1000, 4); // a slow phone falls behind instead of jumping
    then = now;
    const go = Math.floor(owed + .25);
    owed -= go;
    for (let i = 0; i < go; i++) if (++step >= show.steps[entry]) [entry, step] = [(entry + 1) % show.steps.length, 0];
  };
  const tick = (now) => {
    if (together) keepTime(); else advance(now);
    paint();
    tell(show, entry, step);
    if (!(step >= show.ends)) frame = requestAnimationFrame(tick); // at rest it costs nothing
  };
  function run() {
    cancelAnimationFrame(frame);
    if (!show || still || !inSight || !runs() || step >= show.ends) return;
    then = performance.now();
    frame = requestAnimationFrame(tick);
  }
  fit();
  new ResizeObserver(() => requestAnimationFrame(fit)).observe(box);
  // Several reports can come at once, and only the last one still holds.
  new IntersectionObserver((reports) => { inSight = reports.at(-1).isIntersecting; run(); }, {threshold: .5}).observe(box);
  return run;
}

// Lamps that cannot move cannot say everything here, so a reader who wants less motion
// keeps the plain line.
export const signsAllowed = () => lampsAllowed() && !calm();

const [ABOVE, ROWS] = [5, 17]; // dark rows over the letters, and all of them
const GAP = 34; // between the two times a text goes by
const LAMP = 2.2; // the width of a lamp, in the page's pixels
const [PAUSE, READ] = [60, 210]; // steps of rest before a text moves off, and for one that fits
const ROLL = ROWS * 2; // steps in which one entry gives way to the next

// As on the trains, a number stands still at the left while its text goes by, twice. Then
// the sign rolls up to the next entry. A text that fits just stands there for a while.
const oneLine = (entries) => (across) => {
  const items = entries.map(({number = "", parts}) => {
    const tag = columnsOf([[number, "green"]]);
    const text = columnsOf(parts);
    const home = LEFT + (tag.length > 0 ? tag.length + SPACE : 0);
    const fits = home + text.length <= across;
    return {number, tag, text, home, fits, rests: fits ? READ : PAUSE, passes: fits ? 0 : 2 * text.length + GAP};
  });
  const write = ({tag, text, home}, up, gone = 0) => [
    at(tag, LEFT, ABOVE - up),
    at(text, home - gone, ABOVE - up, {left: home}),
    ...(gone > 0 ? [at(text, home - gone + text.length + GAP, ABOVE - up, {left: home})] : []), // the second time follows the first
  ];
  return {
    rows: ROWS,
    steps: items.map(({rests, passes}) => rests + passes + ROLL),
    says: (i, step) => `${items[i].number} ${step < items[i].rests ? "rest" : step < items[i].rests + items[i].passes ? "pass" : "roll"}`,
    draw(i, step) {
      const item = items[i];
      const rolled = step - item.rests - item.passes;
      if (rolled < 0) return write(item, 0, Math.max(0, step - item.rests));
      const up = Math.floor(rolled / 2);
      return [...write(item.fits ? item : {...item, text: []}, up), ...write(items[(i + 1) % items.length], up - ROWS)];
    },
  };
};

// Puts a sign on the line that opens `details`. Each entry has `parts`, a list of texts with
// their colors, and it may have a `number`. The sign runs while the list is closed.
export function hangSign(details, entries) {
  const summary = details.querySelector("summary");
  summary.firstElementChild.classList.add("sr");
  summary.querySelector(".sign")?.remove();
  const box = Object.assign(document.createElement("span"), {className: "sign"});
  summary.append(box);
  let held = false;
  const run = hang(box, oneLine(entries), {size: LAMP, runs: () => !held && !details.open, tell: (show, entry, step) => { box.dataset.shows = show.says(entry, step); }});
  details.addEventListener("toggle", run);
  if (matchMedia("(hover: hover)").matches) for (const [event, holds] of [["mouseenter", true], ["mouseleave", false]]) box.addEventListener(event, () => { held = holds; run(); });
}
