// The other models of a lab, as cards. They look alike on purpose, so that they read
// like a list. A model's first ten days and the time after ninety are the exceptions.
export const ageOf = (days) => (days <= 10 ? "new" : days > 90 ? "old" : "standard");

const REST = 6000; // everything lies still for this long between two rounds
const APART = 140; // from one lab to the next within a round
const SWAP = 720;

// The cards of one lab in a pile. The one on top sinks a little, and the next one
// comes down over it from above.
function makePile(pile) {
  const lab = pile.closest("details");
  const cards = [...pile.children];
  let top = 0;
  let moving = [];
  const settle = () => {
    for (const move of moving) move.cancel();
    moving = [];
    cards.forEach((card, i) => {
      card.classList.remove("coming");
      card.classList.toggle("showing", i === top);
    });
  };
  // An open lab has all its cards side by side.
  const fold = () => {
    settle();
    pile.classList.toggle("pile", !lab.open);
  };
  lab.addEventListener("toggle", fold);
  fold();
  return {
    pile, lab, turns: cards.length > 1,
    arrive: () => cards[top].classList.add("arrived"),
    next() {
      const under = cards[top];
      top = (top + 1) % cards.length;
      const over = cards[top];
      over.classList.remove("arrived");
      over.classList.add("coming");
      moving = [
        under.animate([{transform: "none", easing: "ease-out"}, {transform: "scale(.97)", offset: .25}, {transform: "scale(.97)"}], SWAP),
        over.animate([{transform: "translateY(-106%) scale(.97)", easing: "cubic-bezier(.4, .2, .2, 1)"}, {transform: "translateY(0) scale(.97)", offset: .7, easing: "ease-in-out"}, {transform: "none"}], SWAP),
      ];
      moving[1].onfinish = () => {
        settle();
        over.classList.add("arrived"); // a new card glints once when it has landed
      };
    },
  };
}

// One short round, then a long rest: no card moves while somebody reads. The cards wait
// while the pointer or the keyboard is on their lab. A reader who asked for less motion
// keeps the list, with every card in sight.
export function pileCards(piles) {
  if (piles.length === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const held = `[open], :has(:focus-visible)${matchMedia("(hover: hover)").matches ? ", :hover" : ""}`;
  const labs = piles.map(makePile);
  const inSight = new Set();
  const watcher = new IntersectionObserver((entries) => {
    for (const {target, isIntersecting} of entries) {
      inSight[isIntersecting ? "add" : "delete"](target);
      if (isIntersecting) labs.find(({pile}) => pile === target).arrive();
    }
  }, {threshold: .6});
  for (const pile of piles) watcher.observe(pile);
  setInterval(() => {
    if (document.hidden) return;
    const ready = labs.filter(({pile, lab, turns}) => turns && inSight.has(pile) && !lab.matches(held));
    ready.forEach(({next}, i) => setTimeout(next, i * APART));
  }, REST);
}
