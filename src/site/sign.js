// A sign made of lamps, like the ones over the doors of old bullet trains. It carries what
// a page keeps folded away: a line goes by and tells what is in there. It is a picture of
// a list that stands beside it as text, for whoever cannot see it, or wants to read on.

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
const columnsOf = (parts) => parts.flatMap(([text, color]) => lettersOf(text).map((bits) => [bits, color]));

const COLORS = {amber: "#ffb52e", green: "#74ff80", red: "#ff5f4a"}; // the three that such signs had
const [UNLIT, PANEL] = ["#2d272b", "#110e12"];
const [ABOVE, ROWS] = [5, 17]; // dark rows over the letters, and all of them
const LEFT = 3; // where an entry begins
const [SPACE, GAP] = [6, 34]; // after a number, and between the two times a text goes by
const LAMP = 2.2; // the width of a lamp, in the page's pixels
const SPEED = 60; // steps a second: one in every frame, because an uneven step stutters
const [PAUSE, READ] = [60, 210]; // steps of rest before a text moves off, and for one that fits
const ROLL = 2; // steps for each row when one entry gives way to the next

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

// Readers who asked for less motion, or who set very large text, keep the plain line:
// lamps cannot stand still and say everything, and they cannot grow with the letters.
export const signsAllowed = () => !matchMedia("(prefers-reduced-motion: reduce)").matches && parseFloat(getComputedStyle(document.documentElement).fontSize) <= 22;

// Puts a sign on the line that opens `details`. Each entry has `parts`, a list of texts
// with their colors, and it may have a `number`. As on the trains, the number stands still
// at the left while its text goes by, twice. Then the sign rolls up to the next entry. A
// text that fits just stands there for a while. The sign runs while it is in sight and
// the list is closed.
export function hangSign(details, entries) {
  const summary = details.querySelector("summary");
  summary.firstElementChild.classList.add("sr");
  summary.querySelector(".sign")?.remove();
  const box = Object.assign(document.createElement("span"), {className: "sign"});
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  box.append(canvas);
  summary.append(box);
  const pen = canvas.getContext("2d");
  const items = entries.map(({number = "", parts}) => {
    const tag = columnsOf([[number, "green"]]);
    return {number, tag, text: columnsOf(parts), home: LEFT + (tag.length > 0 ? tag.length + SPACE : 0)};
  });
  let [size, across, board, lamps] = [0, 0, null, {}];
  let [shown, phase, count] = [0, "rest", 0]; // which entry, what it is doing, and for how many steps

  const write = ({tag, text, home}, gone, rows) => {
    const light = ([bits, color], column) => {
      for (let bit = 0; bit < 8; bit++) if (bits >> bit & 1) pen.drawImage(lamps[color], (column - 1) * size, (ABOVE + rows + bit - 1) * size);
    };
    tag.forEach((column, x) => light(column, LEFT + x));
    const again = gone > 0 ? [home - gone + text.length + GAP] : []; // the second time follows the first
    for (const start of [home - gone, ...again]) {
      for (let x = Math.max(0, home - start); x < text.length && start + x < across; x++) light(text[x], start + x);
    }
  };
  const draw = () => {
    pen.drawImage(board, 0, 0);
    if (phase !== "roll") return write(items[shown], phase === "pass" ? count : 0, 0);
    const rows = Math.floor(count / ROLL);
    write({...items[shown], text: fits(items[shown]) ? items[shown].text : []}, 0, -rows);
    write(items[(shown + 1) % items.length], 0, ROWS - rows);
  };
  const fits = ({text, home}) => home + text.length <= across;
  const enter = (next) => { [phase, count] = [next, 0]; };
  const advance = () => {
    const item = items[shown];
    count++;
    if (phase === "rest" && count >= (fits(item) ? READ : PAUSE)) enter(fits(item) ? "roll" : "pass");
    else if (phase === "pass" && count >= 2 * item.text.length + GAP) enter("roll");
    else if (phase === "roll" && count >= ROWS * ROLL) {
      shown = (shown + 1) % items.length;
      enter("rest");
    }
    box.dataset.shows = `${items[shown].number} ${phase}`;
  };
  const fit = () => {
    const width = Math.round(box.clientWidth * devicePixelRatio);
    if (width === 0 || width === canvas.width) return;
    size = Math.max(2, Math.round(LAMP * devicePixelRatio));
    across = Math.ceil(width / size);
    const height = ROWS * size;
    Object.assign(canvas, {width, height});
    canvas.style.width = `${width / devicePixelRatio}px`;
    box.style.height = `${height / devicePixelRatio}px`;
    const dark = lamp(size, UNLIT, [[.4, 1]]);
    board = surface(width, height, (under) => {
      under.fillStyle = PANEL;
      under.fillRect(0, 0, width, height);
      for (let i = 0; i < ROWS * across; i++) under.drawImage(dark, (i % across - 1) * size, (Math.floor(i / across) - 1) * size);
    });
    lamps = Object.fromEntries(Object.entries(COLORS).map(([name, color]) => [name, lamp(size, color, [[1.35, .1], [.85, .24], [.56, 1]])]));
    draw();
  };
  fit();
  new ResizeObserver(() => requestAnimationFrame(fit)).observe(box);

  let [frame, last, owed] = [0, 0, 0];
  const step = (now) => {
    owed = Math.min(owed + (now - last) * SPEED / 1000, 4); // a slow phone falls behind instead of jumping
    last = now;
    const steps = Math.floor(owed + .25);
    owed -= steps;
    for (let i = 0; i < steps; i++) advance();
    if (steps > 0) draw();
    frame = requestAnimationFrame(step);
  };
  let inSight = false;
  let held = false;
  const run = () => {
    cancelAnimationFrame(frame);
    if (!inSight || held || details.open) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };
  new IntersectionObserver(([{isIntersecting}]) => { inSight = isIntersecting; run(); }, {threshold: .5}).observe(box);
  details.addEventListener("toggle", run);
  if (matchMedia("(hover: hover)").matches) for (const [event, holds] of [["mouseenter", true], ["mouseleave", false]]) box.addEventListener(event, () => { held = holds; run(); });
}
