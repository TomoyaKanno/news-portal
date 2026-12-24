// At rest the card is a little larger than its window (rx, ry), so the frame covers its edges; words keep their shape.
// One transition: the stack is pressed in, the next card slides down in front of it, a short rest in the depth (all edges in view), then it springs back up.
export const MOTION = {press: 270, slide: 620, hold: 420, up: 430, sx: .945, sy: .79, over: 1.012, rx: 1.008, ry: 1.07, bounce: .03, swing: .5, gloss: 0, knock: 0};
export const total = (m) => m.press + m.slide - 40 + m.hold + m.up;
export function deal(stack, deep, card, motion, pace = 1) {
  const m = {...MOTION, ...motion}, all = total(m), at = (ms) => ms / all, held = m.press + m.slide - 40 + m.hold, sunk = `translateY(-1px) scale(${m.sx},${m.sy})`, d = {duration: all * pace, fill: "both"}, list = [];
  const push = (el, frames, o = d) => list.push(el.animate(frames, o));
  const rest = `scale(${m.rx},${m.ry})`, by = (f) => `scale(${m.rx * f},${m.ry * f})`;
  push(stack, [{transform: rest, easing: "cubic-bezier(.4,0,.3,1)"}, {transform: sunk, offset: at(m.press)}, {transform: sunk, offset: at(held), easing: "cubic-bezier(.3,0,.4,1)"}, {transform: by(m.over), offset: at(held + m.up * .46)}, {transform: rest}]);
  const k = m.sx / m.sy, kr = `scaleY(${m.rx / m.ry})`; for (const w of stack.querySelectorAll(".words")) push(w, [{transform: kr, easing: "cubic-bezier(.4,0,.3,1)"}, {transform: `scaleY(${k})`, offset: at(m.press)}, {transform: `scaleY(${k})`, offset: at(held), easing: "cubic-bezier(.3,0,.4,1)"}, {transform: kr, offset: at(held + m.up * .46)}, {transform: kr}]);
  for (const c of stack.children) if (c !== card && card.isConnected) for (const w of c.querySelectorAll(".words")) push(w, [{opacity: 1}, {opacity: 1, offset: at(m.press + m.slide * .28)}, {opacity: 0, offset: at(m.press + m.slide * .5)}, {opacity: 0}]);   // covered words do not shine through
  for (const c of stack.children) if (c !== card && card.isConnected) push(c, [{opacity: 1}, {opacity: 1, offset: at(held + m.up * .2)}, {opacity: 0, offset: at(held + m.up * .3)}, {opacity: 0}]);
  push(deep, [{opacity: 0}, {opacity: 1, offset: at(m.press)}, {opacity: 1, offset: at(held)}, {opacity: 0, offset: at(held + m.up * .46)}, {opacity: 0}]);
  // the card peeks in at the top, sweeps across in plain sight and settles: its lower edge is what one looks at
  const s = {duration: m.slide * pace, delay: (m.press - 40) * pace, fill: "both"};
  push(card, [{transform: `translateY(-128%) rotate(${m.swing}deg)`, easing: "cubic-bezier(.42,.12,.38,1)"}, {transform: `translateY(${m.bounce * 100}%) rotate(0deg)`, offset: .82, easing: "ease-out"}, {transform: "none"}], s);
  // what lies behind the stack at rest closes nicks and slits; in the depth it is gone and the damage opens
  const land = m.press - 40 + m.slide * .78;
  push(stack.parentElement.querySelector(".plate"), [{opacity: 1}, {opacity: 0, offset: at(m.press * .5)}, {opacity: 0, offset: at(held + m.up * .25)}, {opacity: 1, offset: at(held + m.up * .46)}, {opacity: 1}]);
  // in full view a card is whole: its sound face lies over the worn one and gives way while the frame still covers the edge
  for (const w of stack.querySelectorAll(".whole")) push(w, w.parentElement === card ? [{opacity: 0}, {opacity: 0, offset: at(held + m.up * .27)}, {opacity: 1, offset: at(held + m.up * .37)}, {opacity: 1}] : [{opacity: 1}, {opacity: 1, offset: at(m.press * .2)}, {opacity: 0, offset: at(m.press * .4)}, {opacity: 0}]);
  // loose threads come late: folded back while the card moves, thrown forward when it stops
  for (const h of card.querySelectorAll(".hem")) push(h, [{transform: "scaleY(.45) skewX(-7deg)"}, {transform: "scaleY(.5) skewX(-7deg)", offset: at(land)}, {transform: "scaleY(1.32) skewX(5deg)", offset: at(land + 120)}, {transform: "scaleY(.88) skewX(-3deg)", offset: at(land + 240)}, {transform: "scaleY(1.05) skewX(1deg)", offset: at(land + 350)}, {transform: "none", offset: at(Math.min(land + 450, all - 1))}, {transform: "none"}]);
  if (m.knock) push(stack.closest(".tile") ?? stack.parentElement, [{transform: "none"}, {transform: "none", offset: at(land)}, {transform: `translateY(${m.knock}px)`, offset: at(land + 40)}, {transform: "none", offset: at(land + 130)}, {transform: "none"}]);
  if (m.gloss) for (const g of stack.querySelectorAll(".gloss")) { push(g, [{opacity: 0}, {opacity: m.gloss, offset: at(m.press)}, {opacity: m.gloss, offset: at(held)}, {opacity: 0}]); push(g.firstElementChild, [{transform: "translateX(-60%)"}, {transform: "translateX(45%)"}]); }
  return list;
}
