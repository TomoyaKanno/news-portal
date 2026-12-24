// What each material is, how it moves, and the ink of its words on a given day.
const mix = (a, b, t) => "rgb(" + [0, 2, 4].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)).join(" ") + ")";
export const MATERIALS = [
  {id: "cloth", name: "Cloth", idea: "A woven cotton label. The wave is embroidered: its thread comes undone and curls up at the end, and in the swap the lower hem frays into a fringe that swings when the card stops.",
    motion: {"press": 290, "slide": 720, "hold": 440, "up": 640, "over": 1.003, "bounce": 0.004, "swing": 0.8, "gloss": 0, "core": "#cdbb98"}, ink: () => "#141a28"},
  {id: "wood", name: "Wood", idea: "A thin slip of hinoki, pale when new, honey and amber later. It lands with a dry knock, and its edge splinters along the grain.",
    motion: {"press": 230, "slide": 520, "hold": 440, "up": 380, "over": 1.004, "bounce": 0.02, "swing": 0.35, "gloss": 0.08, "knock": 0.5, "core": "#c79f70"}, ink: (d) => mix("141b29", "2a1c14", Math.min(45, d * .3) / 100)},
  {id: "cotton", name: "Cotton paper", idea: "Thick, soft rag paper with letterpress printing. The ink wears off, the grooves stay, and the torn edge opens into tufts.",
    motion: {"press": 290, "slide": 690, "hold": 440, "up": 640, "over": 1.003, "bounce": 0.004, "swing": 0.8, "gloss": 0, "core": "#B9A98A"}, ink: (d) => mix("18202f", "473f3a", Math.min(d, 400) / 800), shadow: (d) => `.45px .6px 0 rgb(255 255 255/${.7 - Math.min(d, 400) / 1000}),-.25px -.35px .3px rgb(40 34 40/.16)`},
  {id: "board", name: "Ticket board", idea: "The original ticket: layers of board glued together. With age they part at the edge, and the back in the lab’s color peeps out.",
    motion: {"press": 270, "slide": 620, "hold": 440, "up": 440, "over": 1.004, "bounce": 0.02, "swing": 0.6, "gloss": 0, "core": "#c3b293"}, ink: (d) => mix("181f2f", "40312a", Math.min(60, d * .17) / 100)},
  {id: "enamel", name: "Enamel", idea: "A destination plate from an old Japanese train. The glass chips at the rim down to blue-black, steel and, with time, rust.",
    motion: {"press": 260, "slide": 480, "hold": 440, "up": 400, "over": 1.002, "bounce": 0.02, "swing": 0.1, "gloss": 0.22, "knock": 0.6, "core": "#8A8580"}, ink: () => "#141a2b", shadow: () => ".35px .5px .4px rgb(70 58 40/.38)"},
  {id: "plastic", name: "Plastic", idea: "An old season ticket under clear film. It yellows like an old computer, and the film lifts and tears along the edge.",
    motion: {"press": 230, "slide": 520, "hold": 440, "up": 380, "over": 1.005, "bounce": 0.02, "swing": 0.25, "gloss": 0.3, "knock": 0.4, "core": "#e6d6b0"}, ink: () => "#18202f"},
  {id: "acrylic", name: "Acrylic", idea: "A frosted sheet whose cut edge glows. In full view it is calm; it lights up only while it moves.",
    motion: {"press": 280, "slide": 660, "hold": 440, "up": 480, "over": 1.003, "bounce": 0.008, "swing": 0.1, "gloss": 0.25, "core": "#eceff4"}, ink: () => "#18202f"}];
export const MIX = {"of": {"anthropic": "cloth", "openai": "wood", "google": "acrylic"}, "idea": "Cloth for Anthropic, wood for OpenAI, acrylic for Google. Change any tile below to try your own mix."};
