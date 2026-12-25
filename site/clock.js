"use strict";
/* Реконструкция ТВ-часов с шариками. Всё рисуется кодом в координатах 960×720. */
const W = 960, H = 720;
const canvas = document.getElementById("screen");
const ctx = canvas.getContext("2d");

const FONT = {
  0:"111101101101111", 1:"110010010010111", 2:"111001111100111", 3:"111001111001111",
  4:"101101111001001", 5:"111100111001111", 6:"111100111101111", 7:"111001001001001",
  8:"111101111101111", 9:"111101111001111"
};
/* x, y — центр левой верхней точки; dx, dy — шаг; r — радиус (сняты с оригинала) */
const SLOTS = [
  {x:262.5,y:198,  dx:12.5,dy:12.4,r:5.6,  kind:"hh"},
  {x:309,  y:198,  dx:12.5,dy:12.4,r:5.6,  kind:"hh"},
  {x:370,  y:201,  dx:22,  dy:21.6,r:10.4, kind:"mm"},
  {x:449,  y:201,  dx:22,  dy:21.6,r:10.4, kind:"mm"},
  {x:547,  y:205,  dx:39.5,dy:37.8,r:17.6, kind:"ss"},
  {x:687,  y:215,  dx:63.5,dy:63.5,r:28.5, kind:"ss"}
];

function dots(slot, d) {
  const s = SLOTS[slot], out = [];
  [...FONT[d]].forEach((v, i) => {
    if (v === "1") out.push({x: s.x + (i % 3) * s.dx, y: s.y + (i / 3 | 0) * s.dy});
  });
  return out;
}

/* Пары «откуда → куда»: шарики катятся к ближайшим местам, лишние сливаются или делятся. */
const cache = new Map();
function pairs(slot, a, b) {
  const key = slot + ":" + a + b;
  if (cache.has(key)) return cache.get(key);
  const A = dots(slot, a), B = dots(slot, b);
  const flip = A.length > B.length, S = flip ? B : A, L = flip ? A : B;
  const all = [];
  S.forEach((p, i) => L.forEach((q, j) => all.push([Math.hypot(p.x - q.x, p.y - q.y), i, j])));
  all.sort((m, n) => m[0] - n[0]);
  const usedS = new Set(), match = new Map();
  for (const [, i, j] of all)
    if (!usedS.has(i) && !match.has(j)) { usedS.add(i); match.set(j, i); }
  for (const [, i, j] of all) if (!match.has(j)) match.set(j, i);
  const res = L.map((q, j) => {
    const p = S[match.get(j)];
    return flip ? [q, p] : [p, q];
  });
  cache.set(key, res);
  return res;
}

/* Время на экране: переход к следующей секунде идёт с -0,50 до -0,06 с и заканчивается до тика. */
const START = .50, END = .06;
const ease = t => t * t * (3 - 2 * t);
const two = n => String(n).padStart(2, "0");
function digits(ms) {
  const d = new Date(ms);
  return two(d.getHours()) + two(d.getMinutes()) + two(d.getSeconds());
}
function balls(now) {
  const sec = Math.floor(now / 1000) * 1000, frac = (now - sec) / 1000;
  const cur = digits(sec), next = digits(sec + 1000);
  const t = ease(Math.min(1, Math.max(0, (frac - (1 - START)) / (START - END))));
  const out = [];
  SLOTS.forEach((s, i) => {
    for (const [p, q] of pairs(i, cur[i], next[i]))
      out.push({x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, r: s.r, kind: s.kind, slot: i});
  });
  return out;
}

/* ---------- отрисовка ---------- */
let scale = 1, sprite, bg;
const shade = document.createElement("canvas"), sctx = shade.getContext("2d");

function makeSprite(size) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d"), R = size / 2;
  g.beginPath(); g.arc(R, R, R - 1, 0, 7); g.clip();
  const grad = (x0, y0, r0, x1, y1, r1, stops) => {
    const gr = g.createRadialGradient(x0*R, y0*R, r0*R, x1*R, y1*R, r1*R);
    stops.forEach(s => gr.addColorStop(...s));
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
  };
  grad(.85,.72,0, 1,1,1.05, [[0,"#e6e3e5"],[.45,"#a9a6aa"],[.78,"#67646b"],[1,"#28262c"]]);
  grad(1,1.75,0, 1,1.75,1.25, [[0,"rgba(25,22,28,.85)"],[1,"rgba(25,22,28,0)"]]);
  grad(.78,.62,0, .78,.62,.55, [[0,"#fff"],[.3,"rgba(255,255,255,.9)"],[1,"rgba(255,255,255,0)"]]);
  grad(1.18,1.72,0, 1.18,1.72,.4, [[0,"rgba(225,220,228,.5)"],[1,"rgba(225,220,228,0)"]]);
  return c;
}

function makeBackground() {
  const c = document.createElement("canvas"); c.width = canvas.width; c.height = canvas.height;
  const g = c.getContext("2d"); g.scale(scale, scale);
  g.fillStyle = "#fcf9fa"; g.fillRect(0, 0, W, H);
  const l = g.createLinearGradient(0, 0, 190, 0);
  l.addColorStop(0, "#f8f8fb"); l.addColorStop(.35, "#eef4fd"); l.addColorStop(1, "rgba(252,249,250,0)");
  g.fillStyle = l; g.fillRect(0, 0, 190, H);
  return c;
}

function resize() {
  const box = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(box.width * dpr));
  canvas.height = Math.max(1, Math.round(box.height * dpr));
  scale = canvas.width / W;
  shade.width = canvas.width; shade.height = canvas.height;
  sprite = makeSprite(Math.max(64, Math.ceil(64 * scale)));
  bg = makeBackground();
}

/* Высота шарика над «полом» — плавная функция места, поэтому тени едут без скачков. */
const height = b => .5 + .5 * Math.sin(b.x * .047 + b.slot * 1.7) * Math.cos(b.y * .031 + b.x * .011);

function drawShadows(list) {
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.clearRect(0, 0, shade.width, shade.height);
  sctx.setTransform(scale, 0, 0, scale, 0, 0);
  sctx.fillStyle = "#6f6678";
  for (const b of list) {
    if (b.kind === "hh") continue;
    const h = height(b), far = b.kind === "mm" ? 40 + 80 * h : 35 + 205 * h;
    const x = b.x - far * .78 + (b.y - 300) * .12, y = b.y + far * .88;
    sctx.beginPath();
    sctx.ellipse(x, y, b.r * (1.45 + .55 * h), b.r * (.62 + .45 * h), -.55, 0, 7);
    sctx.fill();
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = .2;
  if ("filter" in ctx) ctx.filter = `blur(${1.6 * scale}px)`;
  ctx.drawImage(shade, 0, 0);
  ctx.restore();
}

function draw(now) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bg, 0, 0);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const list = balls(now);
  drawShadows(list);

  ctx.fillStyle = "rgba(190,255,222,.22)";           // свечение под минутами
  for (const b of list) if (b.kind === "mm") ctx.fillRect(b.x - 13, b.y - 13, 26, 26);

  ctx.fillStyle = "#242026";                       // двоеточие
  for (const y of [210, 234]) { ctx.beginPath(); ctx.arc(350, y, 5.6, 0, 7); ctx.fill(); }

  for (const b of list) {
    if (b.kind === "ss") ctx.drawImage(sprite, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    else {
      ctx.fillStyle = b.kind === "mm" ? "#2d7a59" : "#242026";
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
    }
  }
}

addEventListener("resize", resize);
resize();
(function frame() { draw(Date.now()); requestAnimationFrame(frame); })();

/* ---------- звук: ровно 60,000 с по кругу, привязан к секундам часов ---------- */
const button = document.getElementById("sound");
let ac, buffer, source, startedAt, startedOffset, starting = false;

const delay = () => (ac.outputLatency || ac.baseLatency || 0);
const wanted = at => (((Date.now() / 1000 + (at - ac.currentTime) + delay()) % 60) + 60) % 60;

function play() {
  if (!buffer || ac.state !== "running") return;
  if (source) source.stop();
  source = ac.createBufferSource();
  source.buffer = buffer; source.loop = true; source.loopStart = 0; source.loopEnd = 60;
  const gain = ac.createGain(), when = ac.currentTime + .08;
  gain.gain.setValueAtTime(0, when);
  gain.gain.linearRampToValueAtTime(1, when + .02);
  source.connect(gain).connect(ac.destination);
  startedAt = when; startedOffset = wanted(when);
  source.start(when, startedOffset);
}

/* Часы устройства и звуковой карты слегка расходятся — поправляем. */
setInterval(() => {
  if (!source || ac.state !== "running" || ac.currentTime < startedAt) return;
  const is = (startedOffset + ac.currentTime - startedAt) % 60;
  let diff = Math.abs(is - wanted(ac.currentTime));
  diff = Math.min(diff, 60 - diff);
  if (diff > .06) play();
}, 2000);

async function enableSound() {
  if (starting) return;
  starting = true;
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      ac.onstatechange = () => { button.hidden = ac.state === "running" && !!buffer; };
    }
    const resumed = ac.resume();
    if (!buffer) {
      button.textContent = "Загрузка…";
      const res = await fetch("minute.flac");
      if (!res.ok) throw new Error(res.status);
      buffer = await ac.decodeAudioData(await res.arrayBuffer());
    }
    await resumed;
    play();
    button.hidden = true;
  } catch (e) {
    console.error(e);
    button.hidden = false;
    button.textContent = "Не вышло — нажмите ещё раз";
  } finally { starting = false; }
}
button.addEventListener("click", enableSound);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && source) ac.resume().then(play);
});
canvas.addEventListener("dblclick", () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.();
});
