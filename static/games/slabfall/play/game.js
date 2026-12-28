"use strict";
(function(){
// tabla si cele trei mutari (scris de unelte/date.js)
var DATE={"id":[0,0,1,2,0,0,0,3,0,0,4,4,4,5,5,5,0,0,0,6,4,5,5,5,7,7,8,6,4,0,9,0,10,11,12,13,0,9,9,9,14,15,16,17,17,17,0,0,18,19,20,21,21,0,0,22,18,19,20,0,21,22,22,22],"co":[0,0,1,2,0,0,0,3,0,0,4,4,4,5,5,5,0,0,0,6,4,5,5,5,1,1,2,6,4,0,3,0,4,5,6,1,0,3,3,3,2,3,4,5,5,5,0,0,6,1,2,3,3,0,0,4,6,1,2,0,3,4,4,4],"tray":[1,5,4],"moves":[{"n":"i2","o":0,"r":5,"q":6},{"n":"sq2","o":2,"r":2,"q":0},{"n":"t4","o":2,"r":4,"q":4}]};

var FONT_DATA="fira.woff";
var ICON_DATA="icon.jpg";
var AD={boot:function(a){if(!window.IntersectionObserver){a.run(true);return}new IntersectionObserver(function(e){a.run(e[e.length-1].isIntersecting)}).observe(document.getElementById('c'))},store:function(){init()},end:function(){}};
var N = 8;
var DRAWN = {
dot: ['1'], i2: ['11'], i3: ['111'], i4: ['1111'], i5: ['11111'], sq2: ['11', '11'], r23: ['111', '111'],
l3: ['10', '11'], l4: ['10', '10', '11'], j4: ['01', '01', '11'], l5: ['100', '100', '111'],
t4: ['111', '010'], s4: ['011', '110'], z4: ['110', '011']
};
function norm(c) {
var mr = Math.min.apply(0, c.map(function (x) { return x[0]; })), mq = Math.min.apply(0, c.map(function (x) { return x[1]; }));
return c.map(function (x) { return [x[0] - mr, x[1] - mq]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
}
var SHAPES = {};
for (var k in DRAWN) {
var c = [];
DRAWN[k].forEach(function (s, r) { s.split('').forEach(function (v, q) { if (v === '1') c.push([r, q]); }); });
c = norm(c);
SHAPES[k] = [];
for (var o = 0; o < 4; o++) { SHAPES[k].push(c); c = norm(c.map(function (x) { return [x[1], -x[0]]; })); }
}
function copy(s) { return { id: s.id.slice(), co: s.co.slice() }; }
function fits(s, c, r, q) {
for (var i = 0; i < c.length; i++) {
var y = r + c[i][0], x = q + c[i][1];
if (y < 0 || x < 0 || y >= N || x >= N || s.id[y * N + x]) return false;
}
return true;
}
function restRow(s, c, r, q) {
if (!fits(s, c, r, q)) return -1;
while (fits(s, c, r + 1, q)) r++;
return r;
}
function relabel(s) {
var lab = new Uint8Array(64), k = 0;
for (var i = 0; i < 64; i++) if (s.id[i] && !lab[i]) {
lab[i] = ++k; var st = [i];
while (st.length) {
var x = st.pop(), q = x % 8, v = s.id[x];
[x >= 8 ? x - 8 : -1, x < 56 ? x + 8 : -1, q ? x - 1 : -1, q < 7 ? x + 1 : -1].forEach(function (y) {
if (y >= 0 && s.id[y] === v && !lab[y]) { lab[y] = k; st.push(y); }
});
}
}
s.id = lab;
}
function settle(s) {
var mv = new Int8Array(64);
for (;;) {
var sup = new Uint8Array(256), more = true, moved = false, i;
for (i = 56; i < 64; i++) if (s.id[i]) sup[s.id[i]] = 1;
while (more) {
more = false;
for (i = 0; i < 56; i++) { var a = s.id[i], b = s.id[i + 8]; if (a && b && a !== b && !sup[a] && sup[b]) { sup[a] = 1; more = true; } }
}
for (i = 63; i >= 0; i--) if (s.id[i] && !sup[s.id[i]]) {
var j = i + 8; s.id[j] = s.id[i]; s.co[j] = s.co[i]; s.id[i] = s.co[i] = 0; mv[j] = mv[i] + 1; mv[i] = 0; moved = true;
}
if (!moved) return mv;
}
}
function fullLines(s) {
var rows = [], cols = [];
for (var a = 0; a < 8; a++) {
var r = true, c = true;
for (var b = 0; b < 8; b++) { if (!s.id[a * 8 + b]) r = false; if (!s.id[b * 8 + a]) c = false; }
if (r) rows.push(a); if (c) cols.push(a);
}
return { rows: rows, cols: cols };
}
function play(s0, cells, r, q, color) {
var s = copy(s0), id = 1;
while (s.id.indexOf(id) >= 0) id++;
cells.forEach(function (x) { var i = (r + x[0]) * 8 + q + x[1]; s.id[i] = id; s.co[i] = color; });
var placed = copy(s), steps = [];
for (;;) {
var f = fullLines(s);
if (!f.rows.length && !f.cols.length) return { state: s, placed: placed, steps: steps };
var removed = [];
for (var i = 0; i < 64; i++) if (f.rows.indexOf(i >> 3) >= 0 || f.cols.indexOf(i & 7) >= 0) { removed.push([i, s.co[i]]); }
removed.forEach(function (x) { s.id[x[0]] = s.co[x[0]] = 0; });
relabel(s);
var mid = copy(s), fell = settle(s);
steps.push({ rows: f.rows, cols: f.cols, removed: removed, mid: mid, after: copy(s), fell: fell });
}
}
var SND = (function () {
var ac = null, out = null, noise = null, off = { hidden: false, host: false };
function level() { if (out) out.gain.value = off.hidden || off.host ? 0 : 0.8; }
function unlock() {
var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
if (!ac) {
ac = new C();
var comp = ac.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 6; comp.connect(ac.destination);
out = ac.createGain(); out.connect(comp); level();
noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
var d = noise.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
if (ac.state !== 'running' && !off.hidden) ac.resume();
}
function env(g, t, vol, a, dur) {
g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}
function tone(type, f0, f1, dur, vol, at, a) {
if (!ac) return;
var t = ac.currentTime + (at || 0), o = ac.createOscillator(), g = ac.createGain();
o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
env(g, t, vol, a || 0.006, dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
}
function hiss(type, f0, f1, dur, vol, at, q, a) {
if (!ac) return;
var t = ac.currentTime + (at || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q || 1;
f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
env(g, t, vol, a || 0.004, dur); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
var BASE = 523.25, PENTA = [1, 1.125, 1.25, 1.5, 1.6667, 2, 2.25, 2.5, 3, 3.333, 4];
function bell(n, at, vol) { var f = BASE * PENTA[Math.min(n, PENTA.length - 1)]; tone('sine', f, f, 0.45, vol, at); tone('triangle', f * 2.01, f * 2, 0.2, vol * 0.35, at); }
return {
unlock: unlock,
mute: function (why, v) { off[why] = v; level(); if (ac && why === 'hidden') { v ? ac.suspend() : ac.resume(); } },
pick: function () { tone('sine', 320, 660, 0.12, 0.3); hiss('highpass', 3000, 5000, 0.05, 0.12); },
tick: function () { tone('triangle', 900, 700, 0.045, 0.1); },
drop: function () { tone('sine', 190, 55, 0.22, 0.6); hiss('lowpass', 1400, 200, 0.14, 0.35); },
land: function (w) { tone('sine', 140, 45, 0.26, 0.35 + 0.3 * w); hiss('lowpass', 900, 120, 0.2, 0.25 + 0.2 * w); },
fall: function () { hiss('bandpass', 1500, 300, 0.3, 0.12, 0, 2, 0.08); },
crack: function (step, lines) {
hiss('highpass', 2500, 6500, 0.22, 0.28);
hiss('bandpass', 700 + step * 250, 2500 + step * 500, 0.28, 0.3, 0, 3);
for (var i = 0; i < 3 + Math.min(lines, 2); i++) bell(step + i * 2, i * 0.045, 0.22);
tone('sine', 110 + step * 8, 40, 0.35 + step * 0.05, 0.4 + step * 0.08);
if (step >= 2) tone('sawtooth', 110 * PENTA[step], 220 * PENTA[step], 0.3, 0.07, 0.02, 0.1);
},
rise: function (step) { tone('triangle', 300 * PENTA[step], 600 * PENTA[step], 0.25, 0.14, 0, 0.12); },
boom: function () { tone('sine', 120, 28, 1.1, 0.9); hiss('lowpass', 3000, 80, 0.9, 0.5); hiss('highpass', 4000, 9000, 0.8, 0.2, 0.05); },
fanfare: function () {
var n = [0, 2, 3, 5, 3, 5, 7, 8];
for (var i = 0; i < n.length; i++) { bell(n[i], i * 0.1, 0.28); tone('square', BASE / 2 * PENTA[n[i]], 0, 0.16, 0.05, i * 0.1); }
[1, 1.25, 1.5, 2].forEach(function (m) { tone('sawtooth', BASE * m, 0, 1.3, 0.05, 0.85, 0.05); tone('sine', BASE * m, 0, 1.5, 0.12, 0.85); });
for (var j = 0; j < 14; j++) tone('sine', 2000 + Math.random() * 3000, 0, 0.12, 0.07, 0.9 + j * 0.09);
},
oops: function () { tone('triangle', 330, 200, 0.18, 0.28); tone('triangle', 250, 150, 0.24, 0.25, 0.14); },
undo: function () { hiss('bandpass', 300, 2600, 0.32, 0.25, 0, 3, 0.2); tone('sine', 220, 520, 0.3, 0.12, 0, 0.15); },
button: function () { bell(3, 0, 0.3); bell(5, 0.07, 0.3); }
};
})();
var Q = location.search, DEMO = /[?&]demo/.test(Q), LOOP = /[?&]loop/.test(Q);
var cutie = document.getElementById('stage'), cv = document.getElementById('c'), g = cv.getContext('2d');
var FONT = 'sf, "Arial Narrow", sans-serif';
var PAL = [null,
['#ffc43d', '#ffad22', '#c57c12'], ['#2bd8c2', '#14bda8', '#0d8575'], ['#aee64a', '#93d32f', '#649a1b'],
['#ff9ed5', '#ff82c4', '#c4528f'], ['#ff736c', '#f8555a', '#b4323f'], ['#5cb8ff', '#3b9ef5', '#236dc0']];
var INK = '#3b1d4a', CREAM = '#fff5e1', ORANGE = '#ffb52e';
var W = 0, H = 0, DPR = 1, L = {}, bg = null, sprites = {};
var T = 0, running = false, started = false, last = 0;
var state, cur, phase, tray, drag, anim, idle, touched, mistakes, endAt;
var parts = [], rings = [], beams = [], pops = [], shake = 0, headline = null, flashAll = 0;
function init() {
state = { id: Uint8Array.from(DATE.id), co: Uint8Array.from(DATE.co) };
tray = DATE.moves.map(function (m, i) { return { cells: SHAPES[m.n][m.o], color: DATE.tray[i], used: false, back: 0, from: null }; });
cur = 0; phase = 'joc'; drag = null; anim = null; idle = DEMO ? 2.2 : 2.6; touched = false; mistakes = 0; endAt = 0;
parts = []; rings = []; beams = []; pops = []; shake = 0; flashAll = 0; T = 0;
say('Fill the line!', 'Drag the slab into the gap');
}
function say(a, b) { headline = { a: a, b: b, t: T }; }
function layout() {
W = cutie.clientWidth || 390; H = cutie.clientHeight || 700;
DPR = Math.min(window.devicePixelRatio || 1, 2);
cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
cv.style.width = W + 'px'; cv.style.height = H + 'px';
var land = W > H * 1.05, s;
L = { land: land };
if (!land) {
var top = H * 0.065, bot = H * 0.045;
s = Math.floor(Math.min(W / 8.95, (H - top - bot) / 14.55));
var total = 14.55 * s, y = top + Math.max(0, (H - top - bot - total) * 0.4);
L.s = s; L.headY = y + s * 0.7; L.dotsY = y + s * 2.45;
L.bx = (W - 8 * s) / 2; L.by = y + s * 3.3;
var ty = L.by + 8 * s + s * 1.9, step = Math.min(s * 3, W / 3);
L.tray = [0, 1, 2].map(function (i) { return { x: W / 2 + (i - 1) * step, y: ty, w: step * 0.94, h: s * 2.6 }; });
L.headX = W / 2; L.headW = W * 0.94; L.head = s * 1.12;
} else {
s = Math.floor(Math.min((H * 0.86) / 8.9, W / 16.8));
L.s = s;
L.bx = Math.round(W / 2 - 4 * s); L.by = Math.round((H - 8 * s) / 2 + s * 0.05);
var side = (W - 9 * s) / 2;
L.headX = side / 2; L.headW = side * 0.9; L.head = Math.min(s * 1.25, side / 5); L.headY = H * 0.36; L.dotsY = H * 0.72;
var tx = W - side / 2, th = Math.min(2.8 * s, H * 0.28);
L.tray = [0, 1, 2].map(function (i) { return { x: tx, y: H / 2 + (i - 1) * th * 1.04, w: Math.min(side * 0.82, s * 4.2), h: th }; });
}
sprites = {};
bg = paintBg();
hand = paintHand();
warm();
}
function warm() {
var s = { id: Uint8Array.from(DATE.id), co: Uint8Array.from(DATE.co) };
function all(x) { chunks(x).forEach(function (c) { sprite(c.cells, c.color, L.s); }); }
all(s);
DATE.moves.forEach(function (m, i) {
sprite(SHAPES[m.n][m.o], DATE.tray[i], L.s);
var res = play(s, SHAPES[m.n][m.o], m.r, m.q, DATE.tray[i]);
all(res.placed); res.steps.forEach(function (st) { all(st.mid); all(st.after); });
s = res.state;
});
}
function mk(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * DPR)); c.height = Math.max(1, Math.ceil(h * DPR)); var x = c.getContext('2d'); x.scale(DPR, DPR); c.w = w; c.h = h; return [c, x]; }
function rr(x, a, b, w, h, r) {
r = Math.min(r, w / 2, h / 2);
x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
}
function grad(x, y0, y1, c0, c1) { var gr = x.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, c0); gr.addColorStop(1, c1); return gr; }
function outline(cells, s, gap, rad, ox, oy) {
var has = {}, edges = {};
cells.forEach(function (c) { has[c[0] + ',' + c[1]] = 1; });
cells.forEach(function (c) {
var r = c[0], q = c[1];
if (!has[(r - 1) + ',' + q]) edges[q + ',' + r] = [q + 1, r];
if (!has[r + ',' + (q + 1)]) edges[(q + 1) + ',' + r] = [q + 1, r + 1];
if (!has[(r + 1) + ',' + q]) edges[(q + 1) + ',' + (r + 1)] = [q, r + 1];
if (!has[r + ',' + (q - 1)]) edges[q + ',' + (r + 1)] = [q, r];
});
var path = new Path2D(), k0 = Object.keys(edges)[0], p = k0.split(',').map(Number), pts = [];
var k = k0;
do { pts.push(p); p = edges[k]; k = p[0] + ',' + p[1]; } while (k !== k0 && pts.length < 80);
var v = [];
for (var i = 0; i < pts.length; i++) {
var a = pts[(i + pts.length - 1) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
var d1 = [b[0] - a[0], b[1] - a[1]], d2 = [c[0] - b[0], c[1] - b[1]];
if (d1[0] === d2[0] && d1[1] === d2[1]) continue;
v.push([ox + b[0] * s + gap * (-d1[1] - d2[1]), oy + b[1] * s + gap * (d1[0] + d2[0])]);
}
var n = v.length;
path.moveTo((v[n - 1][0] + v[0][0]) / 2, (v[n - 1][1] + v[0][1]) / 2);
for (i = 0; i < n; i++) path.arcTo(v[i][0], v[i][1], v[(i + 1) % n][0], v[(i + 1) % n][1], rad);
path.closePath();
return path;
}
function inner(x, path, color, dx, dy, blur, w, h) {
x.save(); x.clip(path);
var p = new Path2D(); p.rect(-w, -h, w * 3, h * 3); p.addPath(path);
x.shadowColor = color; x.shadowOffsetX = dx * DPR; x.shadowOffsetY = dy * DPR; x.shadowBlur = blur * DPR;
x.fillStyle = '#000'; x.fill(p, 'evenodd'); x.restore();
}
function sprite(cells, color, s) {
var key = color + '|' + s + '|' + cells.join(';');
if (sprites[key]) return sprites[key];
var h = 0, w = 0; cells.forEach(function (c) { h = Math.max(h, c[0] + 1); w = Math.max(w, c[1] + 1); });
var pad = s * 0.3, m = mk(w * s + 2 * pad, h * s + 2 * pad), c = m[0], x = m[1], col = PAL[color];
var lip = s * 0.09, face = outline(cells, s, s * 0.04, s * 0.22, pad, pad);
x.save(); x.shadowColor = 'rgba(15,0,30,.5)'; x.shadowBlur = s * 0.18 * DPR; x.shadowOffsetY = s * 0.1 * DPR; x.fillStyle = col[2]; x.fill(face); x.restore();
x.save(); x.clip(face); x.translate(0, -lip);
var top = outline(cells, s, s * 0.04, s * 0.22, pad, pad);
x.fillStyle = grad(x, pad, pad + h * s, col[0], col[1]); x.fill(top);
x.restore();
inner(x, face, 'rgba(255,255,255,.75)', 0, s * 0.11, s * 0.1, c.w, c.h);
inner(x, face, 'rgba(255,255,255,.28)', s * 0.08, 0, s * 0.1, c.w, c.h);
inner(x, face, col[2], -s * 0.06, -s * 0.13, s * 0.14, c.w, c.h);
x.save(); x.clip(face);
var gr = x.createLinearGradient(pad, pad + h * s, pad + w * s, pad);
gr.addColorStop(0.35, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,.14)'); gr.addColorStop(0.75, 'rgba(255,255,255,0)');
x.fillStyle = gr; x.fillRect(0, 0, c.w, c.h); x.restore();
var f = cells[0];
x.fillStyle = 'rgba(255,255,255,.95)';
x.beginPath(); x.ellipse(pad + f[1] * s + s * 0.23, pad + f[0] * s + s * 0.2, s * 0.085, s * 0.055, -0.6, 0, 7); x.fill();
x.fillStyle = 'rgba(255,255,255,.55)';
x.beginPath(); x.arc(pad + f[1] * s + s * 0.38, pad + f[0] * s + s * 0.155, s * 0.03, 0, 7); x.fill();
c.pad = pad; c.cw = w; c.ch = h;
return (sprites[key] = c);
}
function drawSlab(cells, color, px, py, s, sx, sy) {
var c = sprite(cells, color, L.s), k = s / L.s;
var w = c.w * k, h = c.h * k;
if (sx) { var cx = px + c.cw * s / 2, by = py + c.ch * s; g.drawImage(c, cx - w * sx / 2, by - (h - c.pad * k) * sy, w * sx, h * sy); }
else g.drawImage(c, px - c.pad * k, py - c.pad * k, w, h);
}
function chunks(s) {
var map = {}, list = [];
for (var i = 0; i < 64; i++) if (s.id[i]) {
var id = s.id[i]; if (!map[id]) { map[id] = { cells: [], color: s.co[i], at: i }; list.push(map[id]); }
map[id].cells.push([i >> 3, i & 7]);
}
list.forEach(function (c) {
var r = 8, q = 8; c.cells.forEach(function (x) { r = Math.min(r, x[0]); q = Math.min(q, x[1]); });
c.r = r; c.q = q; c.cells = c.cells.map(function (x) { return [x[0] - r, x[1] - q]; });
});
return list;
}
function paintBg() {
var m = mk(W, H), c = m[0], x = m[1], s = L.s;
var gr = x.createLinearGradient(0, 0, 0, H);
gr.addColorStop(0, '#ff9f86'); gr.addColorStop(0.28, '#ffd29c'); gr.addColorStop(0.55, '#e58b6e'); gr.addColorStop(1, '#5d2a55');
x.fillStyle = gr; x.fillRect(0, 0, W, H);
var sun = x.createRadialGradient(W * 0.72, H * 0.12, 0, W * 0.72, H * 0.12, Math.max(W, H) * 0.35);
sun.addColorStop(0, 'rgba(255,255,235,.95)'); sun.addColorStop(0.12, 'rgba(255,244,205,.8)'); sun.addColorStop(1, 'rgba(255,230,180,0)');
x.fillStyle = sun; x.fillRect(0, 0, W, H);
var seed = 5; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
[['#e9906f', 0.34], ['#c96b62', 0.5]].forEach(function (layer, k) {
for (var px = -s; px < W + s; px += s * (2.2 + rnd() * 2)) {
var w = s * (1.4 + rnd() * 2.2), h = H * (0.05 + rnd() * 0.16), y = H * layer[1] - h;
x.fillStyle = layer[0]; rr(x, px, y, w, H, s * 0.3); x.fill();
x.fillStyle = 'rgba(255,220,180,.25)'; rr(x, px, y, w, s * 0.3, s * 0.15); x.fill();
x.fillStyle = 'rgba(120,30,50,.12)'; for (var j = 1; j < 4; j++) x.fillRect(px + s * 0.2, y + j * s * 0.7, w * (0.3 + rnd() * 0.5), s * 0.14);
}
});
[['#a0505f', 0.74], ['#7b3a5c', 0.87]].forEach(function (d) {
x.fillStyle = d[0]; x.beginPath(); x.moveTo(0, H);
for (var px = 0; px <= W + 40; px += 40) x.lineTo(px, H * d[1] + Math.sin(px / W * 9 + d[1] * 20) * H * 0.02);
x.lineTo(W, H); x.fill();
});
[[0.06, 0.93], [0.93, 0.9], [0.8, 0.96]].forEach(function (p) {
var a = W * p[0], b = H * p[1]; x.fillStyle = '#5c6b45';
rr(x, a - s * 0.18, b - s * 1.7, s * 0.36, s * 2, s * 0.18); x.fill();
rr(x, a - s * 0.62, b - s * 1.25, s * 0.26, s * 0.75, s * 0.13); x.fill(); rr(x, a - s * 0.55, b - s * 0.72, s * 0.5, s * 0.22, s * 0.11); x.fill();
rr(x, a + s * 0.36, b - s * 1.55, s * 0.26, s * 0.75, s * 0.13); x.fill(); rr(x, a, b - s * 1.02, s * 0.55, s * 0.22, s * 0.11); x.fill();
});
var bx = L.bx, by = L.by, B = 8 * s, f = s * 0.42;
x.save(); x.shadowColor = 'rgba(40,0,40,.45)'; x.shadowBlur = s * 0.6 * DPR; x.shadowOffsetY = s * 0.25 * DPR;
x.fillStyle = '#6f3f78'; rr(x, bx - f, by - f, B + 2 * f, B + 2 * f + s * 0.1, s * 0.55); x.fill(); x.restore();
x.fillStyle = grad(x, by - f, by + B + f, '#a462a0', '#8c4f8e'); rr(x, bx - f, by - f, B + 2 * f, B + 2 * f, s * 0.55); x.fill();
x.strokeStyle = 'rgba(255,220,255,.4)'; x.lineWidth = Math.max(1, s * 0.05); rr(x, bx - f * 0.6, by - f * 0.6, B + 1.2 * f, B + 1.2 * f, s * 0.36); x.stroke();
x.fillStyle = '#331a40'; rr(x, bx - s * 0.05, by - s * 0.05, B + s * 0.1, B + s * 0.1, s * 0.2); x.fill();
for (var r = 0; r < 8; r++) for (var q = 0; q < 8; q++) {
var cx = bx + q * s + s * 0.055, cy = by + r * s + s * 0.055, w = s * 0.89;
x.fillStyle = '#5a3366'; rr(x, cx, cy + s * 0.025, w, w, s * 0.17); x.fill();
x.fillStyle = grad(x, cy, cy + w, '#3d2049', '#47265a'); rr(x, cx, cy, w, w - s * 0.02, s * 0.17); x.fill();
}
[[0, 0], [1, 0], [0, 1], [1, 1]].forEach(function (p) {
var a = bx - f * 0.45 + p[0] * (B + f * 0.9), b = by - f * 0.45 + p[1] * (B + f * 0.9);
x.fillStyle = INK; x.beginPath(); x.arc(a, b + s * 0.03, s * 0.2, 0, 7); x.fill();
x.fillStyle = '#ffc765'; x.beginPath(); x.arc(a, b, s * 0.16, 0, 7); x.fill();
x.fillStyle = '#fff0c8'; x.beginPath(); x.arc(a - s * 0.05, b - s * 0.05, s * 0.06, 0, 7); x.fill();
});
L.tray.forEach(function (t) {
x.save(); x.shadowColor = 'rgba(40,0,40,.3)'; x.shadowBlur = s * 0.3 * DPR; x.shadowOffsetY = s * 0.15 * DPR;
x.fillStyle = '#fff3df'; rr(x, t.x - t.w / 2, t.y - t.h / 2, t.w, t.h, s * 0.5); x.fill(); x.restore();
x.fillStyle = grad(x, t.y - t.h / 2, t.y + t.h / 2, '#f3e3da', '#f6d5bb'); rr(x, t.x - t.w / 2 + s * 0.18, t.y - t.h / 2 + s * 0.18, t.w - s * 0.36, t.h - s * 0.36, s * 0.38); x.fill();
});
return c;
}
function trayScale(i) { var p = tray[i], w = 0, h = 0; p.cells.forEach(function (c) { w = Math.max(w, c[1] + 1); h = Math.max(h, c[0] + 1); }); var t = L.tray[i]; return { s: Math.min(L.s * 0.82, (t.w - L.s * 0.5) / w, (t.h - L.s * 0.5) / h), w: w, h: h }; }
function target(i) { var m = DATE.moves[i]; return { r: m.r, q: m.q }; }
function landing(i, fq, fr) {
var p = tray[i], d = trayScale(i), s = state;
if (fq < -1 || fq > 9 - d.w || fr < -2.5 || fr > 8 - d.h + 1.2) return null;
var t = target(cur);
if (i === cur && Math.abs(fq - t.q) <= 0.75 && fr <= t.r + 1.6) return { r: t.r, q: t.q };
var q = Math.max(0, Math.min(8 - d.w, Math.round(fq))), r = Math.max(0, Math.min(8 - d.h, Math.round(fr)));
while (r >= 0 && !fits(s, p.cells, r, q)) r--;
if (r < 0) return null;
return { r: restRow(s, p.cells, r, q), q: q };
}
function dragPos() {
var d = trayScale(drag.i), s = L.s, lift = drag.touch ? 1.3 : 0.15;
return { x: drag.x - d.w * s / 2, y: drag.y - d.h * s - lift * s + (drag.touch ? 0 : d.h * s / 2) };
}
function release() {
var i = drag.i, p = dragPos(), s = L.s, land = landing(i, (p.x - L.bx) / s, (p.y - L.by) / s);
drag = null;
if (!land) { tray[i].back = 1; tray[i].from = p; SND.tick(); return; }
commit(i, p, land);
}
function commit(i, from, land) {
var s = L.s, t = target(cur), good = i === cur && land.r === t.r && land.q === t.q;
var res = play(state, tray[i].cells, land.r, land.q, tray[i].color);
tray[i].used = true; phase = 'anim';
anim = { i: i, good: good, res: res, prev: copy(state), from: from, to: { x: L.bx + land.q * s, y: L.by + land.r * s }, land: land, k: 'cade', t: 0, step: 0 };
anim.dur = 0.08 + 0.1 * Math.sqrt(Math.abs(anim.to.y - from.y) / s);
if (!good) say('So close!', 'Watch the glowing spot');
}
function burst(step, n, st) {
var s = L.s;
step.removed.forEach(function (x) {
var cx = L.bx + (x[0] & 7) * s + s / 2, cy = L.by + (x[0] >> 3) * s + s / 2, col = PAL[x[1]];
for (var j = 0; j < 3; j++) add({ k: 0, x: cx + (Math.random() - 0.5) * s * 0.6, y: cy + (Math.random() - 0.5) * s * 0.6, vx: (Math.random() - 0.5) * s * 11, vy: (-Math.random() * 9 - 2) * s, g: 30 * s, a: Math.random() * 6, va: (Math.random() - 0.5) * 18, sz: s * (0.14 + Math.random() * 0.2), col: col[j % 2], life: 0.9 + Math.random() * 0.4 });
if (Math.random() < 0.5) add({ k: 1, x: cx, y: cy, vx: (Math.random() - 0.5) * s * 4, vy: (Math.random() - 0.5) * s * 4, g: 0, a: 0, va: 0, sz: s * (0.2 + Math.random() * 0.25), col: '#fff6c8', life: 0.6 });
});
step.rows.forEach(function (r) { beams.push({ h: true, at: L.by + r * s + s / 2, t: 0 }); });
step.cols.forEach(function (q) { beams.push({ h: false, at: L.bx + q * s + s / 2, t: 0 }); });
var y = step.rows.length ? L.by + step.rows[0] * s + s / 2 : L.by + 4 * s;
rings.push({ x: L.bx + 4 * s, y: y, t: 0, r: s * (5 + n) });
shake = Math.max(shake, s * (0.1 + 0.08 * n + 0.04 * step.rows.length));
SND.crack(n, step.rows.length + step.cols.length);
if (pops.length) pops = [];
if (n > 0) pops.push({ text: n === 1 ? 'CHAIN x2!' : n === 2 ? 'CHAIN x3!' : 'CHAIN x' + (n + 1) + '!', t: 0, big: n, x: L.bx + 4 * s, y: L.by + s * (1.6 + (n % 2) * 0.5) });
else if (st > 1) pops.push({ text: 'NICE!', t: 0, big: 0, x: L.bx + 4 * s, y: L.by + s * 1.8 });
try { if (navigator.vibrate && touched) navigator.vibrate(12 + n * 10); } catch (e) {}
}
function add(p) { if (parts.length < 420) { p.t = 0; parts.push(p); } }
function stepAnim(dt) {
var a = anim; a.t += dt;
if (a.k === 'cade') {
if (a.t < a.dur) return;
a.k = 'stat'; a.t = 0; SND.drop(); shake = Math.max(shake, L.s * 0.08); state = a.res.placed;
for (var j = 0; j < 8; j++) add({ k: 1, x: a.to.x + Math.random() * L.s * 3, y: a.to.y + L.s, vx: (Math.random() - 0.5) * L.s * 5, vy: -Math.random() * L.s * 3, g: 0, a: 0, va: 0, sz: L.s * 0.18, col: '#fff', life: 0.45 });
} else if (a.k === 'stat') {
if (a.t < (a.step ? 0.04 : 0.14)) return;
if (a.step < a.res.steps.length) { a.k = 'aprinde'; a.t = 0; SND.rise(a.step); }
else done();
} else if (a.k === 'aprinde') {
if (a.t < 0.24 + a.step * 0.05) return;
var st = a.res.steps[a.step];
burst(st, a.step, a.res.steps.length);
state = st.mid; a.k = 'sparge'; a.t = 0;
} else if (a.k === 'sparge') {
if (a.t < 0.2) return;
var st2 = a.res.steps[a.step], max = 0;
for (var i = 0; i < 64; i++) max = Math.max(max, st2.fell[i]);
state = st2.after; a.k = 'coboara'; a.t = 0; a.max = max; a.dur = max ? Math.sqrt(2 * max / 34) : 0.05;
if (max) SND.fall();
} else if (a.k === 'coboara') {
if (a.t < a.dur + 0.18) { if (!a.thud && a.max && a.t >= a.dur) { a.thud = true; SND.land(Math.min(1, a.max / 4)); shake = Math.max(shake, L.s * 0.07 * a.max); } return; }
a.thud = false; a.step++; a.k = 'stat'; a.t = 0;
} else if (a.k === 'gresit') {
if (a.t < 0.55) return;
state = a.prev; tray[a.i].used = false; tray[a.i].back = 1; tray[a.i].from = a.to;
SND.undo(); flashAll = 0.5; phase = 'joc'; anim = null; idle = 2.4; mistakes++;
say(['Fill the line!', 'Set off a chain!', 'Clear the board!'][cur], 'Follow the hand');
}
}
function done() {
var a = anim;
if (!a.good) { a.k = 'gresit'; a.t = 0; SND.oops(); return; }
cur++; anim = null; phase = 'joc'; idle = DEMO ? 1.9 : 1.2;
if (cur === 1) say('Now set off a chain!', 'No support? It falls!');
if (cur === 2) say('Clear the whole board!', 'One slab is all it takes');
if (cur === 3) party();
}
function party() {
phase = 'party'; endAt = T + 3; SND.boom(); SND.fanfare(); flashAll = 0.65; shake = L.s * 0.5;
say('BOARD CLEARED!', '');
pops = [{ text: 'PERFECT!', t: 0, big: 3, x: L.bx + 4 * L.s, y: L.by + 3.6 * L.s, slow: 1 }];
for (var k = 0; k < 4; k++) firework(L.bx + L.s * (1 + Math.random() * 6), L.by + L.s * (1 + Math.random() * 5));
for (var i = 0; i < 110; i++) add({ k: 2, x: Math.random() * W, y: -Math.random() * H * 0.6, vx: (Math.random() - 0.5) * L.s * 3, vy: (4 + Math.random() * 7) * L.s, g: 2 * L.s, a: Math.random() * 6, va: (Math.random() - 0.5) * 12, sz: L.s * (0.18 + Math.random() * 0.18), col: PAL[1 + (i % 6)][i % 2], life: 3.4 });
}
function firework(x, y) {
var col = PAL[1 + (Math.random() * 6 | 0)][0];
for (var i = 0; i < 16; i++) { var an = i / 16 * 6.283, v = L.s * (4 + Math.random() * 4); add({ k: 1, x: x, y: y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, g: 5 * L.s, a: 0, va: 0, sz: L.s * 0.3, col: i % 3 ? col : '#fff6c8', life: 0.9 }); }
rings.push({ x: x, y: y, t: 0, r: L.s * 3 });
}
function end() { if (phase === 'end') return; phase = 'end'; drag = null; anim = null; pops = []; endT = T; AD.end(); if (DEMO && LOOP) setTimeout(init, 4500); }
var endT = 0;
var HAND = 2.1;
function handState() {
if (phase !== 'joc' || drag || idle < 3) return null;
var u = (idle - 3) % HAND, i = cur, t = L.tray[i], d = trayScale(i), tg = target(i), s = L.s;
var from = { x: t.x - d.w * s / 2, y: t.y - d.h * s / 2 }, to = { x: L.bx + tg.q * s, y: L.by + Math.max(0, tg.r - 0.9) * s };
var k = Math.max(0, Math.min(1, (u - 0.3) / 1.05)); k = k * k * (3 - 2 * k);
return { u: u, i: i, d: d, x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, k: k, a: u < 0.15 ? u / 0.15 : u > 1.75 ? Math.max(0, (HAND - u) / 0.35) : 1, press: u > 0.22 && u < 1.55 };
}
var hand = null;
function paintHand() {
var s = L.s, m = mk(s * 3, s * 3), c = m[0], x = m[1];
x.translate(s * 1.1, s * 0.5);
x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = s * 0.3 * DPR; x.shadowOffsetY = s * 0.2 * DPR;
var p2 = [[-0.19, -0.05, 0.4, 1.3, 0.2], [0.2, 0.55, 0.36, 0.8, 0.18], [0.54, 0.66, 0.34, 0.75, 0.17], [-0.62, 0.86, 0.5, 0.34, 0.17], [-0.26, 0.78, 1.12, 1.05, 0.42]];
x.fillStyle = INK; p2.forEach(function (p) { rr(x, (p[0] - 0.07) * s, (p[1] - 0.07) * s, (p[2] + 0.14) * s, (p[3] + 0.14) * s, (p[4] + 0.07) * s); x.fill(); x.shadowColor = 'transparent'; });
x.fillStyle = '#fff'; p2.forEach(function (p) { rr(x, p[0] * s, p[1] * s, p[2] * s, p[3] * s, p[4] * s); x.fill(); });
return c;
}
function drawHand(x, y, press, a) {
var s = L.s, k = press ? 0.92 : 1.05;
g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(-0.35); g.scale(k, k);
if (press) { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = s * 0.08; g.beginPath(); g.arc(0, 0, s * 0.42, 0, 7); g.stroke(); }
g.drawImage(hand, -s * 1.1, -s * 0.5, hand.w, hand.h);
g.restore();
}
function ghost(cells, color, land, alpha) {
var s = L.s, x = L.bx + land.q * s, y = L.by + land.r * s, p = outline(cells, s, s * 0.08, s * 0.18, x, y);
g.save(); g.globalAlpha = alpha;
g.fillStyle = PAL[color][0]; g.globalAlpha = alpha * 0.45; g.fill(p); g.globalAlpha = alpha;
g.save(); g.clip(p); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = s * 0.14;
for (var k = -8; k < 12; k++) { var o = k * s * 0.45 + (T * s * 0.6) % (s * 0.45); g.beginPath(); g.moveTo(x + o, y); g.lineTo(x + o + s * 4, y + s * 4); g.stroke(); }
g.restore();
g.strokeStyle = 'rgba(255,242,168,.35)'; g.lineWidth = s * 0.26; g.stroke(p);
g.strokeStyle = '#fff8e6'; g.lineWidth = s * 0.09; g.stroke(p);
g.restore();
}
function text(str, x, y, size, maxW, fill, edge) {
g.font = '900 ' + size + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
var w = g.measureText(str).width; if (w > maxW) { size *= maxW / w; g.font = '900 ' + size + 'px ' + FONT; }
if (edge) { g.lineJoin = 'round'; g.lineWidth = size * 0.22; g.strokeStyle = edge; g.strokeText(str, x, y + size * 0.08); g.strokeText(str, x, y); }
g.fillStyle = fill; g.fillText(str, x, y);
}
function drawHeadline() {
if (!headline) return;
var k = Math.min(1, (T - headline.t) / 0.25), sc = headline.t ? 1 + Math.sin(k * 3.14) * 0.12 : 1, s = L.head;
var y = L.headY;
if (L.land) {
var words = headline.a.split(' '), mid = Math.ceil(words.length / 2);
text(words.slice(0, mid).join(' '), L.headX, y - s * 0.6, s * 1.15 * sc, L.headW, ORANGE, INK);
text(words.slice(mid).join(' '), L.headX, y + s * 0.6, s * 1.15 * sc, L.headW, ORANGE, INK);
if (headline.b) text(headline.b, L.headX, y + s * 1.8, s * 0.55, L.headW, CREAM, INK);
} else {
text(headline.a, L.headX, y, s * 1.2 * sc, L.headW, ORANGE, INK);
if (headline.b) text(headline.b, L.headX, y + s * 0.98, s * 0.56, L.headW, CREAM, INK);
}
}
function drawDots() {
var s = L.s, x0 = L.headX, y = L.dotsY;
for (var i = 0; i < 3; i++) {
var x = x0 + (i - 1) * s * 0.85;
g.fillStyle = INK; g.beginPath(); g.arc(x, y + s * 0.04, s * 0.3, 0, 7); g.fill();
g.fillStyle = i < cur ? '#8fdc3c' : i === cur ? ORANGE : CREAM; g.beginPath(); g.arc(x, y, s * 0.24, 0, 7); g.fill();
if (i < cur) { g.strokeStyle = '#fff'; g.lineWidth = s * 0.08; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - s * 0.11, y); g.lineTo(x - s * 0.02, y + s * 0.09); g.lineTo(x + s * 0.13, y - s * 0.09); g.stroke(); }
}
}
function drawBoard() {
var s = L.s, a = anim, i;
var list = chunks(state), falling = a && a.k === 'coboara' ? a.res.steps[a.step] : null;
list.sort(function (p, q) { return p.r - q.r; });
list.forEach(function (c) {
var y = L.by + c.r * s, x = L.bx + c.q * s;
var fell = falling ? falling.fell[c.at] : 0;
if (fell) {
var down = 0.5 * 34 * a.t * a.t;
if (down < fell) y -= (fell - down) * s;
else { var u = (a.t - Math.sqrt(2 * fell / 34)) / 0.18; if (u < 1) { var sq = Math.sin(u * 3.14) * 0.09 * (1 - u * 0.5); drawSlab(c.cells, c.color, x, y, s, 1 + sq, 1 - sq); return; } }
}
drawSlab(c.cells, c.color, x, y, s);
});
if (a && a.k === 'aprinde') {
var st = a.res.steps[a.step], k = Math.min(1, a.t / 0.2);
g.save(); g.globalCompositeOperation = 'lighter';
st.removed.forEach(function (x) { g.fillStyle = 'rgba(255,244,200,' + (k * 0.6) + ')'; var e = Math.sin(k * 3.14) * s * 0.05; rr(g, L.bx + (x[0] & 7) * s + s * 0.05 - e, L.by + (x[0] >> 3) * s + s * 0.05 - e, s * 0.9 + 2 * e, s * 0.9 + 2 * e, s * 0.18); g.fill(); });
g.restore();
}
}
function drawTray() {
var s = L.s;
tray.forEach(function (p, i) {
if (p.used || (drag && drag.i === i)) return;
var t = L.tray[i], d = trayScale(i), x = t.x - d.w * d.s / 2, y = t.y - d.h * d.s / 2;
var mine = i === cur && phase === 'joc';
if (p.back > 0) { var k = p.back * p.back; x += (p.from.x - x) * k; y += (p.from.y - y) * k; }
if (mine) {
var b = Math.sin(T * 5) * 0.5 + 0.5;
g.strokeStyle = 'rgba(255,181,46,' + (0.55 + 0.45 * b) + ')'; g.lineWidth = s * (0.14 + 0.06 * b); rr(g, t.x - t.w / 2, t.y - t.h / 2, t.w, t.h, s * 0.5); g.stroke();
y -= b * s * 0.14;
}
g.globalAlpha = i === cur ? 1 : 0.6;
drawSlab(p.cells, p.color, x, y, d.s);
g.globalAlpha = 1;
});
}
function drawFx() {
var s = L.s;
g.save(); g.globalCompositeOperation = 'lighter';
beams.forEach(function (b) {
var k = b.t / 0.45, a = 1 - k, th = s * (1.1 * (1 - k) + 0.15), len = 8 * s * Math.min(1.35, 0.3 + k * 3), c = b.h ? L.bx + 4 * s : L.by + 4 * s;
var gr = b.h ? g.createLinearGradient(0, b.at - th, 0, b.at + th) : g.createLinearGradient(b.at - th, 0, b.at + th, 0);
gr.addColorStop(0, 'rgba(255,190,80,0)'); gr.addColorStop(0.5, 'rgba(255,245,205,' + a + ')'); gr.addColorStop(1, 'rgba(255,190,80,0)');
g.fillStyle = gr;
if (b.h) g.fillRect(c - len / 2, b.at - th, len, th * 2); else g.fillRect(b.at - th, c - len / 2, th * 2, len);
});
rings.forEach(function (r) { var k = r.t / 0.5; g.strokeStyle = 'rgba(255,235,190,' + (1 - k) * 0.7 + ')'; g.lineWidth = s * 0.35 * (1 - k) + 1; g.beginPath(); g.arc(r.x, r.y, r.r * (0.15 + 0.85 * Math.sqrt(k)), 0, 7); g.stroke(); });
g.restore();
parts.forEach(function (p) {
var a = Math.min(1, (p.life - p.t) / 0.3); if (a <= 0) return;
g.globalAlpha = a; g.fillStyle = p.col;
if (p.k === 1) {
var z = p.sz * (1 - p.t / p.life * 0.6);
g.beginPath(); g.moveTo(p.x, p.y - z); g.quadraticCurveTo(p.x, p.y, p.x + z, p.y); g.quadraticCurveTo(p.x, p.y, p.x, p.y + z); g.quadraticCurveTo(p.x, p.y, p.x - z, p.y); g.quadraticCurveTo(p.x, p.y, p.x, p.y - z); g.fill();
} else {
g.save(); g.translate(p.x, p.y); g.rotate(p.a);
var w = p.sz, h = p.k === 2 ? p.sz * 0.6 * Math.abs(Math.cos(p.t * 7 + p.a)) + 1 : p.sz;
g.beginPath(); g.moveTo(-w, -h * 0.4); g.lineTo(w * 0.2, -h); g.lineTo(w, h * 0.3); g.lineTo(-w * 0.3, h); g.closePath(); g.fill();
if (p.k === 0) { g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(-w, -h * 0.4); g.lineTo(w * 0.2, -h); g.lineTo(0, -h * 0.2); g.fill(); }
g.restore();
}
});
g.globalAlpha = 1;
pops.forEach(function (p) {
var k = p.t, sc = k < 0.22 ? 0.4 + k / 0.22 * 0.85 : 1.25 - Math.min(0.25, (k - 0.22) * 1.6);
g.globalAlpha = k > 0.85 ? Math.max(0, 1 - (k - 0.85) / 0.3) : 1;
text(p.text, p.x, p.y - k * s * 0.5, s * (1.3 + p.big * 0.22) * sc, 8.4 * s, p.big > 1 ? '#fff06a' : CREAM, p.big > 1 ? '#c22f55' : INK);
});
g.globalAlpha = 1;
}
var btn = null;
function drawEnd() {
var k = Math.min(1, (T - endT) / 0.45), e = 1 - Math.pow(1 - k, 3), u = Math.min(W / 8, H / (L.land ? 7 : 14.5));
g.fillStyle = 'rgba(52,20,66,' + 0.9 * e + ')'; g.fillRect(0, 0, W, H);
g.save(); g.translate(L.land ? W * 0.28 : W / 2, L.land ? H / 2 : H * 0.31); g.rotate(T * 0.25); g.fillStyle = 'rgba(190,130,255,' + 0.13 * e + ')';
for (var i = 0; i < 12; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, Math.max(W, H), i * 0.5236, i * 0.5236 + 0.26); g.fill(); }
g.restore();
var ix = L.land ? W * 0.28 : W / 2, iy = L.land ? H / 2 : H * 0.31, isz = L.land ? Math.min(H * 0.62, W * 0.36) : Math.min(W * 0.62, H * 0.32);
var pop = k < 1 ? e * (1 + Math.sin(k * 3.14) * 0.18) : 1, z = isz * pop, bob = Math.sin(T * 2.4) * isz * 0.015;
g.fillStyle = 'rgba(15,0,30,.4)'; rr(g, ix - z / 2, iy - z / 2 + bob + z * 0.05, z, z, z * 0.22); g.fill();
if (ICON.complete) { g.save(); rr(g, ix - z / 2, iy - z / 2 + bob, z, z, z * 0.22); g.clip(); g.drawImage(ICON, ix - z / 2, iy - z / 2 + bob, z, z); g.restore(); }
g.strokeStyle = CREAM; g.lineWidth = z * 0.035; rr(g, ix - z / 2, iy - z / 2 + bob, z, z, z * 0.22); g.stroke();
var tx = L.land ? W * 0.7 : W / 2, ty = L.land ? H * 0.27 : H * 0.56, mw = L.land ? W * 0.46 : W * 0.88;
g.globalAlpha = e;
text('Slabfall', tx, ty, u * 1.9, mw, ORANGE, INK);
text('Slabs fall. Lines break. Chain it!', tx, ty + u * 1.4, u * 0.55, mw, CREAM, INK);
var bw = Math.min(mw * 0.82, u * 5.6), bh = u * 1.7, by = L.land ? H * 0.7 : H * 0.775, pulse = 1 + Math.sin(T * 5.5) * 0.04;
btn = { x: tx - bw / 2, y: by - bh / 2, w: bw, h: bh };
g.save(); g.translate(tx, by); g.scale(pulse, pulse);
g.fillStyle = '#3f8f17'; rr(g, -bw / 2, -bh / 2 + bh * 0.12, bw, bh, bh * 0.34); g.fill();
g.fillStyle = grad(g, -bh / 2, bh / 2, '#a6ee45', '#62c222'); rr(g, -bw / 2, -bh / 2, bw, bh, bh * 0.34); g.fill();
g.fillStyle = 'rgba(255,255,255,.4)'; rr(g, -bw / 2 + bh * 0.25, -bh / 2 + bh * 0.1, bw - bh * 0.5, bh * 0.22, bh * 0.11); g.fill();
text('Play again', 0, bh * 0.04, bh * 0.66, bw * 0.8, '#fff', '#2f6d10');
g.restore();
g.globalAlpha = 1;
if (k >= 1 && Math.random() < 0.12) add({ k: 1, x: ix + (Math.random() - 0.5) * isz * 1.4, y: iy + (Math.random() - 0.5) * isz * 1.4, vx: 0, vy: -10, g: 0, a: 0, va: 0, sz: u * 0.18, col: '#fff6c8', life: 0.8 });
drawFx();
}
function update(dt) {
T += dt;
var i;
for (i = parts.length - 1; i >= 0; i--) { var p = parts[i]; p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; if (p.t > p.life) { parts[i] = parts[parts.length - 1]; parts.pop(); } }
rings = rings.filter(function (r) { return (r.t += dt) < 0.5; });
beams = beams.filter(function (b) { return (b.t += dt) < 0.45; });
pops = pops.filter(function (b) { return (b.t += dt * (b.slow ? 0.45 : 1)) < 1.15; });
shake *= Math.exp(-dt * 9); flashAll = Math.max(0, flashAll - dt * 2.2);
tray.forEach(function (p) { if (p.back > 0) p.back = Math.max(0, p.back - dt * 4.5); });
if (phase === 'anim') stepAnim(dt);
if (phase === 'joc') {
idle += dt;
if (DEMO) demo();
}
if (phase === 'party') {
if (Math.random() < dt * 5) firework(L.bx + L.s * (Math.random() * 8), L.by + L.s * (Math.random() * 6));
if (T > endAt) end();
}
}
function demo() {
var h = handState(); if (!h) return;
if (h.u >= 1.4) {
var t = target(cur), from = { x: h.x, y: h.y }; demoRel = { x: h.x + h.d.w * L.s / 2, y: h.y + h.d.h * L.s / 2, t: T };
commit(cur, from, t);
}
}
var demoRel = null;
function draw() {
g.setTransform(DPR, 0, 0, DPR, 0, 0);
g.drawImage(bg, 0, 0, W, H);
if (phase === 'end') { drawEnd(); return; }
g.save();
if (shake > 0.3) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
drawBoard();
g.restore();
var h = handState(), s = L.s;
if (phase === 'joc' && (h || (drag && (mistakes || cur === 0)))) {
var t = target(cur); ghost(tray[cur].cells, tray[cur].color, t, h ? h.a : 0.8);
}
drawTray();
if (drag) {
var p = dragPos(), land = landing(drag.i, (p.x - L.bx) / s, (p.y - L.by) / s);
if (land) ghost(tray[drag.i].cells, tray[drag.i].color, land, 1);
drawSlab(tray[drag.i].cells, tray[drag.i].color, p.x, p.y, s);
}
if (anim && anim.k === 'cade') {
var k = Math.min(1, anim.t / anim.dur), f = anim.from, to = anim.to;
drawSlab(tray[anim.i].cells, tray[anim.i].color, f.x + (to.x - f.x) * Math.min(1, k * 1.6), f.y + (to.y - f.y) * k * k, s);
}
drawFx();
if (h) {
if (h.press) { g.globalAlpha = 0.85 * h.a; drawSlab(tray[h.i].cells, tray[h.i].color, h.x, h.y, h.d.s + (s - h.d.s) * h.k); g.globalAlpha = 1; }
var sz = h.d.s + (s - h.d.s) * h.k;
drawHand(h.x + h.d.w * sz * 0.55, h.y + h.d.h * sz * 0.65, h.press, h.a);
}
if (DEMO && demoRel && T - demoRel.t < 0.5) drawHand(demoRel.x, demoRel.y + (T - demoRel.t) * s, false, 1 - (T - demoRel.t) * 2);
if (flashAll > 0) { g.fillStyle = 'rgba(255,250,225,' + flashAll * 0.8 + ')'; g.fillRect(0, 0, W, H); }
drawHeadline(); if (phase !== 'party') drawDots();
}
function frame(now) {
requestAnimationFrame(frame);
var dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
if (!running) return;
if (cutie.clientWidth !== W || cutie.clientHeight !== H) { if (!cutie.clientWidth) return; layout(); }
update(dt); draw();
}
function point(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
function down(x, y, touch) {
SND.unlock();
if (phase === 'end') { if (btn && x > btn.x && x < btn.x + btn.w && y > btn.y - 6 && y < btn.y + btn.h + 12 && T - endT > 0.4) { SND.button(); AD.store(); } return; }
touched = true; idle = 0;
if (phase !== 'joc' || drag) return;
var best = -1, bd = 1e9;
L.tray.forEach(function (t, i) {
if (tray[i].used) return;
var dx = Math.abs(x - t.x) - t.w / 2, dy = Math.abs(y - t.y) - t.h / 2, d = Math.max(dx, dy);
if (d < L.s * 0.4 && d < bd) { bd = d; best = i; }
});
if (best < 0 && x > L.bx && x < L.bx + 8 * L.s && y > L.by && y < L.by + 8 * L.s + L.s) best = cur;
if (best < 0) return;
drag = { i: best, x: x, y: y, touch: touch, key: '' }; tray[best].back = 0; SND.pick();
}
function move(x, y) {
if (!drag) return;
drag.x = x; drag.y = y; idle = 0;
var p = dragPos(), land = landing(drag.i, (p.x - L.bx) / L.s, (p.y - L.by) / L.s), key = land ? land.r + ',' + land.q : '';
if (key !== drag.key) { drag.key = key; if (key) SND.tick(); }
}
function up() { if (drag) { idle = 0; release(); } }
if (window.PointerEvent) {
cv.addEventListener('pointerdown', function (e) { e.preventDefault(); if (cv.setPointerCapture) try { cv.setPointerCapture(e.pointerId); } catch (x) {} var p = point(e); down(p.x, p.y, e.pointerType !== 'mouse'); });
cv.addEventListener('pointermove', function (e) { var p = point(e); move(p.x, p.y); });
cv.addEventListener('pointerup', function () { SND.unlock(); up(); });
cv.addEventListener('pointercancel', function () { if (drag) { tray[drag.i].back = 1; tray[drag.i].from = dragPos(); drag = null; } });
} else {
cv.addEventListener('touchstart', function (e) { e.preventDefault(); var p = point(e.changedTouches[0]); down(p.x, p.y, true); });
cv.addEventListener('touchmove', function (e) { e.preventDefault(); var p = point(e.changedTouches[0]); move(p.x, p.y); });
cv.addEventListener('touchend', function () { SND.unlock(); up(); });
cv.addEventListener('mousedown', function (e) { var p = point(e); down(p.x, p.y, false); });
window.addEventListener('mousemove', function (e) { var p = point(e); move(p.x, p.y); });
window.addEventListener('mouseup', up);
}
document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
document.addEventListener('visibilitychange', function () { SND.mute('hidden', document.hidden); });
var ICON = new Image(); ICON.src = ICON_DATA;
layout(); init(); draw(); requestAnimationFrame(frame);
var app = {
run: function (v) { running = v; SND.mute('hidden', !v); if (v && !started) { started = true; T = 0; if (DEMO) SND.unlock(); } },
sound: function (v) { SND.mute('host', !v); }
};
if (window.FontFace && document.fonts) { var ff = new FontFace('sf', 'url(' + FONT_DATA + ')', { weight: '900' }); ff.load().then(function (f) { document.fonts.add(f); draw(); }, function () {}); }
AD.boot(app);
})();
