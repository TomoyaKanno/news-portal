// The sign with a lab's other models: rows of lamps, as over the door of an old bullet
// train. Names are amber and days are green, the colors such a sign had. It is a picture of
// the list beside it, which stays on the page for whoever cannot see it.

// Five columns for each character from space to ~, top lamp first. The usual 5 by 7
// letters, with an eighth row for the tails of g, j, p, q and y.
const LETTERS = "0000000000 00005f0000 0007000700 147f147f14 242a7f2a12 2313086462 3649562050 0000070000 001c224100 0041221c00 2a1c7f1c2a 08083e0808 0080703000 0808080800 0000606000 2010080402 3e4141413e 00427f4000 4261514946 2241494936 1814127f10 2745454539 3c4a494930 0171090503 3649494936 064949291e 0036360000 0080763600 0814224100 1414141414 0041221408 0201510906 324979413e 7e1111117e 7f49494936 3e41414122 7f4141413e 7f49494941 7f09090901 3e4149497a 7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f020c027f 7f0408107f 3e4141413e 7f09090906 3e4151215e 7f09192946 4649494931 01017f0101 3f4040403f 1f2040201f 3f4038403f 6314081463 0708700807 6151494543 007f414100 0204081020 0041417f00 0402010204 4040404040 0001020400 2054545478 7f48444438 3844444420 384444487f 3854545418 087e090102 18a4a4a47c 7f08040478 00447d4000 4080847d00 7f10284400 00417f4000 7c04180478 7c08040478 3844444438 fc24242418 18242424fc 7c08040408 4854545420 043f444020 3c4040207c 1c2040201c 3c4030403c 4428102844 1ca0a0a07c 4464544c44 0008364100 00007f0000 0041360800 0804080408".split(" ")
  .map((hex) => hex.match(/../g).map((pair) => parseInt(pair, 16)));
const SPACE = [0, 0, 0];
const lettersOf = (text) => [...text].flatMap((character) => {
  if (character === " ") return SPACE;
  const columns = LETTERS[character.charCodeAt(0) - 32] ?? LETTERS[31];
  const lit = columns.map((column) => column > 0);
  return [...columns.slice(lit.indexOf(true), lit.lastIndexOf(true) + 1), 0];
}).slice(0, -1);

const COLORS = {amber: "#ffb52e", green: "#74ff80"};
const [UNLIT, PANEL] = ["#2d272b", "#110e12"];
const [LEFT, RIGHT, EDGE, LINE] = [5, 6, 5, 13]; // dark lamps at the sides, above and below, and from one line to the next
const GAP = 14; // between two models that pass through
const SPEED = 95; // columns a second
const EVERY = 1900; // one sign moves at a time, so there is only ever one thing to follow
const REST = 4500; // how long a model stands still at least

const lineOf = (model) => {
  const [name, days] = [model.querySelector("strong"), model.querySelector("[data-since]")].map(({textContent: text}) => ({text, letters: lettersOf(text)}));
  return {text: name.text, name: name.letters, days: days.letters, needs: LEFT + name.letters.length + 6 + days.letters.length + RIGHT};
};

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

function makeSign(slot, lines, needs, still) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  slot.append(canvas);
  const pen = canvas.getContext("2d");
  let all = still || lines.length < 2; // every model in sight, or one at a time
  let at = still || lines.length < 2 ? 0 : -1; // dark until the reader arrives
  let moved = 0;
  let frame = 0;
  let [size, columns, lamps, boards] = [1, 0, {}, {}];

  // `places` says which line stands in which row, and how far to the right of its place.
  const draw = (places) => {
    const rows = EDGE + 7 + EDGE + (all ? lines.length - 1 : 0) * LINE;
    const [width, height] = [columns * size, rows * size];
    boards[rows] ??= surface(width, height, (board) => {
      board.fillStyle = PANEL;
      board.fillRect(0, 0, width, height);
      for (let i = 0; i < rows * columns; i++) board.drawImage(lamps.unlit, (i % columns - 1) * size, (Math.floor(i / columns) - 1) * size);
    });
    if (canvas.width !== width || canvas.height !== height) {
      Object.assign(canvas, {width, height});
      canvas.style.width = `${width / devicePixelRatio}px`;
      slot.style.height = `${height / devicePixelRatio}px`;
    }
    pen.drawImage(boards[rows], 0, 0);
    const write = (letters, start, row, color) => letters.forEach((lit, i) => {
      if (start + i < 0 || start + i >= columns) return;
      for (let bit = 0; bit < 8; bit++) if (lit >> bit & 1) pen.drawImage(lamps[color], (start + i - 1) * size, (EDGE + row * LINE + bit - 1) * size);
    });
    for (const {line: {name, days}, row, shift} of places) {
      write(name, LEFT + shift, row, "amber");
      write(days, columns - RIGHT - days.length + shift, row, "green");
    }
  };
  const rest = () => {
    const shown = all ? lines : lines.slice(at, at + 1);
    draw(at < 0 ? [] : shown.map((line, row) => ({line, row, shift: 0})));
    canvas.dataset.shows = at < 0 ? "" : shown.map(({text}) => text).join(", ");
  };
  const play = (length, placesAfter, speed = SPEED) => {
    cancelAnimationFrame(frame);
    const start = performance.now();
    moved = start;
    const step = (now) => {
      const gone = Math.floor((Math.max(now, start) - start) / 1000 * speed);
      if (gone >= length) return rest();
      draw(placesAfter(gone));
      frame = requestAnimationFrame(step);
    };
    step(start);
  };
  let fitted = 0;
  const fit = () => {
    const width = slot.clientWidth * devicePixelRatio;
    if (width === 0 || width === fitted) return;
    fitted = width;
    size = Math.max(1, Math.floor(width / needs));
    columns = Math.floor(width / size);
    boards = {};
    lamps = {unlit: lamp(size, UNLIT, [[.4, 1]])};
    for (const [name, color] of Object.entries(COLORS)) lamps[name] = lamp(size, color, [[1.35, .1], [.85, .24], [.56, 1]]);
    cancelAnimationFrame(frame);
    rest();
  };
  fit();
  new ResizeObserver(() => requestAnimationFrame(fit)).observe(slot);

  return {
    slot,
    rested: () => performance.now() - moved > REST,
    // The next model crawls in from the right and pushes the last one out.
    next() {
      if (all) return;
      const last = lines[at];
      at = (at + 1) % lines.length;
      if (!last) return play(columns, (gone) => [{line: lines[at], row: 0, shift: columns - gone}]);
      play(columns + GAP, (gone) => [{line: last, row: 0, shift: -gone}, {line: lines[at], row: 0, shift: columns + GAP - gone}]);
    },
    // An open lab has a line for every model.
    open(isOpen) {
      if (still || lines.length < 2 || isOpen === all) return;
      [all, at] = [isOpen, 0];
      if (all) return play(columns + lines.length * 30, (gone) => lines.map((line, row) => ({line, row, shift: Math.max(0, columns + row * 30 - gone)})), SPEED * 4);
      cancelAnimationFrame(frame);
      moved = performance.now();
      rest();
    },
  };
}

// A sign waits while the pointer or the keyboard is on its lab. A reader who asked for
// less motion sees every model at once, standing still. One who set very large text keeps
// the plain list, because lamps cannot grow with it.
export function lightSigns(slots) {
  if (slots.length === 0 || parseFloat(getComputedStyle(document.documentElement).fontSize) > 22) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const held = `:has(:focus-visible)${matchMedia("(hover: hover)").matches ? ", :hover" : ""}`;
  const lines = slots.map((slot) => [...slot.querySelectorAll("p")].map(lineOf));
  const needs = Math.max(...lines.flat().map((line) => line.needs)); // one size of lamp for all
  const signs = slots.map((slot, i) => {
    slot.classList.add("lit");
    slot.firstElementChild.classList.add("sr");
    const sign = makeSign(slot, lines[i], needs, still);
    const lab = slot.closest("details");
    lab.addEventListener("toggle", () => sign.open(lab.open));
    return sign;
  });
  if (still) return;
  const inSight = new Set();
  const watcher = new IntersectionObserver((entries) => {
    for (const {target, isIntersecting} of entries) inSight[isIntersecting ? "add" : "delete"](target);
    for (const [i, sign] of signs.entries()) if (inSight.has(sign.slot) && !sign.begun) sign.begun = setTimeout(sign.next, i * 160);
  }, {threshold: .6});
  for (const slot of slots) watcher.observe(slot);
  let turn = 0;
  setInterval(() => {
    if (document.hidden) return;
    for (let i = 0; i < signs.length; i++) {
      const sign = signs[turn++ % signs.length];
      if (sign.begun && inSight.has(sign.slot) && sign.rested() && !sign.slot.closest("details").matches(held)) return sign.next();
    }
  }, EVERY);
}
