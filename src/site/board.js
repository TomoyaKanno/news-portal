// The boards on the front page, like the ones that hang over a platform: a metal frame with
// the journal's name printed on it, five rows of lamps behind glass, and a small window that
// says how new the newest paper is.
import {LEFT, SPACE, STEPS, at, calm, columnsOf, hang, lampSize, lampsWide} from "./sign.js";

const LAMP = 1.67; // the width of a lamp, in the page's pixels
export const ROOM = 155; // lamps for a headline on the narrowest phone, about 27 letters
const [ROW, WINDOW] = [15, 12]; // rows of lamps from one headline to the next, and in the small window
const rolled = (step, from, rows) => Math.floor(Math.max(0, Math.min(rows * 2, step - from)) / 2); // rows gone up by now

// A row for each paper, with the longest headline that fits. They roll in one after the
// other when the board comes into sight, and then nothing moves.
const rows = (papers) => (across) => {
  const home = LEFT + columnsOf([[String(papers.length), "green"]]).length - 1 + SPACE;
  const items = papers.map(({line, short}, i) => [columnsOf([[String(i + 1), "green"]]), columnsOf([[lampsWide(line) <= across - home - LEFT ? line : short, "amber"]])]);
  return {
    rows: items.length * ROW + 2, steps: [Infinity], ends: 6 * items.length + 2 * ROW,
    draw: (_, step) => items.flatMap(([number, words], i) => {
      const row = 4 + i * ROW;
      const within = {top: row - 2, bottom: row + 10};
      const now = row + ROW - rolled(step, 6 * i, ROW);
      return [at(number, LEFT, now, within), at(words, home, now, within)];
    }),
  };
};

// What is new says so, and shows its date for a moment. What is not shows its date alone.
const [ROUND, DATE] = [8 * STEPS, 2.5 * STEPS];
const age = ({fresh, date}) => (across) => {
  const words = (text, color, row) => at(columnsOf([[text, color]]), Math.round((across - lampsWide(text)) / 2), row);
  if (!fresh) return {rows: WINDOW, steps: [Infinity], ends: 0, draw: () => [words(date, "soft", 2)]};
  return {
    rows: WINDOW, steps: [ROUND + 2 * WINDOW],
    draw(_, step) {
      const [away, back] = [rolled(step, ROUND - DATE, WINDOW), rolled(step, ROUND, WINDOW)];
      return [
        ...(away < WINDOW ? [words(fresh, "green", 2 - away)] : []),
        ...(away > 0 && back < WINDOW ? [words(date, "soft", 2 + WINDOW - away - back)] : []),
        ...(back > 0 ? [words(fresh, "green", 2 + WINDOW - back)] : []),
      ];
    },
  };
};

const glass = () => Object.assign(document.createElement("span"), {className: "sign"});

// Puts lamps over the list and the date in `board`. Both stay there as text.
export function light(board, papers, when) {
  const [list, date] = [board.querySelector(".rows"), board.querySelector(".age")];
  const [large, small] = [glass(), glass()];
  small.style.width = `${(Math.max(...[when.fresh ?? when.date, when.date].map(lampsWide)) + 2 * LEFT) * lampSize(LAMP)}px`;
  for (const [place, sign] of [[list, large], [date, small]]) {
    place.firstElementChild.classList.add("sr");
    place.classList.add("lit");
    place.append(sign);
  }
  hang(large, rows(papers), {size: LAMP, still: calm()});
  hang(small, age(when), {size: LAMP, still: calm(), together: true});
}
