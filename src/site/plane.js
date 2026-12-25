// The day after a big model came out, a small plane pulls a banner across the front page,
// once. It flies between the tabs and the weather, covers neither, and takes no taps. The
// balloon on the end of the banner lets go under News and becomes the dot there.
const WORDS = "Happy Frontier Model Release Day";
const SPEED = 118; // of the page's pixels a second, and faster on a wide screen
const LONGEST = 8; // seconds
const [WIDE, ROPE] = [76, 30]; // the plane, and from its tail to the banner

// A high-wing plane with one propeller, seen from its left. It is drawn 120 wide.
const shape = (d) => new Path2D(d);
const BODY = shape("M5 25C6 21 11 19.5 18 19L30 17.5L41 8H67C74 9 79 13 85 15.5L116 19.5V24L84 31.5C74 35 62 36 50 36H18C10 36 6 32 5 28Z");
const FIN = shape("M95 18L107 2.5C108 1.5 109 1 110.5 1H116.5L117.5 21L100 19.5Z");
const STRIPE = shape("M5 25.5C30 23.5 80 25 116 20.5V24L84 31.5C60 29 30 28.5 5.2 29Z");
const GLASS = shape("M33.5 17.5L42.5 10.5H49V18H33.5ZM51.5 10.5H61.5V18H51.5ZM64 10.5H67C71 11.5 75 14 78 16.5L64 18Z");
const WING = shape("M35 6.5C36 3.5 41 2.5 47 3L76 6.2C77.5 6.6 77.5 8 76 8.2H38C35.5 8.2 34.6 7.6 35 6.5Z");
const TAIL = shape("M98 19.5C99 18 103 17.8 108 18L119 19.2C120 19.5 120 20.8 119 21H100C98 21 97.4 20.4 98 19.5Z");
const LEGS = shape("M19 35V42M57 34L62 42M52 8.5L56 32");

function plane(pen, paint, time) {
  const line = (path, width) => { pen.lineWidth = width; pen.stroke(path); };
  pen.lineCap = pen.lineJoin = "round";
  pen.strokeStyle = paint.line;
  line(LEGS, 2);
  pen.fillStyle = paint.line;
  for (const [x, r] of [[19, 4], [62, 4.6]]) { pen.beginPath(); pen.arc(x, 43, r, 0, 7); pen.fill(); }
  for (const [path, color] of [[FIN, paint.cloth], [BODY, paint.body]]) { line(path, 3); pen.fillStyle = color; pen.fill(path); }
  pen.fillStyle = paint.cloth; pen.fill(STRIPE);
  pen.fillStyle = paint.line; pen.fill(GLASS);
  for (const [path, color] of [[TAIL, paint.body], [WING, paint.body]]) { line(path, 3); pen.fillStyle = color; pen.fill(path); }
  pen.fillStyle = paint.line; pen.beginPath(); pen.ellipse(3.4, 26, 2.6, 3.4, 0, 0, 7); pen.fill();
  pen.globalAlpha = .4 + .15 * Math.sin(time * 70); // the propeller is a blur
  pen.beginPath(); pen.ellipse(2.4, 26, 1.5, 15, 0, 0, 7); pen.fill();
  pen.globalAlpha = 1;
}

// `dot` already has its place beside News, but is not seen yet. `land` shows it.
export async function fly(dot, land) {
  const root = document.documentElement;
  const scale = Math.min(1.5, parseFloat(getComputedStyle(root).fontSize) / 16);
  const font = `650 ${15 * scale}px Archivo, "Helvetica Neue", Arial, sans-serif`;
  await document.fonts.load(font).catch(() => {});

  const fine = Math.min(3, devicePixelRatio);
  const width = root.clientWidth;
  const place = (element) => { const box = element.getBoundingClientRect(); return {x: box.left + box.width / 2 + scrollX, y: box.top + box.height / 2 + scrollY}; };
  const news = place(dot);
  const lane = document.getElementById("sky").getBoundingClientRect().top + scrollY - 2; // along the upper edge of the weather
  const layer = Object.assign(document.createElement("div"), {className: "flight", innerHTML: `<span class="sr" role="status">${WORDS}</span>`});
  const canvas = Object.assign(document.createElement("canvas"), {width: Math.round(width * fine), height: Math.round((lane + 45 * scale) * fine)});
  Object.assign(canvas.style, {width: `${width}px`, height: `${canvas.height / fine}px`});
  layer.append(canvas);
  document.body.append(layer);
  const colors = getComputedStyle(layer);
  const paint = Object.fromEntries(["cloth", "words", "body", "line", "rope"].map((name) => [name, colors.getPropertyValue(`--${name}`).trim()]));
  const pen = canvas.getContext("2d");

  // The banner is written once, and then drawn in narrow strips that go up and down.
  const cloth = document.createElement("canvas");
  const ink = cloth.getContext("2d");
  ink.font = font;
  const high = 27 * scale;
  const long = Math.ceil(ink.measureText(WORDS).width + 40 * scale);
  Object.assign(cloth, {width: Math.ceil(long * fine), height: Math.ceil(high * fine)});
  ink.scale(fine, fine);
  ink.fillStyle = paint.cloth;
  ink.beginPath(); ink.moveTo(0, 0); ink.lineTo(long, 0); ink.lineTo(long - 10 * scale, high / 2); ink.lineTo(long, high); ink.lineTo(0, high); ink.fill();
  Object.assign(ink, {font, fillStyle: paint.words, textBaseline: "middle"});
  ink.fillText(WORDS, 13 * scale, high / 2 + scale);

  const [body, rope] = [WIDE * scale, ROPE * scale];
  const total = body + rope + long + 40 * scale;
  const speed = Math.max(SPEED * scale, (width + total) / LONGEST);
  const wave = (along, time) => Math.min(1, along / 90) * 2.6 * scale * Math.sin(along / 24 / scale - time * 6.5);
  const climb = (x) => (x - width / 2) * .016; // it goes up a little on its way
  let [start, free, landed] = [0, null, false];

  const draw = (now) => {
    start ||= now;
    const time = (now - start) / 1000;
    const nose = width - time * speed;
    const sway = 1.6 * Math.sin(time * 2.1);
    const height = (x) => lane + climb(x) + sway;
    pen.setTransform(fine, 0, 0, fine, 0, 0);
    pen.clearRect(0, 0, width, canvas.height / fine);

    // The rope, which ends in two lines to the pole of the banner.
    const [tail, front] = [nose + body * .97, nose + body + rope];
    const middle = height(front);
    const knot = [front - 11 * scale, middle];
    pen.strokeStyle = paint.rope;
    pen.lineCap = "round";
    pen.lineWidth = 1;
    pen.beginPath();
    pen.moveTo(tail, height(tail) - 1.5 * scale); pen.lineTo(...knot);
    pen.lineTo(front, middle - high / 2); pen.moveTo(...knot); pen.lineTo(front, middle + high / 2);
    pen.stroke();

    const strip = 1; // so fine that the edge looks smooth
    for (let along = 0; along < long; along += strip) {
      const x = front + along;
      if (x > width || x < -strip) continue;
      const y = height(x) + wave(along, time) - high / 2;
      const wide = Math.min(strip, long - along);
      pen.drawImage(cloth, along * fine, 0, wide * fine, cloth.height, x, y, wide + .4, high); // the bit more hides the seams
    }
    pen.lineWidth = 2 * scale;
    pen.beginPath(); pen.moveTo(front, middle - high / 2 - 1.5); pen.lineTo(front, middle + high / 2 + 1.5); pen.stroke();

    // The balloon hangs on the last corner of the banner until it is under News.
    const end = front + long;
    const corner = [end - scale, height(end) + wave(long, time) - high / 2 + 1];
    let [x, y] = [end + 13 * scale, corner[1] - 9 * scale + Math.sin(time * 5) * 1.5];
    if (!free && x <= news.x) free = {x, y, time};
    let string = 1;
    if (free) {
      const t = Math.min(1, (time - free.time) / 1.5);
      const up = t * t * (3 - 2 * t);
      x = free.x + (news.x - free.x) * up + Math.sin(t * 9.42) * 5 * (1 - t);
      y = free.y + (news.y - free.y) * up;
      string = 1 - t;
      if (t === 1 && !landed) { landed = true; land(); }
    }
    if (!landed) {
      pen.globalAlpha = string;
      pen.lineWidth = 1;
      pen.beginPath(); pen.moveTo(x, y + 4);
      if (free) pen.quadraticCurveTo(x - 3, y + 9, x + 1, y + 14); else pen.lineTo(...corner);
      pen.stroke();
      pen.globalAlpha = 1;
      pen.fillStyle = paint.cloth;
      pen.beginPath(); pen.arc(x, y, dot.offsetWidth / 2, 0, 7); pen.fill();
    }

    pen.save();
    pen.translate(nose, height(nose + body / 2) - 25 * body / 120);
    pen.rotate(.016 + .012 * Math.cos(time * 2.1));
    pen.scale(body / 120, body / 120);
    plane(pen, paint, time);
    pen.restore();

    if (end + 30 * scale > 0 || !landed) requestAnimationFrame(draw); else layer.remove();
  };
  requestAnimationFrame(draw);
}
