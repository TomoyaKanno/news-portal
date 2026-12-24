import {deal, total, MOTION} from "./rig.js";
import {MATERIALS, MIX} from "./materials.js";

const $ = (id) => document.getElementById(id), make = (tag, cls, to, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; to?.append(e); return e; };
const WEEKS = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 30, 34, 38, 43, 48, 52];
const LABS = [
  {id: "anthropic", lab: "Anthropic", next: "Next: after January", top: "Claude Opus 5.6", age: 2, hue: "#c8553d", cards: ["Claude Sonnet 5.6", "Claude Fable 5.2", "Claude Haiku 5.5"]},
  {id: "openai", lab: "OpenAI", next: "Next: no date yet", top: "GPT-6.3 Astra", age: 12, hue: "#2f7d6b", cards: ["GPT-6.2 Sol", "GPT-6.1 Terra", "GPT-6 Luna"]},
  {id: "google", lab: "Google", next: "Next: no date yet", top: "Gemini Helium", age: 5, hue: "#3b5fc0", cards: ["Gemini Neon", "Gemini Carbon", "Gemini 3.5 Flash-Lite"]}];
const about = Object.fromEntries(MATERIALS.map((m) => [m.id, m]));

// pictures: one file per material and lab, one record per card and week, fetched when they are first wanted
const files = {}, load = (m, lab) => files[m + lab] ??= fetch(`${m}-${lab}.json`).then((r) => { if (!r.ok) throw Error(r.status); return r.json(); }).then((rows) => { const map = {}; for (const r of rows) (map[r.name] ??= {})[r.week] = r; return map; }).catch((e) => { delete files[m + lab]; throw e; });
let step = 0;

const fill = (c, name, o) => {
  const r = o.map[name][WEEKS[step]], base = c.querySelector(".base"), gloss = c.querySelector(".gloss"), look = about[o.made]; c.dataset.name = name;
  if (base.src !== r.base) { base.src = r.base; if (look.motion.gloss) gloss.style.webkitMaskImage = gloss.style.maskImage = `url(${r.base})`; }
  for (const part of ["hem", "whole", "over"]) { const i = c.querySelector("." + part); i.hidden = !r[part]; if (r[part]) i.src = r[part]; else i.removeAttribute("src"); }
  const w = c.querySelector(".words"); w.style.color = look.ink(r.day); w.style.textShadow = look.shadow?.(r.day) ?? ""; c.querySelector(".days").textContent = r.day;
};
const card = (name, o, to) => {
  const c = make("div", "card"), img = (cls) => { const i = make("img", cls, c); i.alt = ""; i.decoding = "sync"; return i; };
  img("hem"); img("base"); img("whole"); make("b", "", make("i", "gloss", c)); const w = make("div", "words", c); make("span", "name", w, name); make("span", "days", w); img("over"); fill(c, name, o); to.append(c); return c;
};

const trays = LABS.map((l) => {
  const box = make("div", "", $("tiles")), t = make("div", "tile", box); t.tabIndex = 0; t.setAttribute("role", "button"); t.setAttribute("aria-label", l.lab + ": swap the card");
  const h = make("div", "h", t); make("span", "", h, l.lab); make("span", "", h, l.next); const n = make("div", "n", t); make("span", "", n, l.top); const age = make("span", "", n, l.age), w = make("div", "well", t); make("i", "plate", w);
  const o = {l, age, w, at: 0, busy: false, stack: make("div", "stack", w), deep: make("i", "deep", w)}; t.onclick = () => next(o); t.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); next(o); } };
  const label = make("label", "made", box, "Material "), s = o.select = make("select", "", label); s.id = "made-" + l.id; for (const m of MATERIALS) make("option", "", s, m.name).value = m.id; s.onchange = () => { dress(o, s.value).then(mark); };
  const g = make("div", "", $("nine")); make("h3", "", g, l.lab); o.rows = l.cards.map((name) => { const v = make("div", "well", g); make("i", "plate", v); const s = make("div", "stack", v); make("i", "deep", v); return {name, w: v, s}; }); return o; });

// a tile gets a material: its card, its three cards below, its way of moving
const dress = async (o, id) => {
  o.want = id; o.select.value = id; let map; try { map = await load(id, o.l.id); } catch { $("idea").textContent = "These cards could not be loaded. Choose the material again to retry."; return; } if (o.want !== id) return;
  o.stack.getAnimations({subtree: true}).forEach((a) => a.cancel()); clearTimeout(o.timer); o.busy = false; o.made = id; o.map = map; const core = about[id].motion.core ?? "#b9a98a";
  o.w.style.setProperty("--core", core); o.stack.replaceChildren(); card(o.l.cards[o.at], o, o.stack); for (const r of o.rows) { r.w.style.setProperty("--core", core); r.s.replaceChildren(); card(r.name, o, r.s); }
};
const PRESETS = [{id: "mix", name: "One per lab", idea: MIX.idea, of: MIX.of}, ...MATERIALS.map((m) => ({id: m.id, name: m.name, idea: m.idea, of: Object.fromEntries(LABS.map((l) => [l.id, m.id]))}))];
const mark = () => { const p = PRESETS.find((p) => trays.every((o) => o.want === p.of[o.l.id])); for (const b of $("pick").children) b.setAttribute("aria-pressed", b.dataset.id === p?.id); $("idea").textContent = p ? p.idea : trays.map((o) => `${o.l.lab}: ${about[o.want].name.toLowerCase()}`).join(", ") + "."; };
const choose = (p) => { const all = trays.map((o) => dress(o, p.of[o.l.id])); mark(); return Promise.all(all); };
for (const p of PRESETS) { const b = make("button", "", $("pick"), p.name); b.dataset.id = p.id; b.onclick = () => choose(p); }

const still = matchMedia("(prefers-reduced-motion:reduce)").matches; let pace = 1, on = !still, k = 0, timer;
const next = (o) => {
  if (o.busy || !o.map) return; o.at = (o.at + 1) % 3; const c = card(o.l.cards[o.at], o, o.stack); if (still) return o.stack.replaceChildren(c); o.busy = true;
  const m = {...MOTION, ...about[o.made].motion}, list = deal(o.stack, o.deep, c, m, pace);
  o.timer = setTimeout(() => { for (const a of list) a.cancel(); o.stack.replaceChildren(c); o.busy = false; }, total(m) * pace + 20);
};
const run = () => { clearInterval(timer); $("go").textContent = on ? "Pause" : "Play"; if (on) timer = setInterval(() => { if (!document.hidden) next(trays[k++ % 3]); }, pace > 1 ? 3400 : 2000); };
$("go").onclick = () => { on = !on; run(); };
$("slow").onclick = () => { pace = pace === 1 ? 4 : 1; $("slow").setAttribute("aria-pressed", pace > 1); run(); };

const when = (w) => w === 0 ? "Today" : w === 52 ? "In a year" : `In ${w} weeks`;
const age = () => {
  $("when").textContent = when(WEEKS[step]); $("week").setAttribute("aria-valuetext", when(WEEKS[step])); $("week").value = step;
  for (const o of trays) { o.age.textContent = o.l.age + 7 * WEEKS[step]; if (!o.map) continue; for (const c of o.stack.children) fill(c, c.dataset.name, o); for (const r of o.rows) fill(r.s.firstChild, r.name, o); }
};
let going; const stop = () => { clearInterval(going); going = 0; $("pass").textContent = step ? "Back to today" : "Let a year pass"; };
$("week").oninput = (e) => { step = +e.target.value; stop(); age(); };
$("pass").onclick = () => { if (going) return stop(); if (step) { step = 0; age(); return stop(); } $("pass").textContent = "Stop"; going = setInterval(() => { step++; age(); if (step === WEEKS.length - 1) stop(); }, 600); };

choose(PRESETS[0]).then(run);
