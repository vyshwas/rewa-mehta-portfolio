// The same beach, in layered flat shapes with fading colour (think travel posters, or the game Firewatch).
//
// Everything that moves is shared with the dotted look in scene.ts: the waves, the crabs, the sandpipers, the gulls,
// the camera and the composition. Only the drawing changes:
//  - No outlines. Every shape is one or two flat colours.
//  - Aerial perspective: each layer is a little lighter and warmer than the one in front of it, so the far headland
//    ridges, the sea bands and the sand bands fade toward the horizon, and the palm in front is the darkest shape.
//  - It paints straight onto the visible canvas at full resolution, every frame (no dots, no averaging).

import { BeachScene, type Crab, type Gull, type Piper, type Rock } from './scene';

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const frac = (v: number) => v - Math.floor(v);
const hash = (a: number, b = 0) => frac(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const noise = (t: number, seed: number) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return lerp(hash(i, seed), hash(i + 1, seed), u) * 2 - 1; };

/** One palette for the whole picture: a golden-hour sky, purple-blue water, warm sand, a plum silhouette up front. */
const C = {
  sky: ['#4a4f8c', '#8a7cb4', '#e58f86', '#f7b183', '#ffd48e'],
  sun: '#fff2cf', halo: '255,212,140',
  ridges: ['#eaa892', '#cf8a87', '#a66d80'],   // far → near
  island: '#e3a690',
  lighthouse: '#fbe9dc', stripe: '#c4524a',
  sea: ['#f4b897', '#dc9c95', '#b4839a', '#8a729c', '#665f97', '#4b5890'],   // horizon → shore
  glint: '255,226,166',
  crest: '253,228,214', trough: '52,58,110',
  sheet: '196,170,196', foam: '#fff2ea', wet: '201,134,108',
  sand: ['#f4cda1', '#efbf8d', '#e8af7b', '#df9f6c'],   // waterline → camera
  ripple: '#d9976a', wrack: '#8f5c4c', print: '#cf9064',
  rock: '#4b3850', rockTop: '#7e5d6e',
  shadow: '104,52,74',
  crab: '#ea5f36', crabLeg: '#b8432a', crabRim: '#ffd8a0',
  dark: '#2f2440',
  gull: '#fff3ea', gullWing: '#b7a6b8', gullUnder: '#f6dccd', bill: '#f2b030', billSpot: '#d3412c', gullLeg: '#e79a86',
  piperBack: '#8b6a62', piperBelly: '#fbe8da',
  palm: '#2f2440', palmLeaf: ['#2f2440', '#40304f'],
  cloud: ['#f3ab98', '#ffd6c0'],
  umbrella: ['#d9534a', '#fbe8da'], towel: '#5f8fb8',
  shell: '#fbe0d4', star: '#e9774c', pebble: '#a58a8a',
};

export class FlatBeachScene extends BeachScene {
  protected usesDots = false;
  private lh = { x: 0, y: 0, w: 4 };   // where the lighthouse lamp sits, for the live flash

  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    this.ctx = this.out;   // paint straight onto the visible canvas
  }

  protected paintScale() { return this.outDpr; }

  render() {
    if (!this.W || !this.cache) return;
    const o = this.out;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(0, 0, o.canvas.width, o.canvas.height);
    this.paint();
    this.present();
  }

  /** Only the soft wash behind the text: there are no dots to make. */
  protected present() {
    if (!this.veil) return;
    const o = this.out;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.drawImage(this.veil, 0, 0, o.canvas.width, o.canvas.height);
  }

  protected drawFlare() { /* a flat poster has no lens */ }

  // ---- static layers ----------------------------------------------------------------------------------------
  protected paintBg() {
    const { W, H, h, M, small } = this, [cv, g] = this.newLayer(W + 2 * M, h + 2 * M);
    if (!g) return;
    const sky = g.createLinearGradient(0, -M, 0, h + 4);
    C.sky.forEach((c, i) => sky.addColorStop(i / (C.sky.length - 1), c));
    g.fillStyle = sky; g.fillRect(-M, -M, W + 2 * M, h + 2 * M);
    // the sun: a flat disc in a soft halo
    const { sunX: x, sunY: y, sunR: R } = this;
    const halo = g.createRadialGradient(x, y, R, x, y, R * 6);
    halo.addColorStop(0, `rgba(${C.halo},0.75)`); halo.addColorStop(1, `rgba(${C.halo},0)`);
    g.fillStyle = halo; g.fillRect(x - R * 6, y - R * 6, R * 12, R * 12);
    g.fillStyle = C.sun; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
    // three headland ridges, each a flat colour, lighter the farther away
    const ridge = (x0: number, x1: number, peak: number, color: string, seed: number) => {
      const top = (x: number) => { const u = clamp((x - x0) / (x1 - x0), 0, 1); return h - Math.pow(Math.sin(u * Math.PI * 0.92 + 0.08), 0.75) * peak * (1 - 0.55 * u) - noise(x * 0.02, seed) * peak * 0.12; };
      g.fillStyle = color; g.beginPath(); g.moveTo(x0, h + 20);
      for (let xx = x0; xx <= x1; xx += 5) g.lineTo(xx, top(xx));
      g.lineTo(x1, h + 20); g.closePath(); g.fill();
      return top;
    };
    const k = small ? 1.3 : 1;
    ridge(-60, W * 0.44 * k, H * 0.08, C.ridges[0], 21);
    const mid = ridge(-60, W * 0.31 * k, H * 0.06, C.ridges[1], 22);
    ridge(-60, W * 0.17 * k, H * 0.038, C.ridges[2], 23);
    // the lighthouse stands on the middle ridge
    const lx = W * 0.21 * k, ly = mid(lx), th = H * 0.05, bw = Math.max(4, th * 0.2);
    g.fillStyle = C.lighthouse; g.beginPath(); g.moveTo(lx - bw / 2, ly + 2); g.lineTo(lx - bw * 0.32, ly - th); g.lineTo(lx + bw * 0.32, ly - th); g.lineTo(lx + bw / 2, ly + 2); g.closePath(); g.fill();
    g.save(); g.clip(); g.fillStyle = C.stripe; for (let i = 0; i < 3; i++) g.fillRect(lx - bw, ly - th * (0.2 + i * 0.3), bw * 2, th * 0.12); g.restore();
    g.fillStyle = C.dark; g.fillRect(lx - bw * 0.42, ly - th - bw * 0.7, bw * 0.84, bw * 0.7);
    this.lh = { x: lx, y: ly - th - bw * 0.35, w: bw };
    // a low island far out on the right
    const ix = W * (small ? 0.88 : 0.84), iw = W * (small ? 0.12 : 0.08), ih = H * 0.016;
    g.fillStyle = C.island; g.beginPath(); g.moveTo(ix - iw, h + 1); g.quadraticCurveTo(ix - iw * 0.3, h - ih * 1.6, ix + iw * 0.2, h - ih); g.quadraticCurveTo(ix + iw * 0.7, h - ih * 0.8, ix + iw, h + 1); g.closePath(); g.fill();
    this.bgCache = cv;
  }

  protected paintCache() {
    const { W, H, h, M, shoreY } = this, [cv, g] = this.newLayer(W + 2 * M, H + 2 * M);
    if (!g) return;
    const xs: number[] = []; for (let x = -M; x <= W + M; x += 8) xs.push(x);
    /** Fill flat bands between y0 and y1, spaced by perspective (narrow far away), with gently wavy edges. */
    const bands = (colors: string[], y0: number, y1: number, curve: number, seed: number) => {
      colors.forEach((c, i) => {
        const top = lerp(y0, y1, Math.pow(i / colors.length, curve));
        g.fillStyle = c; g.beginPath(); g.moveTo(-M, H + M);
        for (const x of xs) g.lineTo(x, top + (i ? noise(x * 0.008, seed + i) * 3 * (1 + i) : 0));
        g.lineTo(W + M, H + M); g.closePath(); g.fill();
      });
    };
    const sea = new Path2D(); sea.moveTo(-M, h - 1); sea.lineTo(W + M, h - 1);
    for (let i = xs.length - 1; i >= 0; i--) sea.lineTo(xs[i], this.shore(xs[i]));
    sea.closePath();
    g.save(); g.clip(sea); bands(C.sea, h - 1, shoreY + H * 0.03, 1.7, 40); g.restore();
    const sand = new Path2D(); sand.moveTo(-M, this.shore(-M));
    xs.forEach((x) => sand.lineTo(x, this.shore(x)));
    sand.lineTo(W + M, H + M); sand.lineTo(-M, H + M); sand.closePath();
    g.save(); g.clip(sand);
    bands(C.sand, shoreY - H * 0.03, H * 1.02, 1.15, 50);
    // the wrack line, and wind ripples as flat crescents, smaller and closer together far away
    g.fillStyle = C.wrack;
    for (let x = -M; x < W + M; x += 6) {
      if (hash(x, 9) < 0.5) continue;
      const y0 = this.shore(x), s = this.sc(y0), y = y0 + 2.2 * this.runUp() * s + noise(x * 0.03, 8) * 6 * s;
      g.beginPath(); g.ellipse(x, y, (1.4 + 2.6 * hash(x, 11)) * s, (0.7 + 0.9 * hash(x, 12)) * s, 0, 0, TAU); g.fill();
    }
    g.fillStyle = C.ripple;
    for (let d = 0.36; d < 1.05; d *= 1.07) {
      const y = h + (H - h) * d, s = this.sc(y);
      for (let x = -M + hash(d * 99, 1) * 40 * s; x < W + M; x += (40 + 36 * hash(x, d * 7)) * s) {
        if (y < this.shore(x) + 2.6 * this.runUp() * s || hash(x, d * 13) < 0.4) continue;
        const len = (26 + 26 * hash(x, d * 3)) * s, yy = y + noise(x * 0.01, d * 50) * 4 * s;
        g.beginPath(); g.moveTo(x, yy); g.quadraticCurveTo(x + len / 2, yy - 5 * s, x + len, yy); g.quadraticCurveTo(x + len / 2, yy - 2 * s, x, yy); g.fill();
      }
    }
    if (!this.small) {
      this.flatFootprints(g);
      this.flatUmbrella(g, W * 0.79, this.shore(W * 0.79) + 3.2 * this.runUp() * this.sc(shoreY));
      this.flatStar(g, W * 0.7, H * 0.95);
      this.flatShell(g, W * 0.6, H * 0.92); this.flatShell(g, W * 0.94, H * 0.96);
      for (const [fx, fy, k] of [[0.8, 0.97, 1], [0.82, 0.985, 0.6]]) { const s = this.sc(H * fy) * 8 * k; g.fillStyle = C.pebble; g.beginPath(); g.ellipse(W * fx, H * fy, s * 1.3, s * 0.7, 0, 0, TAU); g.fill(); }
    }
    g.restore();
    this.cache = cv;
  }

  private flatFootprints(g: CanvasRenderingContext2D) {
    const { W, H } = this;
    const A = [W * 0.6, H * 1.03], Cc = [W * 0.6, H * 0.75], B = [this.sunX - W * 0.02, this.shoreY + 30];
    const at = (t: number) => { const m = 1 - t; return [m * m * A[0] + 2 * m * t * Cc[0] + t * t * B[0], m * m * A[1] + 2 * m * t * Cc[1] + t * t * B[1]]; };
    g.fillStyle = C.print;
    let t = 0, i = 0;
    while (t < 1 && i < 240) {
      const [x, y] = at(t), [x2, y2] = at(Math.min(1, t + 0.01)), s = this.sc(y);
      if (y < this.shore(x) + 2.4 * this.runUp() * s) break;
      const seg = Math.hypot(x2 - x, y2 - y) || 0.01, dx = (x2 - x) / seg, dy = (y2 - y) / seg;
      const side = i % 2 ? 1 : -1, px = x - dy * side * 5 * s, py = y + dx * side * 2.4 * s;
      g.beginPath(); g.ellipse(px + dx * 2.8 * s, py + dy * 1.8 * s, 2.5 * s, 1.3 * s, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(px - dx * 2.4 * s, py - dy * 1.4 * s, 1.9 * s, 1.1 * s, 0, 0, TAU); g.fill();
      t += (18 * s) / (seg / 0.01); i++;
    }
  }
  private flatUmbrella(g: CanvasRenderingContext2D, x: number, y: number) {
    const s = this.sc(y), r = 30 * s, top = y - r * 1.55;
    g.fillStyle = `rgba(${C.shadow},0.3)`; g.beginPath(); g.ellipse(x - r * 0.4, y + r * 0.14, r * 1.2, r * 0.26, 0, 0, TAU); g.fill();
    g.fillStyle = C.towel; g.beginPath(); g.moveTo(x + r * 0.1, y - r * 0.05); g.lineTo(x + r * 1.1, y - r * 0.05); g.lineTo(x + r * 0.9, y + r * 0.25); g.lineTo(x - r * 0.1, y + r * 0.25); g.closePath(); g.fill();
    g.strokeStyle = C.dark; g.lineWidth = Math.max(1.6, 1.8 * s); g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - r * 0.08, top); g.stroke();
    const canopy = new Path2D();
    canopy.moveTo(x - r * 1.05, top + r * 0.38); canopy.quadraticCurveTo(x - r * 0.1, top - r * 0.55, x + r * 0.95, top + r * 0.3);
    for (let i = 0; i < 4; i++) { const a = x + r * 0.95 - (i + 1) * r * 0.5, b = a + r * 0.25; canopy.quadraticCurveTo(b, top + r * 0.5, a, top + r * 0.34 + i * 0.02 * r); }
    canopy.closePath();
    g.save(); g.clip(canopy);
    for (let i = 0; i < 6; i++) { g.fillStyle = C.umbrella[i % 2]; g.fillRect(x - r * 1.1 + i * r * 0.36, top - r, r * 0.36, r * 2); }
    g.restore();
  }
  private flatStar(g: CanvasRenderingContext2D, x: number, y: number) {
    const s = this.sc(y) * 11;
    g.fillStyle = C.star; g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.42 : s, a = -Math.PI / 2 + (i * TAU) / 10 + 0.3; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.55; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.closePath(); g.fill();
  }
  private flatShell(g: CanvasRenderingContext2D, x: number, y: number) {
    const s = this.sc(y) * 10;
    g.fillStyle = C.shell; g.beginPath(); g.moveTo(x - s, y); g.quadraticCurveTo(x - s, y - s * 0.9, x, y - s * 0.86); g.quadraticCurveTo(x + s, y - s * 0.9, x + s, y); g.closePath(); g.fill();
  }

  // ---- live layers ------------------------------------------------------------------------------------------
  protected drawCloud(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
    const r = 22 * s;
    const bumps: [number, number, number][] = [[-56, 8, 0.75], [-28, -4, 1.05], [6, -12, 1.3], [40, -2, 1], [66, 9, 0.7]];
    g.fillStyle = C.cloud[0];
    for (const [dx, dy, q] of bumps) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * q, 0, TAU); g.fill(); }
    g.fillRect(x - 56 * s, y + 8 * s, 122 * s, r * 0.7);
    g.fillStyle = C.cloud[1];   // the sunlit top, a second flat tone
    for (const [dx, dy, q] of bumps) { g.beginPath(); g.arc(x + dx * s - 3 * s, y + dy * s - 5 * s, r * q * 0.8, 0, TAU); g.fill(); }
  }

  protected drawDistant(g: CanvasRenderingContext2D, t: number, live: boolean) {
    if (!live) return;   // the ridges are painted once in paintBg
    const { x, y, w } = this.lh, beam = Math.cos(t * 0.9), flash = Math.pow(Math.max(0, beam), 6);
    const lamp = g.createRadialGradient(x, y, 0, x, y, w * (1.5 + 4 * flash));
    lamp.addColorStop(0, `rgba(255,240,190,${0.65 + 0.35 * flash})`); lamp.addColorStop(1, 'rgba(255,240,190,0)');
    g.fillStyle = lamp; g.fillRect(x - w * 6, y - w * 6, w * 12, w * 12);
  }

  protected drawFlock(g: CanvasRenderingContext2D, t: number) {
    const { x, y } = this.flock, s = this.small ? 0.7 : 1;
    g.strokeStyle = C.ridges[2]; g.lineWidth = 1.6; g.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1, bx = x - row * 14 * s, by = y + side * row * 6 * s + Math.sin(t * 0.8 + i) * 1.5;
      const up = Math.sin(t * 7 + i * 1.3) * 2.2 * s, w = 4.5 * s;
      g.beginPath(); g.moveTo(bx - w, by - up); g.quadraticCurveTo(bx - w * 0.4, by - 1.5 * s, bx, by); g.quadraticCurveTo(bx + w * 0.4, by - 1.5 * s, bx + w, by - up); g.stroke();
    }
  }

  protected drawGlitter(g: CanvasRenderingContext2D, t: number) {
    const { h, sunX } = this, bottom = this.shore(sunX) - 3;
    g.lineCap = 'round';
    for (let i = 0; i < 56; i++) {
      const q = (i + 0.5) / 56, y = lerp(h + 1.5, bottom, Math.pow(q, 1.35)), dep = this.depth(y), spread = 6 + 150 * dep;
      for (let j = 0; j < 2; j++) {
        const x = sunX + (hash(i, 8 + j) - 0.5) * 2 * spread * (j === 0 ? 0.35 : 1), len = (6 + 50 * dep) * (0.5 + hash(i, 9 + j));
        const a = 0.35 + 0.65 * Math.max(0, noise(t * 1.4 + i * 0.37 + j * 5, i + j * 50));
        g.strokeStyle = `rgba(${C.glint},${a})`; g.lineWidth = 1.6 + 3.4 * dep;
        g.beginPath(); g.moveTo(x - len / 2, y); g.lineTo(x + len / 2, y); g.stroke();
      }
    }
  }

  protected drawWaves(g: CanvasRenderingContext2D, t: number) {
    const { W, h, M } = this, N = 5, period = 7.5;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < N; i++) {
      const p = frac(t / (N * period) + i / N), q = 0.03 + 0.97 * Math.pow(p, 2.1);
      const alpha = smooth(0, 0.2, p) * (1 - smooth(0.93, 1, p));
      if (alpha < 0.03) continue;
      const path = new Path2D(), breaking = smooth(0.7, 0.95, p), seed = i * 13 + Math.floor(t / (N * period) + i / N) * 7;
      let open = false;
      for (let x = -M; x <= W + M; x += 8) {
        const y0 = this.shore(x), y = h + (y0 - h) * q + Math.sin(x * 0.011 / (q + 0.3) + i * 2.3 + t * 0.5) * (0.8 + 4 * q * this.sc(y0)) + noise(x * 0.02, seed) * 2 * q * this.sc(y0);
        const on = noise(x * (0.006 / (q + 0.15)) + t * 0.05, seed + 3) > -0.15 - 0.9 * breaking;
        if (on && !open) { path.moveTo(x, y); open = true; } else if (on) path.lineTo(x, y); else open = false;
      }
      g.save(); g.translate(0, -(1.5 + 5 * q));
      g.strokeStyle = `rgba(${C.trough},${0.3 * alpha})`; g.lineWidth = 1.5 + 4 * q; g.stroke(path);
      g.restore();
      g.strokeStyle = `rgba(${C.crest},${(0.5 + 0.5 * breaking) * alpha})`; g.lineWidth = 1.6 + (4 + 7 * breaking) * q; g.stroke(path);
    }
  }

  protected drawBoat(g: CanvasRenderingContext2D, t: number) {
    const { W, h, small } = this;
    const x = W * (0.38 + 0.12 * Math.sin(t * 0.012)), y = h + 3 + Math.sin(t * 1.2) * 0.6, s = small ? 0.7 : 1.1;
    g.fillStyle = C.ridges[2]; g.beginPath(); g.moveTo(x - 11 * s, y - 2 * s); g.lineTo(x + 11 * s, y - 2 * s); g.lineTo(x + 7 * s, y + 1.5 * s); g.lineTo(x - 8 * s, y + 1.5 * s); g.closePath(); g.fill();
    g.fillStyle = C.lighthouse; g.beginPath(); g.moveTo(x - 1 * s, y - 3 * s); g.lineTo(x - 1 * s, y - 22 * s); g.lineTo(x + 9 * s, y - 3 * s); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(x - 2.5 * s, y - 3 * s); g.lineTo(x - 2.5 * s, y - 17 * s); g.lineTo(x - 9 * s, y - 3 * s); g.closePath(); g.fill();
  }

  protected drawSwash(g: CanvasRenderingContext2D, t: number) {
    const { W, M } = this, sw = this.swash(t), step = 12;
    const xs: number[] = []; for (let x = -M; x <= W + M; x += step) xs.push(x);
    const wetPath = new Path2D();
    xs.forEach((x, i) => { const y = this.shore(x); if (i) wetPath.lineTo(x, y); else wetPath.moveTo(x, y); });
    for (let i = xs.length - 1; i >= 0; i--) { const x = xs[i], y0 = this.shore(x); wetPath.lineTo(x, y0 + this.wet * this.runUp() * this.sc(y0) * 1.05); }
    wetPath.closePath();
    g.fillStyle = `rgba(${C.wet},0.55)`; g.fill(wetPath);
    const fr = xs.map((x) => this.front(x, t)), sheet = new Path2D();
    xs.forEach((x, i) => { const y = this.shore(x) - 2; if (i) sheet.lineTo(x, y); else sheet.moveTo(x, y); });
    for (let i = xs.length - 1; i >= 0; i--) sheet.lineTo(xs[i], fr[i]);
    sheet.closePath();
    g.fillStyle = `rgba(${C.sheet},0.85)`; g.fill(sheet);
    const foam = new Path2D();
    xs.forEach((x, i) => {
      const y = fr[i], s = this.sc(y);
      if (i === 0) foam.moveTo(x, y);
      else foam.quadraticCurveTo(x - step / 2, y + (2 + 2.5 * hash(i, sw.k)) * s, x, y);
    });
    g.strokeStyle = C.foam; g.lineCap = 'round'; g.lineWidth = 3 + 4 * clamp(sw.r, 0, 1) * this.sc(this.shoreY); g.stroke(foam);
    if (!sw.rising) {
      g.fillStyle = C.foam;
      for (let i = 0; i < xs.length; i++) {
        const x = xs[i] + hash(i, sw.k + 3) * step, y0 = this.shore(x), s = this.sc(y0);
        const y = lerp(fr[i], y0 + this.wet * this.runUp() * s, hash(i, sw.k + 7));
        g.beginPath(); g.arc(x, y, 0.9 + s, 0, TAU); g.fill();
      }
    }
  }

  protected drawRock(g: CanvasRenderingContext2D, r: Rock, t: number) {
    g.fillStyle = C.rock; g.beginPath();
    r.pts.forEach(([x, y], i) => (i ? g.lineTo(r.x + x, r.y + y) : g.moveTo(r.x + x, r.y + y)));
    g.closePath(); g.fill();
    // the sunlit top facet, a second flat tone
    g.fillStyle = C.rockTop; g.beginPath();
    for (let i = 2; i <= 6; i++) { const [x, y] = r.pts[i]; if (i === 2) g.moveTo(r.x + x * 0.85, r.y + y * 0.92); else g.lineTo(r.x + x * 0.85, r.y + y * 0.92); }
    g.lineTo(r.x + r.pts[6][0] * 0.5, r.y + r.pts[6][1] * 0.45); g.lineTo(r.x + r.pts[2][0] * 0.5, r.y + r.pts[2][1] * 0.45); g.closePath(); g.fill();
    const sw = this.swash(t);
    g.strokeStyle = `rgba(255,242,234,${0.55 + 0.4 * clamp(sw.r, 0, 1)})`; g.lineWidth = 3;
    g.beginPath(); g.ellipse(r.x, r.y + 1, r.r * 1.35, r.r * 0.22, 0, 0, Math.PI); g.stroke();
  }

  protected drawBurrow(g: CanvasRenderingContext2D, c: Crab) {
    const s = this.sc(c.hy), u = 20 * s;
    g.fillStyle = C.sand[0]; g.beginPath(); g.ellipse(c.hx + u * 0.9, c.hy + u * 0.1, u * 0.9, u * 0.28, 0, 0, TAU); g.fill();
    g.fillStyle = '#7a4a3e'; g.beginPath(); g.ellipse(c.hx, c.hy, u * 0.62, u * 0.24, 0, 0, TAU); g.fill();
  }

  protected drawCrab(g: CanvasRenderingContext2D, c: Crab) {
    const s = this.sc(c.y), u = 20 * s, lw = Math.max(2.4, u * 0.2), t = this.time;
    const moving = (c.state === 'dash' || c.state === 'flee') && Math.hypot(c.vx, c.vy) > 4;
    g.save(); g.translate(c.x, c.y);
    if (c.sink > 0) { g.beginPath(); g.rect(-5 * u, -6 * u, 10 * u, 6 * u); g.clip(); g.translate(0, c.sink * 2.2 * u); }
    if (c.sink < 0.3) { g.fillStyle = `rgba(${C.shadow},0.28)`; g.beginPath(); g.ellipse(clamp((c.x - this.sunX) / this.W * 2, -0.8, 0.8) * 0.8 * u, 0.45 * u, 2.2 * u, 0.5 * u, 0, 0, TAU); g.fill(); }
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = C.crabLeg; g.lineWidth = lw;
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
      const ph = c.leg + k * Math.PI * 0.5 + (k % 2) * Math.PI + (side > 0 ? 0 : Math.PI);
      const hip = -u * (0.95 - k * 0.12), kx = side * u * (1.2 + k * 0.07), ky = hip - u * (0.5 - k * 0.05);
      let fx = side * u * (1.55 + k * 0.14) + (moving ? Math.sin(ph) * 0.32 * u : 0), fy = moving ? -Math.max(0, Math.cos(ph)) * 0.28 * u : 0;
      if (k === 3 && c.state === 'flee') { fx = side * u * 1.45; fy = -u * 1.0; }
      g.beginPath(); g.moveTo(side * u * 0.7, hip); g.lineTo(kx, ky); g.lineTo(fx, fy); g.stroke();
    }
    const by = -0.95 * u;
    g.fillStyle = C.crab; g.beginPath(); g.ellipse(0, by, u, 0.6 * u, 0, 0, TAU); g.fill();
    g.fillStyle = C.crabRim; g.beginPath(); g.ellipse(0, by - 0.18 * u, u * 0.7, 0.28 * u, 0, Math.PI, TAU); g.fill();   // the warm rim of light on its back
    for (const side of [-1, 1]) {
      const cs = side === c.big ? 1 : 0.62;
      let ax = side * u * 0.95, ay = -u * 0.45;
      if (c.state === 'feed') { const f = Math.max(0, Math.sin(t * 4.5 + (side > 0 ? 0 : Math.PI))); ax = lerp(ax, side * u * 0.28, f); ay = lerp(ay, -u * 0.8, f); }
      if (c.state === 'flee') ay -= u * 0.35;
      g.strokeStyle = C.crabLeg; g.lineWidth = lw; g.beginPath(); g.moveTo(side * u * 0.65, -u * 0.75); g.lineTo(side * u * 1.2, -u * 0.6); g.lineTo(ax, ay); g.stroke();
      g.fillStyle = C.crab; g.beginPath(); g.ellipse(ax, ay, 0.46 * u * cs, 0.32 * u * cs, side * 0.4, 0, TAU); g.fill();
    }
    const eh = (0.3 + 0.5 * c.eyes) * u;
    g.strokeStyle = C.dark; g.lineWidth = Math.max(1.6, u * 0.12); g.fillStyle = C.dark;
    for (const side of [-1, 1]) {
      const ex = side * u * 0.38, top = by - 0.45 * u - eh;
      g.beginPath(); g.moveTo(side * u * 0.3, by - 0.45 * u); g.lineTo(ex, top); g.stroke();
      g.beginPath(); g.ellipse(ex, top - 0.12 * u, 0.17 * u, 0.27 * u, 0, 0, TAU); g.fill();
    }
    g.restore();
  }

  protected drawPiper(g: CanvasRenderingContext2D, b: Piper) {
    const s = this.sc(b.y), u = 13 * s, d = b.dir;
    g.save(); g.translate(b.x, b.y);
    g.fillStyle = `rgba(${C.shadow},0.25)`; g.beginPath(); g.ellipse(0, 0.2 * u, 1.3 * u, 0.25 * u, 0, 0, TAU); g.fill();
    g.lineCap = 'round'; g.strokeStyle = C.dark; g.lineWidth = Math.max(1.2, 0.16 * u);
    const sw = b.moving ? Math.sin(b.leg) * 0.5 * u : 0;
    for (const o of [sw, -sw]) { g.beginPath(); g.moveTo(0, -0.9 * u); g.lineTo(o, 0); g.stroke(); }
    const peck = b.moving ? 0 : Math.pow(Math.max(0, Math.sin(b.peck)), 4);
    g.translate(0, -1.35 * u); g.rotate(d * (0.15 + peck * 0.5));
    g.fillStyle = C.piperBelly; g.beginPath(); g.ellipse(0, 0.1 * u, 1.05 * u, 0.55 * u, 0, 0, TAU); g.fill();
    g.fillStyle = C.piperBack; g.beginPath(); g.ellipse(-d * 0.15 * u, -0.15 * u, 1.0 * u, 0.42 * u, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(d * 0.95 * u, -0.45 * u, 0.4 * u, 0, TAU); g.fill();
    g.strokeStyle = C.dark; g.lineWidth = Math.max(1.2, 0.14 * u); g.beginPath(); g.moveTo(d * 1.3 * u, -0.4 * u); g.lineTo(d * 2.1 * u, -0.15 * u); g.stroke();
    g.restore();
  }

  protected drawGullGround(g: CanvasRenderingContext2D, b: Gull) {
    const s = this.sc(b.y), v = 17 * s, d = b.dir;
    const walking = b.mode === 'ground' && b.act === 'walk';
    const hop = b.mode === 'takeoff' ? Math.sin(clamp(1 - b.timer / 0.4, 0, 1) * Math.PI) * v * 1.2 : 0;
    g.save(); g.translate(b.x, b.y);
    g.fillStyle = `rgba(${C.shadow},${0.26 - (hop / v) * 0.05})`; g.beginPath(); g.ellipse(clamp((b.x - this.sunX) / this.W * 2, -0.8, 0.8) * 1.2 * v, 0.3 * v, 2.2 * v, 0.4 * v, 0, 0, TAU); g.fill();
    g.translate(0, -hop);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const la = walking ? Math.sin(b.walk) * 0.4 * v : 0;
    g.strokeStyle = C.gullLeg; g.lineWidth = Math.max(1.6, 0.18 * v);
    for (const o of [la, -la]) { g.beginPath(); g.moveTo(-d * 0.1 * v, -1.05 * v); g.lineTo(-d * 0.1 * v + o, 0); g.lineTo(-d * 0.1 * v + o + d * 0.35 * v, 0); g.stroke(); }
    if (b.mode === 'takeoff' || b.mode === 'land') { g.save(); g.translate(0, -1.8 * v); this.wingPair(g, v, b.lift); g.restore(); }
    g.save(); g.translate(0, -1.75 * v); g.rotate(-0.14 * d);
    g.fillStyle = C.gull; g.beginPath(); g.ellipse(0, 0, 1.55 * v, 0.8 * v, 0, 0, TAU); g.fill();
    g.fillStyle = C.gullWing; g.beginPath(); g.ellipse(-d * 0.3 * v, -0.22 * v, 1.35 * v, 0.48 * v, 0, 0, TAU); g.fill();
    g.fillStyle = C.dark; g.beginPath(); g.moveTo(-d * 1.2 * v, -0.4 * v); g.lineTo(-d * 2.3 * v, -0.1 * v); g.lineTo(-d * 1.25 * v, 0.12 * v); g.closePath(); g.fill();
    g.restore();
    const f = frac(b.walk / Math.PI), bob = walking ? (f < 0.3 ? f / 0.3 : 1 - (f - 0.3) / 0.7) : 0;
    const peck = b.mode === 'ground' && b.act === 'peck' ? Math.pow(Math.max(0, Math.sin(b.timer * 7)), 3) : 0;
    const hx = d * lerp(1.3 * v + bob * 0.35 * v, 1.8 * v, peck), hy = lerp(-2.55 * v, -0.75 * v, peck);
    g.strokeStyle = C.gull; g.lineWidth = 0.8 * v; g.beginPath(); g.moveTo(d * 0.8 * v, -2.0 * v); g.lineTo(hx, hy); g.stroke();
    g.fillStyle = C.gull; g.beginPath(); g.arc(hx, hy, 0.55 * v, 0, TAU); g.fill();
    g.fillStyle = C.bill; g.beginPath(); g.moveTo(hx + d * 0.45 * v, hy - 0.12 * v); g.lineTo(hx + d * 1.3 * v, hy + 0.08 * v); g.lineTo(hx + d * 0.45 * v, hy + 0.2 * v); g.closePath(); g.fill();
    g.fillStyle = C.billSpot; g.beginPath(); g.arc(hx + d * 1.0 * v, hy + 0.14 * v, 0.09 * v, 0, TAU); g.fill();
    g.fillStyle = C.dark; g.beginPath(); g.arc(hx + d * 0.18 * v, hy - 0.14 * v, 0.11 * v, 0, TAU); g.fill();
    g.restore();
  }

  protected wingPair(g: CanvasRenderingContext2D, v: number, lift: number) {
    const tipY = -lift * 2.3 * v, elbowY = -lift * 1.0 * v;
    for (const side of [-1, 1]) {
      g.fillStyle = C.gullUnder; g.beginPath();
      g.moveTo(side * 0.3 * v, -0.2 * v); g.lineTo(side * 1.5 * v, elbowY - 0.25 * v); g.lineTo(side * 3.3 * v, tipY); g.lineTo(side * 1.6 * v, elbowY + 0.45 * v); g.lineTo(side * 0.25 * v, 0.35 * v);
      g.closePath(); g.fill();
      g.fillStyle = C.dark; g.beginPath();
      g.moveTo(side * 2.6 * v, lerp(elbowY, tipY, 0.62) - 0.15 * v); g.lineTo(side * 3.3 * v, tipY); g.lineTo(side * 2.5 * v, lerp(elbowY, tipY, 0.6) + 0.3 * v); g.closePath(); g.fill();
    }
  }

  protected drawGullFlying(g: CanvasRenderingContext2D, x: number, y: number, s: number, dir: number, lift: number, vy: number) {
    const v = 15 * s;
    g.save(); g.translate(x, y); g.rotate(clamp(vy / (90 * s), -0.3, 0.3) * dir);
    this.wingPair(g, v, lift);
    g.scale(dir, 1);
    g.fillStyle = C.gull;
    g.beginPath(); g.ellipse(0, 0.1 * v, 1.25 * v, 0.45 * v, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(1.2 * v, -0.15 * v, 0.42 * v, 0, TAU); g.fill();
    g.fillStyle = C.bill; g.beginPath(); g.moveTo(1.55 * v, -0.2 * v); g.lineTo(2.15 * v, -0.05 * v); g.lineTo(1.55 * v, 0.05 * v); g.closePath(); g.fill();
    g.fillStyle = C.dark; g.beginPath(); g.moveTo(-1.1 * v, -0.05 * v); g.lineTo(-1.7 * v, 0.1 * v); g.lineTo(-1.1 * v, 0.3 * v); g.closePath(); g.fill();
    g.restore();
  }

  /** The palm is the nearest layer, so it is the darkest: a flat plum silhouette against the warm sky. */
  protected drawPalm(g: CanvasRenderingContext2D, t: number) {
    const { W, H, small } = this;
    const base: [number, number] = small ? [W * 1.06, H * 0.48] : [W * 1.04, H * 1.04];
    const crown: [number, number] = small ? [W * 0.9, H * 0.05] : [W * 0.91, H * 0.12];
    const ctrl: [number, number] = small ? [W * 1.02, H * 0.25] : [W * 1.0, H * 0.55];
    const gust = 0.5 + 0.5 * noise(t * 0.22, 77);
    const cx = crown[0] + Math.sin(t * 0.9) * 0.012 * W * (0.5 + gust), cy = crown[1];
    const at = (u: number): [number, number] => { const m = 1 - u; return [m * m * base[0] + 2 * m * u * ctrl[0] + u * u * cx, m * m * base[1] + 2 * m * u * ctrl[1] + u * u * cy]; };
    const wBase = small ? 14 : 30, wTop = small ? 7 : 14;
    const left: [number, number][] = [], right: [number, number][] = [];
    for (let i = 0; i <= 30; i++) {
      const u = i / 30, [x, y] = at(u), [x2, y2] = at(Math.min(1, u + 0.01)), l = Math.hypot(x2 - x, y2 - y) || 1, nx = -(y2 - y) / l, ny = (x2 - x) / l, w = lerp(wBase, wTop, u) / 2;
      left.push([x + nx * w, y + ny * w]); right.push([x - nx * w, y - ny * w]);
    }
    g.fillStyle = C.palm; g.beginPath();
    left.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i][0], right[i][1]);
    g.closePath(); g.fill();
    const L = small ? W * 0.22 : W * 0.15;
    const angles = [-2.95, -2.55, -2.15, -1.75, -1.3, -0.85, -0.35, 0.15, 2.6];
    g.lineCap = 'round';
    angles.forEach((a0, i) => {
      const a = a0 + (0.05 + 0.07 * gust) * Math.sin(t * 1.3 + i * 0.9) + gust * 0.05, len = L * (0.75 + 0.35 * hash(i, 5));
      let x = cx, y = cy, dx = Math.cos(a), dy = Math.sin(a);
      const spine: [number, number][] = [[x, y]];
      for (let j = 1; j <= 12; j++) { dy += 0.09 + 0.02 * gust; const l = Math.hypot(dx, dy); dx /= l; dy /= l; x += (dx * len) / 12; y += (dy * len) / 12; spine.push([x, y]); }
      g.strokeStyle = C.palmLeaf[i % 2];
      for (let j = 1; j < spine.length; j++) {
        const [px, py] = spine[j], [qx, qy] = spine[j - 1], tx = px - qx, ty = py - qy, tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl;
        const ll = len * 0.2 * (1 - j / 13) + 4, flutter = Math.sin(t * 6 + i + j) * 0.12 * gust;
        g.lineWidth = (small ? 2.2 : 3.6) * (1 - j / 16);
        for (const side of [-1, 1]) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + (nx * side - (tx / tl) * 0.55 + flutter) * ll, py + (ny * side - (ty / tl) * 0.55 + 0.35) * ll); g.stroke(); }
      }
      g.lineWidth = small ? 2.2 : 3.6;
      g.beginPath(); spine.forEach(([sx, sy], j) => (j ? g.lineTo(sx, sy) : g.moveTo(sx, sy))); g.stroke();
    });
    g.fillStyle = C.palm;
    for (const [dx, dy] of [[-7, 9], [5, 11], [-1, 15]]) { const k = small ? 0.5 : 1; g.beginPath(); g.arc(cx + dx * k, cy + dy * k, 6.5 * k, 0, TAU); g.fill(); }
  }
}
