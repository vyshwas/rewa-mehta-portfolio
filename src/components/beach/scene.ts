// A beach at golden hour, seen straight on: you stand on the sand looking out to sea. Drawn as a field of tiny dots.
//
// Composition (what a photographer would do):
//  - A level horizon on the upper third; the sun low over the sea, a little right of centre, so its glitter path runs
//    straight down the water toward you. The light is behind the scene: shadows fall toward the camera, edges glow.
//  - Waves are horizontal bands that spread apart and grow as they come closer, then break and run up the sand.
//  - Layers for depth: a palm leaning in from the right edge (nearest), crabs, gulls, sandpipers, rocks and shells on
//    the sand, then the sea, a sailboat, a distant flock, and a hazy headland with a lighthouse on the horizon.
//  - The camera drifts slowly and leans toward the pointer; near layers move more than far ones (parallax).
//
// Animals (based on how they actually move):
//  - Ghost crabs sprint sideways in short bursts, stop dead, stand with eyes up or pick at the sand, flee waves and the
//    pointer into their burrows (back legs held up in a sprint), and peek out before coming out again.
//  - Sandpipers chase the water: they run down the wet sand behind a retreating wave, probe it with quick pecks, and
//    scurry up the beach ahead of the next one.
//  - Gulls fly with a few flaps and then a long glide; one skims low over the water. One gull walks the sand with a
//    head bob, pecks, looks around, and takes off (a hop and fast flaps) when disturbed, then lands somewhere else.
//
// Rendering: the scene is painted in colour at low resolution, shrunk so each pixel is one dot, then scaled back up and
// cut into round dots by a repeating mask, over a faint wash of the same picture.

export interface Box { left: number; top: number; right: number; bottom: number }

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const frac = (v: number) => v - Math.floor(v);
const hash = (a: number, b = 0) => frac(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Smooth 1D value noise in [-1, 1]. */
const noise = (t: number, seed: number) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return lerp(hash(i, seed), hash(i + 1, seed), u) * 2 - 1; };

const INK = '24,28,38';
const ink = (a: number) => `rgba(${INK},${a})`;
const PAGE = '244,247,251';
const WAVE_PERIOD = 7.5;

type CrabState = 'idle' | 'feed' | 'dash' | 'flee' | 'hide' | 'peek' | 'emerge';
export interface Crab {
  id: number; x: number; y: number; vx: number; vy: number; tx: number; ty: number; hx: number; hy: number;
  state: CrabState; timer: number; leg: number; eyes: number; sink: number; dir: number; big: number;
  color: string; legColor: string; fast: boolean; lastTrack: number;
}
type GullMode = 'ground' | 'takeoff' | 'fly' | 'land';
type GullAct = 'stand' | 'walk' | 'peck' | 'look';
export interface Gull {
  id: number; x: number; y: number; s: number; dir: number; vy: number;
  flap: number; lift: number; flapping: boolean; beats: number; glide: number;
  mode: GullMode; act: GullAct; timer: number; tx: number; ty: number; walk: number; groundTime: number;
  path: [number, number][] | null; pt: number; dur: number; offscreen: number; baseY: number; low: boolean; landY: number;
}
export interface Piper { x: number; y: number; tx: number; off: number; leg: number; peck: number; dir: number; moving: boolean; wander: number }
interface Drop { x: number; y: number; vx: number; vy: number; life: number; r: number }
interface Track { x: number; y: number; born: number; s: number }
export interface Rock { x: number; y: number; r: number; pts: [number, number][] }

export class BeachScene {
  readonly pointer = { x: -1e4, y: -1e4, active: false };
  time = 0;
  protected ctx: CanvasRenderingContext2D;   // the colour painting (two pixels per dot)
  protected out: CanvasRenderingContext2D;   // the visible canvas
  protected src = document.createElement('canvas');
  protected dots = document.createElement('canvas');   // one pixel per dot
  protected dctx: CanvasRenderingContext2D;
  protected layer = document.createElement('canvas');  // the dots, full size
  protected lctx: CanvasRenderingContext2D;
  protected mask: CanvasPattern | null = null;
  protected veil: HTMLCanvasElement | null = null;
  protected outDpr = 1; protected D = 3; protected k = 0.66; protected flip = 0;
  /** Whether this look is drawn as dots (the flat look paints straight onto the visible canvas instead). */
  protected usesDots = true;

  protected W = 0; protected H = 0; protected h = 0; protected shoreY = 0; protected small = false;
  protected sunX = 0; protected sunY = 0; protected sunR = 30;
  protected readonly M = 40;   // overscan around cached layers, so the camera can drift without showing an edge
  protected cache: HTMLCanvasElement | null = null;     // the ground: sea base, sand and what lies on it
  protected bgCache: HTMLCanvasElement | null = null;   // the sky, the sun and the far headland
  protected avoid: Box[] = [];
  protected crabs: Crab[] = [];
  protected gulls: Gull[] = [];
  protected pipers: Piper[] = [];
  protected flock = { x: 0, y: 0, v: 9 };
  protected clouds: { x: number; y: number; s: number; v: number }[] = [];
  protected rocks: Rock[] = [];
  protected drops: Drop[] = [];
  protected tracks: Track[] = [];
  protected cam = { x: 0, y: 0 };
  protected wet = 0; protected lastWave = -1;

  constructor(protected canvas: HTMLCanvasElement) {
    const o = canvas.getContext('2d'), c = this.src.getContext('2d'), d = this.dots.getContext('2d'), l = this.layer.getContext('2d');
    if (!o || !c || !d || !l) throw new Error('no 2d context');
    this.out = o; this.ctx = c; this.dctx = d; this.lctx = l;
  }

  // ---- geometry -------------------------------------------------------------------------------------------
  /** 0 at the horizon, 1 at the bottom edge. */
  protected depth(y: number) { return clamp((y - this.h) / Math.max(1, this.H - this.h), 0, 1); }
  /** How big a thing at screen height y is drawn (perspective). */
  protected sc(y: number) { return this.small ? 0.45 + 0.9 * this.depth(y) : 0.3 + 1.2 * this.depth(y); }
  /** Where the sea meets the sand in column x: nearly level, with a gentle curve. */
  protected shore(x: number) { return this.shoreY + this.H * 0.018 * Math.sin((x / this.W) * Math.PI * 1.3 + 0.4); }
  /** The swash: each wave runs up the sand quickly, then slides back. Every third wave is a bigger one. */
  protected swash(t: number) {
    const k = Math.floor(t / WAVE_PERIOD), tau = t / WAVE_PERIOD - k;
    const big = k % 3 === 0 ? 1.5 : 0.85 + 0.25 * hash(k, 4);
    const r = tau < 0.28 ? 1 - Math.pow(1 - tau / 0.28, 2.2) : 1 - smooth(0.28, 1, tau);
    return { r: r * big, rising: tau < 0.28, k, big };
  }
  protected runUp() { return this.small ? 14 : 34; }
  /** The leading edge of the swash in column x. */
  protected front(x: number, t: number) {
    const sw = this.swash(t), y0 = this.shore(x);
    return y0 + sw.r * this.runUp() * this.sc(y0) * (0.8 + 0.3 * noise(x * 0.01 + sw.k * 3.1, 5));
  }

  // ---- text avoidance ---------------------------------------------------------------------------------------
  setAvoid(boxes: Box[]) {
    this.avoid = boxes; this.buildVeil();
    // The text may have moved onto an animal (first measure, resize, font load): move it somewhere free.
    for (const c of this.crabs) if (this.blocked(c.x, c.y, 30 * this.sc(c.y))) {
      const [x, y] = this.place(c.x, c.y, c.id); c.x = c.tx = c.hx = x; c.y = c.ty = c.hy = y; c.state = 'idle'; c.timer = 1;
    }
    const b = this.gulls[2];
    if (b && b.mode === 'ground' && this.blocked(b.x, b.y, 40 * this.sc(b.y))) { const [x, y] = this.place(b.x, b.y, 7); b.x = b.tx = x; b.y = b.ty = y; b.act = 'stand'; }
  }
  /** A soft wash of the page colour behind the text, so words stay readable over the picture. */
  protected buildVeil() {
    const { W, H } = this;
    if (!W) return;
    const v = document.createElement('canvas'), q = 0.25;
    v.width = Math.ceil(W * q); v.height = Math.ceil(H * q);
    const g = v.getContext('2d');
    if (!g) return;
    g.scale(q, q); g.filter = 'blur(10px)'; g.fillStyle = `rgba(${PAGE},0.62)`;
    for (const b of this.avoid) g.fillRect(b.left - 22, b.top - 18, b.right - b.left + 44, b.bottom - b.top + 36);
    this.veil = v;
  }
  protected blocked(x: number, y: number, pad: number) {
    for (const b of this.avoid) if (x > b.left - pad && x < b.right + pad && y > b.top - pad * 1.4 && y < b.bottom + pad * 0.6) return true;
    return false;
  }
  protected walkable(x: number, y: number) {
    const s = this.sc(y);
    return x > 30 && x < this.W - 30 && y < this.H * 0.95 && y > this.shore(x) + 16 * s && !this.blocked(x, y, 30 * s);
  }
  /** A free spot on the sand near (wx, wy). */
  protected place(wx: number, wy: number, id: number): [number, number] {
    const { W, H } = this;
    if (this.walkable(wx, wy)) return [wx, wy];
    for (let gy = H * 0.94; gy > this.shoreY; gy -= 18) for (let gx = W - 40; gx > 40; gx -= 26) if (this.walkable(gx - id * 90, gy)) return [gx - id * 90, gy];
    const x = W * (0.3 + 0.35 * (id % 2));
    return [x, this.shore(x) + 30 * this.sc(this.shore(x) + 30)];
  }

  // ---- layout -----------------------------------------------------------------------------------------------
  /** Pixels of painting per CSS pixel: two per dot, which are then averaged down into one dot. */
  protected paintScale() { return 2 / this.D; }

  resize(w: number, h: number, outDpr: number) {
    this.W = w; this.H = h; this.outDpr = outDpr; this.small = w < 700;
    this.D = w >= 1700 ? 4 : 3;       // dot spacing in CSS pixels
    this.k = this.paintScale();
    if (this.small) { this.h = h * 0.2; this.shoreY = h * 0.335; this.sunX = w * 0.62; this.sunR = 18; }
    else { this.h = h * 0.38; this.shoreY = h * 0.585; this.sunX = w * 0.64; this.sunR = clamp(w * 0.035, 28, 64); }
    this.sunY = this.h - this.sunR * 1.35;
    this.canvas.width = Math.round(w * outDpr); this.canvas.height = Math.round(h * outDpr);
    if (this.usesDots) {
      const dw = Math.ceil(w / this.D), dh = Math.ceil(h / this.D);
      this.src.width = dw * 2; this.src.height = dh * 2;
      this.dots.width = dw; this.dots.height = dh;
      this.layer.width = this.canvas.width; this.layer.height = this.canvas.height;
      // the dot mask: one round dot per cell, repeated; scaled so its period is exactly one dot
      const period = this.D * outDpr, P = Math.ceil(period), m = document.createElement('canvas');
      m.width = P; m.height = P;
      const mc = m.getContext('2d');
      if (mc) { mc.fillStyle = '#000'; mc.beginPath(); mc.arc(P / 2, P / 2, P * 0.4, 0, TAU); mc.fill(); }
      this.mask = this.lctx.createPattern(m, 'repeat');
      this.mask?.setTransform(new DOMMatrix().scale(period / P));
    }
    this.paintCache();
    this.paintBg();
    this.seed();
    this.buildVeil();
  }

  protected seed() {
    const { W, H, small, h } = this;
    this.clouds = small
      ? [{ x: W * 0.15, y: h * 0.45, s: 0.55, v: 3 }, { x: W * 0.75, y: h * 0.3, s: 0.4, v: 2 }]
      : [{ x: W * 0.14, y: h * 0.3, s: 1.1, v: 4 }, { x: W * 0.46, y: h * 0.14, s: 0.75, v: 2.6 }, { x: W * 0.82, y: h * 0.5, s: 0.5, v: 1.8 }];
    const spots: [number, number][] = small ? [[0.14, 0.41], [0.86, 0.42]] : [[0.72, 0.9], [0.86, 0.75]];
    const colors = ['#e2552c', '#f08a45'], legs = ['#a8381a', '#b9602a'];
    this.crabs = spots.map(([fx, fy], id) => {
      const [x, y] = this.place(W * fx, H * fy, id);
      const s = this.sc(y), [hx, hy] = this.place(x + (id ? -1 : 1) * 50 * s, y + 8 * s, id);
      return { id, x, y, vx: 0, vy: 0, tx: x, ty: y, hx, hy, state: 'idle' as CrabState, timer: 0.6 + id * 1.3, leg: 0, eyes: 1, sink: 0, dir: 1, big: id ? -1 : 1, color: colors[id], legColor: legs[id], fast: false, lastTrack: 0 };
    });
    const base = (id: number, low: boolean): Gull => ({
      id, x: W * (low ? 0.75 : 0.2), y: 0, s: 1, dir: low ? -1 : 1, vy: 0, flap: 0, lift: 0.2, flapping: true, beats: 4, glide: 0,
      mode: 'fly', act: 'stand', timer: 0, tx: 0, ty: 0, walk: 0, groundTime: 0, path: null, pt: 0, dur: 1, offscreen: 0, baseY: 0, low, landY: 0,
    });
    const high = base(0, false), low = base(1, true);
    this.launch(high, false); high.x = W * 0.22;
    this.launch(low, false); low.x = W * 0.78;
    const [gx, gy] = this.place(W * (small ? 0.45 : 0.64), H * (small ? 0.4 : 0.82), 3);
    const walker: Gull = { ...base(2, false), x: gx, y: gy, mode: 'ground', act: 'stand', timer: 1.5, tx: gx, ty: gy, dir: -1, flapping: false, lift: 0 };
    this.gulls = [high, low, walker];
    // sandpipers keep to the stretch of shore on the right, clear of the text
    const x0 = small ? 0.55 : 0.64;
    this.pipers = [0, 1, 2].map((i) => {
      const x = W * (x0 + i * 0.05);
      return { x, y: this.shore(x) + 20, tx: x, off: 5 + i * 5, leg: i, peck: 0, dir: 1, moving: false, wander: 2 + i };
    });
    this.flock = { x: W * 0.3, y: h * 0.62, v: 9 };
    this.rocks = [];
    if (!small) {
      const rx = W * 0.9, ry = this.shore(rx) + 8;
      for (const [dx, dy, rr] of [[0, 0, 1], [-52, 12, 0.6], [46, 8, 0.5]] as [number, number, number][]) {
        const y = ry + dy, r = 40 * rr * this.sc(y), pts: [number, number][] = [];
        for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI, q = 0.78 + 0.3 * hash(i, rr * 9); pts.push([Math.cos(a) * r * 1.3 * q, Math.sin(a) * r * q]); }
        this.rocks.push({ x: rx + dx, y, r, pts });
      }
    }
    this.tracks = []; this.drops = [];
  }

  /** Send a flying gull across: high in the sky, or low over the water. */
  protected launch(b: Gull, offscreen = true) {
    const { W, H, h, small } = this;
    b.dir = Math.random() < 0.5 ? 1 : -1;
    if (b.low) { b.s = (small ? 0.4 : 0.5) + Math.random() * 0.2; b.baseY = lerp(h, this.shoreY, 0.25 + Math.random() * 0.2) - 14; }
    else { b.s = (small ? 0.6 : 0.85) + Math.random() * (small ? 0.25 : 0.5); b.baseY = small ? H * (0.06 + Math.random() * 0.06) : H * (0.1 + Math.random() * 0.14); }
    b.y = b.baseY; b.x = offscreen ? (b.dir > 0 ? -90 : W + 90) : b.x; b.flapping = true; b.beats = 4; b.flap = 0; b.offscreen = 0;
  }

  // ---- simulation -------------------------------------------------------------------------------------------
  protected groundOff() { return { x: -this.cam.x * 14, y: -this.cam.y * 5 }; }

  step(dt: number) {
    this.time += dt;
    const t = this.time, p = this.pointer, { W, H } = this;
    // The camera drifts on its own, and leans toward the pointer when there is one.
    const tx = p.active ? clamp(p.x / W - 0.5, -0.5, 0.5) : 0.4 * Math.sin(t * 0.07);
    const ty = p.active ? clamp(p.y / H - 0.5, -0.5, 0.5) : 0.3 * Math.sin(t * 0.05 + 1);
    const ease = 1 - Math.exp(-dt * 1.8);
    this.cam.x += (tx - this.cam.x) * ease; this.cam.y += (ty - this.cam.y) * ease;

    for (const c of this.clouds) { c.x += c.v * dt; if (c.x - 120 * c.s > W + 60) c.x = -150 * c.s; }
    this.flock.x += this.flock.v * dt; if (this.flock.x > W + 80) this.flock.x = -80;

    const sw = this.swash(t);
    this.wet = Math.max(this.wet - dt * 0.05, sw.r);
    if (sw.k !== this.lastWave) { if (this.lastWave >= 0) this.splash(sw.big > 1.2 ? 34 : 10); this.lastWave = sw.k; }
    for (const d of this.drops) { d.vy += 520 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt; }
    this.drops = this.drops.filter((d) => d.life > 0);
    this.tracks = this.tracks.filter((k) => t - k.born < 7);

    const go = this.groundOff(), gp = { x: p.x - go.x, y: p.y - go.y, active: p.active };
    for (const c of this.crabs) this.stepCrab(c, dt, gp, sw.rising);
    this.stepFlier(this.gulls[0], dt);
    this.stepFlier(this.gulls[1], dt);
    this.stepWalker(this.gulls[2], dt, gp, sw.rising);
    this.pipers.forEach((b, i) => this.stepPiper(b, i, dt, gp));
  }

  protected splash(n: number) {
    if (!this.rocks.length) return;
    const r = this.rocks[0], s = this.sc(r.y);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, v = (120 + Math.random() * 200) * s * (n > 20 ? 1.2 : 0.7);
      this.drops.push({ x: r.x + (Math.random() - 0.5) * r.r * 2, y: r.y - r.r * 0.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.9 + Math.random() * 0.6, r: (1.2 + Math.random() * 2) * s });
    }
  }

  protected stepCrab(c: Crab, dt: number, gp: { x: number; y: number; active: boolean }, rising: boolean) {
    const s = this.sc(c.y), t = this.time;
    const near = gp.active && Math.hypot(c.x - gp.x, (c.y - gp.y) * 1.5) < 150 * s;
    const nearHole = gp.active && Math.hypot(c.hx - gp.x, (c.hy - gp.y) * 1.5) < 170 * s;
    switch (c.state) {
      case 'hide':
        c.sink = Math.min(1, c.sink + dt * 4); c.eyes = 0;
        if (nearHole) c.timer = 2.5 + hash(t, c.id) * 2.5;
        else if ((c.timer -= dt) <= 0) { c.state = 'peek'; c.timer = 1.4 + hash(t, 3) * 1.2; }
        return;
      case 'peek':
        c.sink = Math.max(0.72, c.sink - dt * 1.5); c.eyes = Math.min(1, c.eyes + dt * 3);
        if (nearHole) { c.state = 'hide'; c.timer = 2.5; }
        else if ((c.timer -= dt) <= 0) c.state = 'emerge';
        return;
      case 'emerge':
        c.sink -= dt * 2.2;
        if (c.sink <= 0) { c.sink = 0; c.state = 'idle'; c.timer = 0.8 + Math.random() * 1.4; }
        return;
    }
    if (near && c.state !== 'flee') { c.state = 'flee'; c.tx = c.hx; c.ty = c.hy; }
    // A wave coming up the sand: run up the beach, away from the water.
    if (c.state !== 'flee' && rising && c.y < this.front(c.x, t + 0.6) + 20 * s) {
      for (let i = 0; i < 10; i++) {
        const nx = c.x + (Math.random() - 0.5) * 80 * s, ny = this.front(nx, t + 0.6) + (50 + Math.random() * 50) * s;
        if (this.walkable(nx, ny)) { c.state = 'dash'; c.fast = true; c.tx = nx; c.ty = ny; break; }
      }
    }
    if (c.state === 'idle' || c.state === 'feed') {
      c.vx = c.vy = 0;
      c.eyes += ((c.state === 'feed' ? 0.45 : 1) - c.eyes) * Math.min(1, dt * 4);
      if ((c.timer -= dt) > 0) return;
      const r = Math.random();
      if (r < 0.55) {
        for (let i = 0; i < 12; i++) {
          const nx = c.x + (Math.random() < 0.5 ? -1 : 1) * (50 + Math.random() * 170) * s, ny = c.y + (Math.random() - 0.5) * 60 * s;
          if (this.walkable(nx, ny)) { c.state = 'dash'; c.fast = Math.random() < 0.3; c.tx = nx; c.ty = ny; return; }
        }
        c.timer = 1;
      } else if (r < 0.85) { c.state = 'feed'; c.timer = 2 + Math.random() * 2.5; }
      else { c.state = 'idle'; c.timer = 1 + Math.random() * 2; }
      return;
    }
    // dash / flee: a quick burst that accelerates hard and stops dead
    c.eyes = 1;
    const ex = c.tx - c.x, ey = c.ty - c.y, d = Math.hypot(ex, ey);
    if (d < 2.5 * s) {
      c.vx = c.vy = 0;
      if (c.state === 'flee') { c.x = c.hx; c.y = c.hy; c.state = 'hide'; c.timer = 3 + Math.random() * 2; }
      else { c.state = 'idle'; c.timer = 0.7 + Math.random() * 2.2; }
      return;
    }
    const vmax = (c.state === 'flee' ? 330 : c.fast ? 230 : 140) * s;
    const speed = Math.hypot(c.vx, c.vy), want = Math.min(vmax, Math.sqrt(2 * 2600 * s * d));
    const v = speed + clamp(want - speed, -5000 * s * dt, 2400 * s * dt);
    const nx = c.x + (ex / d) * v * dt, ny = c.y + (ey / d) * v * dt;
    if (c.state !== 'flee' && this.blocked(nx, ny, 26 * s)) { c.state = 'idle'; c.timer = 0.6; c.vx = c.vy = 0; return; }
    c.vx = (ex / d) * v; c.vy = (ey / d) * v; c.x = nx; c.y = ny; c.dir = ex >= 0 ? 1 : -1;
    c.leg += (v * dt) / (5 * s);
    if (c.leg - c.lastTrack > 2.2) { c.lastTrack = c.leg; this.tracks.push({ x: c.x, y: c.y, born: this.time, s }); if (this.tracks.length > 260) this.tracks.shift(); }
  }

  /** Sandpipers stay a step behind the water's edge: down the beach as a wave slides back, up it ahead of the next. */
  protected stepPiper(b: Piper, i: number, dt: number, gp: { x: number; y: number; active: boolean }) {
    const t = this.time, s = this.sc(b.y), { W, small } = this;
    const lo = W * (small ? 0.42 : 0.62), hi = W * (small ? 0.92 : 0.95);
    // drift along the shore as a loose group, and dart sideways away from the pointer
    if ((b.wander -= dt) <= 0) { b.tx = clamp(b.x + (Math.random() - 0.5) * 140 * s + (this.pipers[0].x - b.x) * 0.3, lo, hi); b.wander = 2 + Math.random() * 3; }
    if (gp.active && Math.hypot(b.x - gp.x, b.y - gp.y) < 110 * s) b.tx = clamp(b.x + (b.x >= gp.x ? 1 : -1) * 120 * s, lo, hi);
    const ty = this.front(b.x, t + 0.15) + (b.off + 4) * s;
    const ex = b.tx - b.x, ey = ty - b.y, d = Math.hypot(ex, ey);
    const vmax = 190 * s, v = Math.min(d / Math.max(dt, 1e-3), vmax);
    b.moving = d > 2.5 * s;
    if (b.moving) {
      b.x += (ex / (d || 1)) * v * dt; b.y += (ey / (d || 1)) * v * dt;
      if (Math.abs(ex) > 2) b.dir = ex > 0 ? 1 : -1;
      b.leg += (v * dt) / (2.2 * s); b.peck = 0;
    } else b.peck += dt * (5 + i);
  }

  /** Flap a few beats, then glide with the wings held out. */
  protected wings(b: Gull, dt: number, rate = 2.8) {
    if (b.flapping) {
      b.flap += dt * TAU * rate; b.lift = Math.sin(b.flap);
      if (b.flap >= TAU * b.beats) { b.flapping = false; b.flap = 0; b.glide = 1.4 + Math.random() * 2.8; }
    } else {
      b.lift += (0.24 + 0.05 * Math.sin(this.time * 3 + b.id) - b.lift) * Math.min(1, dt * 5);
      if ((b.glide -= dt) <= 0) { b.flapping = true; b.beats = 3 + Math.floor(Math.random() * 5); }
    }
  }

  protected stepFlier(b: Gull, dt: number) {
    const { W, H } = this;
    if (b.offscreen > 0) { if ((b.offscreen -= dt) <= 0) this.launch(b); return; }
    this.wings(b, dt);
    if (b.y > b.baseY + H * 0.04 && !b.flapping) { b.flapping = true; b.beats = 4; b.flap = 0; }
    const climb = b.flapping ? -16 : 10;
    b.vy += (climb * b.s - b.vy) * Math.min(1, dt * 1.4);
    b.y = clamp(b.y + b.vy * dt + noise(this.time * 0.3, b.id + 40) * 6 * dt, H * 0.04, b.baseY + H * 0.05);
    b.x += b.dir * (b.flapping ? 62 : 54) * b.s * dt;
    if (b.x < -100 || b.x > W + 100) b.offscreen = 2 + Math.random() * 6;
  }

  protected stepWalker(b: Gull, dt: number, gp: { x: number; y: number; active: boolean }, rising: boolean) {
    const t = this.time;
    if (b.mode === 'ground') {
      const s = this.sc(b.y);
      b.groundTime += dt;
      const scared = gp.active && Math.hypot(b.x - gp.x, (b.y - gp.y) * 1.4) < 170 * s;
      const wetFeet = rising && b.y < this.front(b.x, t + 0.5) + 10 * s;
      if (scared || b.groundTime > 26 + hash(b.id, 2) * 10) { this.takeoff(b, scared ? gp.x : b.x - b.dir); return; }
      if (wetFeet && b.act !== 'walk') { const [x, y] = this.place(b.x, this.front(b.x, t + 0.5) + 50 * s, 5); b.tx = x; b.ty = y; b.act = 'walk'; }
      if (b.act === 'walk') {
        const ex = b.tx - b.x, ey = b.ty - b.y, d = Math.hypot(ex, ey);
        if (d < 2) { b.act = 'stand'; b.timer = 0.8 + Math.random() * 1.6; return; }
        const v = 24 * s;
        b.x += (ex / d) * Math.min(d, v * dt); b.y += (ey / d) * Math.min(d, v * dt); b.dir = ex >= 0 ? 1 : -1;
        b.walk += dt * 7.5;
        return;
      }
      if ((b.timer -= dt) > 0) return;
      const r = Math.random();
      if (r < 0.45) {
        for (let i = 0; i < 10; i++) {
          const nx = b.x + (Math.random() - 0.5) * 220 * s, ny = b.y + (Math.random() - 0.5) * 50 * s;
          if (this.walkable(nx, ny)) { b.tx = nx; b.ty = ny; b.act = 'walk'; return; }
        }
        b.timer = 1;
      } else if (r < 0.75) { b.act = 'peck'; b.timer = 1.2 + Math.random() * 1.8; }
      else { b.act = 'look'; b.timer = 0.9 + Math.random(); if (Math.random() < 0.6) b.dir = -b.dir; }
      return;
    }
    if (b.mode === 'takeoff') {
      b.flap += dt * TAU * 4.4; b.lift = Math.sin(b.flap);
      if ((b.timer -= dt) <= 0) { b.mode = 'fly'; b.pt = 0; b.flapping = true; b.beats = 6; b.flap = 0; }
      return;
    }
    if (b.mode === 'fly' && b.path) {
      b.pt += dt / b.dur;
      const u = Math.min(1, b.pt), [p0, p1, p2, p3] = b.path, m = 1 - u;
      const x = m * m * m * p0[0] + 3 * m * m * u * p1[0] + 3 * m * u * u * p2[0] + u * u * u * p3[0];
      const y = m * m * m * p0[1] + 3 * m * m * u * p1[1] + 3 * m * u * u * p2[1] + u * u * u * p3[1];
      b.vy = (y - b.y) / Math.max(dt, 1e-3); if (Math.abs(x - b.x) > 0.01) b.dir = x > b.x ? 1 : -1; b.x = x; b.y = y;
      if (u < 0.2) { b.flapping = true; b.flap += dt * TAU * 3.2; b.lift = Math.sin(b.flap); }
      else if (u > 0.86) { b.flapping = false; b.lift += (0.95 + 0.08 * Math.sin(t * 18) - b.lift) * Math.min(1, dt * 8); }   // flare to land
      else this.wings(b, dt);
      if (u >= 1) { b.mode = 'land'; b.timer = 0.35; b.y = b.landY; }
      return;
    }
    if (b.mode === 'land') {
      b.lift += (-0.1 - b.lift) * Math.min(1, dt * 10);
      if ((b.timer -= dt) <= 0) { b.mode = 'ground'; b.act = 'stand'; b.timer = 1.2; b.groundTime = 0; b.tx = b.x; b.ty = b.y; }
    }
  }

  /** A hop and fast flaps, then a looping flight to a new spot on the sand, away from whatever scared it. */
  protected takeoff(b: Gull, fromX: number) {
    const { W, H } = this, v = 17 * this.sc(b.y);
    let lx = b.x, ly = b.y;
    for (let i = 0; i < 24; i++) {
      const nx = 60 + Math.random() * (W - 120), ny = this.shoreY + Math.random() * (H - this.shoreY);
      if (this.walkable(nx, ny) && Math.abs(nx - fromX) > 220 && Math.abs(nx - b.x) > 160) { lx = nx; ly = ny; break; }
    }
    const away = b.x >= fromX ? 1 : -1, top = this.small ? H * 0.05 : H * 0.08;
    const sy = b.y - 1.8 * v, ly2 = ly - 1.8 * 17 * this.sc(ly);
    b.landY = ly;
    b.path = [[b.x, sy], [b.x + away * 160, Math.max(top, sy - H * 0.32)], [lx - away * 200, Math.max(top, ly2 - H * 0.3)], [lx, ly2]];
    b.dur = 6 + Math.random() * 3; b.mode = 'takeoff'; b.timer = 0.4; b.dir = away; b.flap = 0;
  }

  // ---- static painting (cached) -------------------------------------------------------------------------------
  protected newLayer(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w * this.k)); cv.height = Math.max(1, Math.round(h * this.k));
    const g = cv.getContext('2d');
    if (g) { g.scale(this.k, this.k); g.translate(this.M, this.M); g.lineCap = 'round'; g.lineJoin = 'round'; }
    return [cv, g];
  }

  /** The sky, the sun and the far headland don't change, so they are painted once (with room for the camera). */
  protected paintBg() {
    const { W, h, M } = this, [cv, g] = this.newLayer(W + 2 * M, h + 2 * M);
    if (!g) return;
    const sky = g.createLinearGradient(0, 0, 0, h + 20);
    sky.addColorStop(0, '#4a82c4'); sky.addColorStop(0.5, '#8db5dc'); sky.addColorStop(0.82, '#f2c597'); sky.addColorStop(1, '#ffcb85');
    g.fillStyle = sky; g.fillRect(-M, -M, W + 2 * M, h + 2 * M);
    this.drawSun(g);
    this.drawDistant(g, 0, false);
    this.bgCache = cv;
  }

  protected paintCache() {
    const { W, H, h, M } = this, [cv, g] = this.newLayer(W + 2 * M, H + 2 * M);
    if (!g) return;
    const xs: number[] = []; for (let x = -M; x <= W + M; x += 8) xs.push(x);

    // sea: hazy at the horizon, deep near the shore, warm under the low sun
    const sea = new Path2D(); sea.moveTo(-M, h - 1); sea.lineTo(W + M, h - 1);
    for (let i = xs.length - 1; i >= 0; i--) sea.lineTo(xs[i], this.shore(xs[i]));
    sea.closePath();
    const sg = g.createLinearGradient(0, h, 0, this.shoreY + 10);
    sg.addColorStop(0, '#b7c6c8'); sg.addColorStop(0.1, '#6aa3c5'); sg.addColorStop(0.45, '#2d78aa'); sg.addColorStop(1, '#1b5f8c');
    g.fillStyle = sg; g.fill(sea);
    g.save(); g.clip(sea);
    const warm = g.createRadialGradient(this.sunX, h, 0, this.sunX, h, W * 0.3);
    warm.addColorStop(0, 'rgba(255,196,120,0.6)'); warm.addColorStop(1, 'rgba(255,196,120,0)');
    g.fillStyle = warm; g.fillRect(-M, h, W + 2 * M, H);
    // chop: short level dashes, finer toward the horizon
    for (let i = 0; i < 700; i++) {
      const x = -M + hash(i, 31) * (W + 2 * M), y = h + Math.pow(hash(i, 32), 1.5) * (this.shore(x) - h);
      if (y > this.shore(x) - 3) continue;
      const s = this.sc(y), len = 3 + 16 * s;
      g.strokeStyle = i % 3 ? 'rgba(14,52,86,0.32)' : 'rgba(255,255,255,0.35)'; g.lineWidth = 0.7 + 1.1 * s;
      g.beginPath(); g.moveTo(x - len / 2, y); g.lineTo(x + len / 2, y); g.stroke();
    }
    g.restore();

    // sand: wet and dark at the water, dry and warm toward the camera
    const sand = new Path2D(); sand.moveTo(-M, this.shore(-M));
    xs.forEach((x) => sand.lineTo(x, this.shore(x)));
    sand.lineTo(W + M, H + M); sand.lineTo(-M, H + M); sand.closePath();
    const sd = g.createLinearGradient(0, this.shoreY, 0, H);
    sd.addColorStop(0, '#d9b98a'); sd.addColorStop(0.25, '#eac38e'); sd.addColorStop(1, '#e3b277');
    g.fillStyle = sd; g.fill(sand);
    g.save(); g.clip(sand);
    const glow = g.createRadialGradient(this.sunX, this.shoreY, 0, this.sunX, this.shoreY, W * 0.5);
    glow.addColorStop(0, 'rgba(255,226,170,0.45)'); glow.addColorStop(1, 'rgba(255,226,170,0)');
    g.fillStyle = glow; g.fillRect(-M, this.shoreY, W + 2 * M, H);
    // the wrack line: seaweed left at the high-tide mark
    for (let x = -M; x < W + M; x += 5) {
      const y0 = this.shore(x), s = this.sc(y0), y = y0 + 2.2 * this.runUp() * s + noise(x * 0.03, 8) * 6 * s;
      if (hash(x, 9) < 0.45) continue;
      g.fillStyle = hash(x, 10) > 0.5 ? 'rgba(84,78,40,0.55)' : 'rgba(120,96,52,0.5)';
      g.beginPath(); g.ellipse(x, y, (1.4 + 2.6 * hash(x, 11)) * s, (0.7 + 1 * hash(x, 12)) * s, 0, 0, TAU); g.fill();
    }
    // wind ripples, side-lit by the low sun: a shadow line and a bright line, rows closer together far away
    for (let d = 0.33; d < 1.05; d *= 1.06) {
      const y = h + (H - h) * d, s = this.sc(y);
      for (let x = -M + hash(d * 99, 1) * 40 * s; x < W + M; x += (34 + 30 * hash(x, d * 7)) * s) {
        if (y < this.shore(x) + 2.6 * this.runUp() * s || hash(x, d * 13) < 0.35) continue;
        const len = (24 + 24 * hash(x, d * 3)) * s, yy = y + noise(x * 0.01, d * 50) * 4 * s;
        g.lineWidth = 0.8 + 0.8 * s;
        g.strokeStyle = 'rgba(146,100,52,0.34)';
        g.beginPath(); g.moveTo(x, yy); g.quadraticCurveTo(x + len / 2, yy - 3 * s, x + len, yy); g.stroke();
        g.strokeStyle = 'rgba(255,244,220,0.55)';
        g.beginPath(); g.moveTo(x, yy - 1.5 * s); g.quadraticCurveTo(x + len / 2, yy - 4.5 * s, x + len, yy - 1.5 * s); g.stroke();
      }
    }
    if (!this.small) {
      this.footprints(g);
      this.umbrella(g, W * 0.79, this.shore(W * 0.79) + 3.2 * this.runUp() * this.sc(this.shoreY));
      this.star(g, W * 0.7, H * 0.95);
      this.shell(g, W * 0.6, H * 0.92, 1);
      this.shell(g, W * 0.94, H * 0.96, -1);
      this.pebble(g, W * 0.8, H * 0.97, 1); this.pebble(g, W * 0.82, H * 0.985, 0.6);
    }
    g.restore();

    // ink: the horizon
    g.strokeStyle = ink(0.4); g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(-M, h); g.lineTo(W + M, h); g.stroke();
    this.cache = cv;
  }

  /** Footprints from the bottom of the frame down to the water under the sun: a leading line, and a bit of story. */
  protected footprints(g: CanvasRenderingContext2D) {
    const { W, H } = this;
    const A = [W * 0.6, H * 1.03], C = [W * 0.6, H * 0.75], B = [this.sunX - W * 0.02, this.shoreY + 30];
    const at = (t: number) => { const m = 1 - t; return [m * m * A[0] + 2 * m * t * C[0] + t * t * B[0], m * m * A[1] + 2 * m * t * C[1] + t * t * B[1]]; };
    let t = 0, i = 0;
    while (t < 1 && i < 240) {
      const [x, y] = at(t), [x2, y2] = at(Math.min(1, t + 0.01)), s = this.sc(y);
      if (y < this.shore(x) + 2.4 * this.runUp() * s) break;
      const seg = Math.hypot(x2 - x, y2 - y) || 0.01, dx = (x2 - x) / seg, dy = (y2 - y) / seg;
      const side = i % 2 ? 1 : -1, px = x - dy * side * 5 * s, py = y + dx * side * 2.4 * s;
      g.fillStyle = 'rgba(140,96,50,0.36)';
      g.beginPath(); g.ellipse(px + dx * 2.8 * s, py + dy * 1.8 * s, 2.5 * s, 1.3 * s, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(px - dx * 2.4 * s, py - dy * 1.4 * s, 1.9 * s, 1.1 * s, 0, 0, TAU); g.fill();
      t += (18 * s) / (seg / 0.01); i++;
    }
  }
  protected umbrella(g: CanvasRenderingContext2D, x: number, y: number) {
    const s = this.sc(y), r = 30 * s;
    g.fillStyle = 'rgba(90,60,30,0.24)'; g.beginPath(); g.ellipse(x - r * 0.5, y + r * 0.12, r * 1.2, r * 0.26, 0, 0, TAU); g.fill();
    g.fillStyle = '#5f9fc4'; g.beginPath(); g.moveTo(x + r * 0.1, y - r * 0.05); g.lineTo(x + r * 1.1, y - r * 0.05); g.lineTo(x + r * 0.9, y + r * 0.25); g.lineTo(x - r * 0.1, y + r * 0.25); g.closePath(); g.fill();
    g.strokeStyle = ink(0.6); g.lineWidth = 1; g.stroke();
    g.strokeStyle = ink(0.8); g.lineWidth = Math.max(1.4, 1.6 * s); g.beginPath(); g.moveTo(x, y); g.lineTo(x - r * 0.08, y - r * 1.55); g.stroke();
    const top = y - r * 1.55, canopy = new Path2D();
    canopy.moveTo(x - r * 1.05, top + r * 0.38); canopy.quadraticCurveTo(x - r * 0.1, top - r * 0.55, x + r * 0.95, top + r * 0.3);
    for (let i = 0; i < 4; i++) { const a = x + r * 0.95 - (i + 1) * r * 0.5, b = a + r * 0.25; canopy.quadraticCurveTo(b, top + r * 0.5, a, top + r * 0.34 + i * 0.02 * r); }
    canopy.closePath();
    g.save(); g.clip(canopy);
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#fff4e6' : '#e0573d'; g.fillRect(x - r * 1.1 + i * r * 0.36, top - r, r * 0.36, r * 2); }
    g.restore();
    g.strokeStyle = ink(0.75); g.lineWidth = 1.4; g.stroke(canopy);
  }
  protected star(g: CanvasRenderingContext2D, x: number, y: number) {
    const s = this.sc(y) * 11, p = new Path2D();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.42 : s, a = -Math.PI / 2 + (i * TAU) / 10 + 0.3; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.55; if (i) p.lineTo(px, py); else p.moveTo(px, py); }
    p.closePath(); g.fillStyle = '#ec7f52'; g.fill(p); g.strokeStyle = ink(0.75); g.lineWidth = 1.5; g.stroke(p);
  }
  protected shell(g: CanvasRenderingContext2D, x: number, y: number, flip: number) {
    const s = this.sc(y) * 10;
    g.save(); g.translate(x, y); g.scale(flip, 0.75);
    const p = new Path2D(); p.moveTo(-s, 0); p.quadraticCurveTo(-s, -s * 1.2, 0, -s * 1.15); p.quadraticCurveTo(s, -s * 1.2, s, 0); p.closePath();
    g.fillStyle = '#f6dcd2'; g.fill(p); g.strokeStyle = ink(0.7); g.lineWidth = 1.5; g.stroke(p);
    g.strokeStyle = ink(0.35); g.lineWidth = 1.1;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(i * s * 0.4, -s * 1.0 + Math.abs(i) * s * 0.18); g.stroke(); }
    g.restore();
  }
  protected pebble(g: CanvasRenderingContext2D, x: number, y: number, k: number) {
    const s = this.sc(y) * 8 * k;
    g.fillStyle = '#a9a49a'; g.beginPath(); g.ellipse(x, y, s * 1.3, s * 0.7, 0, 0, TAU); g.fill();
    g.strokeStyle = ink(0.6); g.lineWidth = 1.2; g.stroke();
  }

  // ---- live painting ----------------------------------------------------------------------------------------
  render(force = false) {
    if (!this.W || !this.cache) return;
    // Painting and dotting run at half the frame rate; the simulation still runs every frame.
    if (!force && (this.flip ^= 1)) return;
    this.paint();
    this.present();
  }

  protected paint() {
    const g = this.ctx, { W, H, h, k, M } = this, t = this.time;
    if (!this.cache) return;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.globalAlpha = 1; g.lineCap = 'round'; g.lineJoin = 'round';
    const bg = { x: -this.cam.x * 5, y: -this.cam.y * 2 }, go = this.groundOff(), air = { x: -this.cam.x * 9, y: -this.cam.y * 3 }, fg = { x: -this.cam.x * 30, y: -this.cam.y * 10 };

    if (this.bgCache) g.drawImage(this.bgCache, bg.x - M, bg.y - M, W + 2 * M, h + 2 * M);
    g.save(); g.translate(bg.x, bg.y);
    for (const c of this.clouds) this.drawCloud(g, c.x + bg.x * 0.5, c.y, c.s);
    this.drawDistant(g, t, true);
    this.drawFlock(g, t);
    g.restore();

    g.drawImage(this.cache, go.x - M, go.y - M, W + 2 * M, H + 2 * M);

    g.save(); g.translate(go.x, go.y);
    this.drawGlitter(g, t);
    this.drawWaves(g, t);
    this.drawBoat(g, t);
    this.drawSwash(g, t);
    for (const tr of this.tracks) {
      const a = 0.45 * (1 - (t - tr.born) / 7);
      g.fillStyle = `rgba(110,74,38,${a})`;
      for (const dx of [-1.4, -0.5, 0.5, 1.4]) { g.beginPath(); g.arc(tr.x + dx * 11 * tr.s, tr.y + (Math.abs(dx) > 1 ? 1 : 0), 1.1 * tr.s + 0.5, 0, TAU); g.fill(); }
    }
    for (const c of this.crabs) this.drawBurrow(g, c);
    // the low gull skims the water, behind everything on the sand
    const low = this.gulls[1];
    if (low.offscreen <= 0) this.drawGullFlying(g, low.x, low.y, low.s, low.dir, low.lift, low.vy);
    const items: { y: number; draw: () => void }[] = [];
    for (const c of this.crabs) items.push({ y: c.y, draw: () => this.drawCrab(g, c) });
    for (const r of this.rocks) items.push({ y: r.y, draw: () => this.drawRock(g, r, t) });
    for (const p of this.pipers) items.push({ y: p.y, draw: () => this.drawPiper(g, p) });
    const walker = this.gulls[2];
    if (walker.mode !== 'fly') items.push({ y: walker.y, draw: () => this.drawGullGround(g, walker) });
    items.sort((a, b) => a.y - b.y).forEach((it) => it.draw());
    for (const d of this.drops) { g.fillStyle = `rgba(255,255,255,${clamp(d.life, 0, 1) * 0.95})`; g.beginPath(); g.arc(d.x, d.y, d.r, 0, TAU); g.fill(); }
    if (walker.mode === 'fly' && walker.path) {
      // its shadow slides over the sand under it, fainter the higher it flies
      const u = clamp(walker.pt, 0, 1), gy = lerp(walker.path[0][1], walker.landY, u), sx = lerp(walker.path[0][0], walker.path[3][0], u), s = this.sc(gy);
      g.fillStyle = `rgba(90,60,30,${0.2 * (1 - Math.sin(Math.PI * u) * 0.7)})`; g.beginPath(); g.ellipse(sx - 10 * s, gy + 30 * s, 28 * s, 4.5 * s, 0, 0, TAU); g.fill();
      this.drawGullFlying(g, walker.x, walker.y, this.sc(gy) * (1 + 0.25 * Math.sin(Math.PI * u)), walker.dir, walker.lift, walker.vy);
    }
    g.restore();

    // atmospheric haze where the sea meets the sky
    const haze = g.createLinearGradient(0, h - H * 0.06, 0, h + H * 0.05);
    haze.addColorStop(0, 'rgba(255,232,205,0)'); haze.addColorStop(0.55, 'rgba(255,232,205,0.4)'); haze.addColorStop(1, 'rgba(255,232,205,0)');
    g.fillStyle = haze; g.fillRect(0, h - H * 0.06, W, H * 0.11);

    const high = this.gulls[0];
    if (high.offscreen <= 0) { g.save(); g.translate(air.x, air.y); this.drawGullFlying(g, high.x, high.y, high.s, high.dir, high.lift, high.vy); g.restore(); }

    // the palm: nearest to the camera, so it moves most
    g.save(); g.translate(fg.x, fg.y); this.drawPalm(g, t); g.restore();

    this.drawFlare(g, bg);
    // fade the bottom into the page so the next section starts cleanly
    const fade = g.createLinearGradient(0, H * 0.88, 0, H);
    fade.addColorStop(0, `rgba(${PAGE},0)`); fade.addColorStop(1, `rgba(${PAGE},1)`);
    g.fillStyle = fade; g.fillRect(0, H * 0.88, W, H * 0.12 + 1);
  }

  /** Shrink the painting to one pixel per dot, blow it back up, and cut it into round dots over a faint wash. */
  protected present() {
    const { out, lctx, dctx, dots, layer, D, outDpr } = this;
    const dw = dots.width, dh = dots.height, S = D * outDpr;
    dctx.imageSmoothingEnabled = true; dctx.imageSmoothingQuality = 'high';
    dctx.clearRect(0, 0, dw, dh);
    dctx.drawImage(this.src, 0, 0, dw, dh);
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, layer.width, layer.height);
    lctx.imageSmoothingEnabled = false;
    lctx.drawImage(dots, 0, 0, dw * S, dh * S);
    if (this.mask) { lctx.globalCompositeOperation = 'destination-in'; lctx.fillStyle = this.mask; lctx.fillRect(0, 0, layer.width, layer.height); lctx.globalCompositeOperation = 'source-over'; }
    out.setTransform(1, 0, 0, 1, 0, 0);
    out.clearRect(0, 0, out.canvas.width, out.canvas.height);
    out.imageSmoothingEnabled = true;
    out.globalAlpha = 0.3; out.drawImage(dots, 0, 0, dw * S, dh * S);   // a faint wash, so colour reads between the dots
    out.globalAlpha = 1; out.drawImage(layer, 0, 0);
    if (this.veil) out.drawImage(this.veil, 0, 0, out.canvas.width, out.canvas.height);
  }

  protected drawSun(g: CanvasRenderingContext2D) {
    const { sunX: x, sunY: y, sunR: R } = this;
    const glow = g.createRadialGradient(x, y, R * 0.5, x, y, R * 7);
    glow.addColorStop(0, 'rgba(255,214,140,0.7)'); glow.addColorStop(0.35, 'rgba(255,200,130,0.25)'); glow.addColorStop(1, 'rgba(255,200,130,0)');
    g.fillStyle = glow; g.fillRect(x - R * 7, y - R * 7, R * 14, R * 14);
    const core = g.createRadialGradient(x - R * 0.25, y - R * 0.25, R * 0.1, x, y, R);
    core.addColorStop(0, '#fff6d6'); core.addColorStop(1, '#ffc35e');
    g.fillStyle = core; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
  }

  protected drawCloud(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
    const r = 22 * s;
    const bumps: [number, number, number][] = [[-56, 8, 0.75], [-28, -4, 1.05], [6, -12, 1.3], [40, -2, 1], [66, 9, 0.7]];
    const fill = g.createLinearGradient(0, y - r * 1.6, 0, y + r);
    fill.addColorStop(0, '#fffaf1'); fill.addColorStop(0.6, '#fbe3cf'); fill.addColorStop(1, '#eeb9a2');   // lit from below by the low sun
    g.fillStyle = fill;
    for (const [dx, dy, q] of bumps) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * q, 0, TAU); g.fill(); }
    g.fillRect(x - 56 * s, y + 8 * s, 122 * s, r * 0.7);
  }

  /** The far distance, hazy and low in contrast: a headland with a lighthouse on the left, a low island on the right. */
  protected drawDistant(g: CanvasRenderingContext2D, t: number, live: boolean) {
    const { W, H, h, small } = this;
    const x0 = -60, x1 = W * (small ? 0.42 : 0.32), peak = H * (small ? 0.04 : 0.055);
    const ridge = (x: number) => { const u = clamp((x - x0) / (x1 - x0), 0, 1); return h - Math.pow(Math.sin(u * Math.PI * 0.9 + 0.1), 0.7) * peak * (1 - 0.6 * u) - noise(x * 0.025, 21) * peak * 0.08; };
    const lx = lerp(x0, x1, 0.62), ly = ridge(lx), th = peak * 0.9, bw = Math.max(4, th * 0.2), lampY = ly - th - bw * 0.35;
    if (live) {
      // the lamp turns: a flash when it faces us, a faint beam to either side
      const beam = Math.cos(t * 0.9), flash = Math.pow(Math.max(0, beam), 6);
      const lamp = g.createRadialGradient(lx, lampY, 0, lx, lampY, bw * (1.5 + 4 * flash));
      lamp.addColorStop(0, `rgba(255,240,180,${0.6 + 0.4 * flash})`); lamp.addColorStop(1, 'rgba(255,240,180,0)');
      g.fillStyle = lamp; g.fillRect(lx - bw * 6, lampY - bw * 6, bw * 12, bw * 12);
      if (Math.abs(beam) > 0.2) {
        const dir = Math.sign(Math.sin(t * 0.9)) || 1, len = W * 0.12 * Math.abs(beam);
        g.fillStyle = `rgba(255,240,190,${0.2 * Math.abs(beam)})`;
        g.beginPath(); g.moveTo(lx, lampY); g.lineTo(lx + dir * len, lampY - len * 0.05); g.lineTo(lx + dir * len, lampY + len * 0.06); g.closePath(); g.fill();
      }
      return;
    }
    const p = new Path2D(); p.moveTo(x0, h + 16);
    for (let x = x0; x <= x1; x += 6) p.lineTo(x, ridge(x));
    p.lineTo(x1, h + 16); p.closePath();
    const lg = g.createLinearGradient(0, h - peak, 0, h);
    lg.addColorStop(0, '#93a3b8'); lg.addColorStop(1, '#c4bfb8');
    g.fillStyle = lg; g.fill(p);
    g.strokeStyle = ink(0.3); g.lineWidth = 1.2; g.stroke(p);
    const tower = new Path2D(); tower.moveTo(lx - bw / 2, ly + 2); tower.lineTo(lx - bw * 0.32, ly - th); tower.lineTo(lx + bw * 0.32, ly - th); tower.lineTo(lx + bw / 2, ly + 2); tower.closePath();
    g.fillStyle = '#f4efe6'; g.fill(tower);
    g.save(); g.clip(tower); g.fillStyle = '#c9553f'; for (let i = 0; i < 3; i++) g.fillRect(lx - bw, ly - th * (0.2 + i * 0.3), bw * 2, th * 0.12); g.restore();
    g.strokeStyle = ink(0.55); g.lineWidth = 1; g.stroke(tower);
    g.fillStyle = ink(0.6); g.fillRect(lx - bw * 0.4, lampY - bw * 0.35, bw * 0.8, bw * 0.7);
    // a low island far out on the right
    const ix = W * (small ? 0.88 : 0.84), iw = W * (small ? 0.12 : 0.08), ih = H * 0.014;
    g.fillStyle = '#a9b3be'; g.beginPath(); g.moveTo(ix - iw, h + 1); g.quadraticCurveTo(ix - iw * 0.3, h - ih * 1.6, ix + iw * 0.2, h - ih); g.quadraticCurveTo(ix + iw * 0.7, h - ih * 0.8, ix + iw, h + 1); g.closePath(); g.fill();
  }

  /** A loose V of birds far out over the sea, too small to see more than their wingbeats. */
  protected drawFlock(g: CanvasRenderingContext2D, t: number) {
    const { x, y } = this.flock, s = this.small ? 0.7 : 1;
    g.strokeStyle = ink(0.55); g.lineWidth = 1.3;
    for (let i = 0; i < 5; i++) {
      const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1, bx = x - row * 14 * s, by = y + side * row * 6 * s + Math.sin(t * 0.8 + i) * 1.5;
      const up = Math.sin(t * 7 + i * 1.3) * 2.2 * s, w = 4.5 * s;
      g.beginPath(); g.moveTo(bx - w, by - up); g.quadraticCurveTo(bx - w * 0.4, by - 1.5 * s, bx, by); g.quadraticCurveTo(bx + w * 0.4, by - 1.5 * s, bx + w, by - up); g.stroke();
    }
  }

  /** The sun's reflection: bright dashes straight down from the sun, the path widening as it comes toward you. */
  protected drawGlitter(g: CanvasRenderingContext2D, t: number) {
    const { h, sunX } = this, bottom = this.shore(sunX) - 3;
    for (let i = 0; i < 64; i++) {
      const q = (i + 0.5) / 64, y = lerp(h + 1.5, bottom, Math.pow(q, 1.35)), dep = this.depth(y), spread = 6 + 160 * dep;
      for (let j = 0; j < 3; j++) {
        const x = sunX + (hash(i, 8 + j) - 0.5) * 2 * spread * (j === 0 ? 0.35 : 1), len = (5 + 46 * dep) * (0.5 + hash(i, 9 + j));
        const a = 0.25 + 0.75 * Math.max(0, noise(t * 1.5 + i * 0.37 + j * 5, i + j * 50));
        g.strokeStyle = `rgba(255,222,140,${a})`; g.lineWidth = 1.4 + 3.2 * dep;
        g.beginPath(); g.moveTo(x - len / 2, y); g.lineTo(x + len / 2, y); g.stroke();
      }
    }
  }

  /** Swells roll in from the horizon, spreading apart and growing as they come toward you, then break white. */
  protected drawWaves(g: CanvasRenderingContext2D, t: number) {
    const { W, h, M } = this, N = 5;
    for (let i = 0; i < N; i++) {
      const p = frac(t / (N * WAVE_PERIOD) + i / N), q = 0.03 + 0.97 * Math.pow(p, 2.1);
      const alpha = smooth(0, 0.2, p) * (1 - smooth(0.93, 1, p));
      if (alpha < 0.03) continue;
      // a swell is never one clean line: it builds in stretches, with gaps where it hasn't peaked yet
      const path = new Path2D(), breaking = smooth(0.7, 0.95, p), seed = i * 13 + Math.floor(t / (N * WAVE_PERIOD) + i / N) * 7;
      let open = false;
      for (let x = -M; x <= W + M; x += 8) {
        const y0 = this.shore(x), y = h + (y0 - h) * q + Math.sin(x * 0.011 / (q + 0.3) + i * 2.3 + t * 0.5) * (0.8 + 4 * q * this.sc(y0)) + noise(x * 0.02, seed) * 2 * q * this.sc(y0);
        const on = noise(x * (0.006 / (q + 0.15)) + t * 0.05, seed + 3) > -0.15 - 0.9 * breaking;
        if (on && !open) { path.moveTo(x, y); open = true; } else if (on) path.lineTo(x, y); else open = false;
      }
      g.save(); g.translate(0, -(1.5 + 5 * q));
      g.strokeStyle = `rgba(12,48,80,${0.4 * alpha})`; g.lineWidth = 1.2 + 3 * q; g.stroke(path);   // the dark face in front of the crest
      g.restore();
      g.strokeStyle = `rgba(255,255,255,${(0.55 + 0.45 * breaking) * alpha})`; g.lineWidth = 1.4 + (3.5 + 6 * breaking) * q; g.stroke(path);
    }
  }

  protected drawBoat(g: CanvasRenderingContext2D, t: number) {
    const { W, h, small } = this;
    const x = W * (0.38 + 0.12 * Math.sin(t * 0.012)), y = h + 3 + Math.sin(t * 1.2) * 0.6, s = small ? 0.7 : 1.1;
    g.fillStyle = '#41505e'; g.beginPath(); g.moveTo(x - 11 * s, y - 2 * s); g.lineTo(x + 11 * s, y - 2 * s); g.lineTo(x + 7 * s, y + 1.5 * s); g.lineTo(x - 8 * s, y + 1.5 * s); g.closePath(); g.fill();
    g.fillStyle = '#fbf3e6'; g.beginPath(); g.moveTo(x - 1 * s, y - 3 * s); g.lineTo(x - 1 * s, y - 22 * s); g.lineTo(x + 9 * s, y - 3 * s); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(x - 2.5 * s, y - 3 * s); g.lineTo(x - 2.5 * s, y - 17 * s); g.lineTo(x - 9 * s, y - 3 * s); g.closePath(); g.fill();
    g.strokeStyle = ink(0.55); g.lineWidth = 1; g.beginPath(); g.moveTo(x - 1.7 * s, y - 2 * s); g.lineTo(x - 1.7 * s, y - 23 * s); g.stroke();
  }

  /** The thin sheet of water sliding up the sand, the lacy foam at its edge, and the shine of the wet sand behind it. */
  protected drawSwash(g: CanvasRenderingContext2D, t: number) {
    const { W, M } = this, sw = this.swash(t), step = 12;
    const xs: number[] = []; for (let x = -M; x <= W + M; x += step) xs.push(x);
    const wetPath = new Path2D();
    xs.forEach((x, i) => { const y = this.shore(x); if (i) wetPath.lineTo(x, y); else wetPath.moveTo(x, y); });
    for (let i = xs.length - 1; i >= 0; i--) { const x = xs[i], y0 = this.shore(x); wetPath.lineTo(x, y0 + this.wet * this.runUp() * this.sc(y0) * 1.05); }
    wetPath.closePath();
    g.fillStyle = 'rgba(112,82,48,0.26)'; g.fill(wetPath);
    g.fillStyle = 'rgba(255,214,160,0.18)'; g.fill(wetPath);   // the wet sand mirrors the warm sky
    const sheet = new Path2D(), fr = xs.map((x) => this.front(x, t));
    xs.forEach((x, i) => { const y = this.shore(x) - 2; if (i) sheet.lineTo(x, y); else sheet.moveTo(x, y); });
    for (let i = xs.length - 1; i >= 0; i--) sheet.lineTo(xs[i], fr[i]);
    sheet.closePath();
    g.fillStyle = 'rgba(150,200,220,0.6)'; g.fill(sheet);
    // foam: a white scalloped edge, thicker while the water is still coming in
    const foam = new Path2D();
    xs.forEach((x, i) => {
      const y = fr[i], s = this.sc(y);
      if (i === 0) foam.moveTo(x, y);
      else foam.quadraticCurveTo(x - step / 2, y + (2 + 2.5 * hash(i, sw.k)) * s, x, y);
    });
    g.strokeStyle = `rgba(255,255,255,${sw.rising ? 1 : 0.85})`; g.lineWidth = 2.5 + 4 * clamp(sw.r, 0, 1) * this.sc(this.shoreY); g.stroke(foam);
    g.strokeStyle = ink(0.3); g.lineWidth = 1; g.save(); g.translate(0, 2.5); g.stroke(foam); g.restore();
    // bubbles left behind on the retreat
    if (!sw.rising) for (let i = 0; i < xs.length; i++) {
      const x = xs[i] + hash(i, sw.k + 3) * step, y0 = this.shore(x), s = this.sc(y0);
      const y = lerp(fr[i], y0 + this.wet * this.runUp() * s, hash(i, sw.k + 7));
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(x, y, 0.9 + s, 0, TAU); g.fill();
    }
  }

  protected drawRock(g: CanvasRenderingContext2D, r: Rock, t: number) {
    const p = new Path2D();
    r.pts.forEach(([x, y], i) => (i ? p.lineTo(r.x + x, r.y + y) : p.moveTo(r.x + x, r.y + y)));
    p.closePath();
    const fill = g.createLinearGradient(r.x, r.y - r.r, r.x, r.y);
    fill.addColorStop(0, '#a39684'); fill.addColorStop(1, '#4a4642');   // the top catches the low sun
    g.fillStyle = fill; g.fill(p);
    g.strokeStyle = ink(0.8); g.lineWidth = 1.8; g.stroke(p);
    g.strokeStyle = 'rgba(255,236,196,0.75)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(r.x + r.pts[3][0], r.y + r.pts[3][1] + 1.5); g.lineTo(r.x + r.pts[5][0], r.y + r.pts[5][1] + 1.5); g.stroke();
    const sw = this.swash(t);
    g.strokeStyle = `rgba(255,255,255,${0.5 + 0.4 * clamp(sw.r, 0, 1)})`; g.lineWidth = 2.5;
    g.beginPath(); g.ellipse(r.x, r.y + 1, r.r * 1.35, r.r * 0.22, 0, 0, Math.PI); g.stroke();
  }

  protected drawBurrow(g: CanvasRenderingContext2D, c: Crab) {
    const s = this.sc(c.hy), u = 20 * s;
    g.fillStyle = 'rgba(244,222,180,0.9)'; g.beginPath(); g.ellipse(c.hx + u * 0.9, c.hy + u * 0.1, u * 0.9, u * 0.28, 0, 0, TAU); g.fill();   // the sand dug out
    g.fillStyle = 'rgba(70,48,26,0.85)'; g.beginPath(); g.ellipse(c.hx, c.hy, u * 0.62, u * 0.24, 0, 0, TAU); g.fill();
    g.strokeStyle = ink(0.5); g.lineWidth = 1.2; g.stroke();
  }

  protected drawCrab(g: CanvasRenderingContext2D, c: Crab) {
    const s = this.sc(c.y), u = 20 * s, lw = Math.max(1.8, u * 0.13), t = this.time;
    const moving = (c.state === 'dash' || c.state === 'flee') && Math.hypot(c.vx, c.vy) > 4;
    g.save(); g.translate(c.x, c.y);
    if (c.sink > 0) { g.beginPath(); g.rect(-5 * u, -6 * u, 10 * u, 6 * u); g.clip(); g.translate(0, c.sink * 2.2 * u); }
    if (c.sink < 0.3) {
      // backlit: the shadow falls toward the camera, away from the sun
      const sx = clamp((c.x - this.sunX) / this.W * 2, -0.8, 0.8);
      g.fillStyle = 'rgba(90,58,28,0.28)'; g.beginPath(); g.ellipse(sx * 0.8 * u, 0.45 * u, 2.2 * u, 0.5 * u, 0, 0, TAU); g.fill();
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    // four walking legs a side, alternating; in a sprint the back pair is held up off the sand
    g.strokeStyle = c.legColor; g.lineWidth = lw * 1.5;
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
      const ph = c.leg + k * Math.PI * 0.5 + (k % 2) * Math.PI + (side > 0 ? 0 : Math.PI);
      const hip = -u * (0.95 - k * 0.12), kx = side * u * (1.2 + k * 0.07), ky = hip - u * (0.5 - k * 0.05);
      let fx = side * u * (1.55 + k * 0.14) + (moving ? Math.sin(ph) * 0.32 * u : 0), fy = moving ? -Math.max(0, Math.cos(ph)) * 0.28 * u : 0;
      if (k === 3 && c.state === 'flee') { fx = side * u * 1.45; fy = -u * 1.0; }
      g.beginPath(); g.moveTo(side * u * 0.7, hip); g.lineTo(kx, ky); g.lineTo(fx, fy); g.stroke();
    }
    // carapace, with a warm rim where the low sun catches it from behind
    const by = -0.95 * u;
    g.fillStyle = c.color; g.strokeStyle = ink(0.85); g.lineWidth = lw; g.beginPath(); g.ellipse(0, by, u, 0.6 * u, 0, 0, TAU); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,232,170,0.95)'; g.lineWidth = lw * 0.9;
    g.beginPath(); g.ellipse(0, by, u * 0.85, 0.47 * u, 0, Math.PI * 1.12, Math.PI * 1.9); g.stroke();
    // claws: one big, one small; while feeding they take turns lifting food to the mouth
    for (const side of [-1, 1]) {
      const cs = side === c.big ? 1 : 0.62;
      let ax = side * u * 0.95, ay = -u * 0.45;
      if (c.state === 'feed') { const f = Math.max(0, Math.sin(t * 4.5 + (side > 0 ? 0 : Math.PI))); ax = lerp(ax, side * u * 0.28, f); ay = lerp(ay, -u * 0.8, f); }
      if (c.state === 'flee') ay -= u * 0.35;
      g.strokeStyle = c.legColor; g.lineWidth = lw * 1.5; g.beginPath(); g.moveTo(side * u * 0.65, -u * 0.75); g.lineTo(side * u * 1.2, -u * 0.6); g.lineTo(ax, ay); g.stroke();
      g.strokeStyle = ink(0.85); g.lineWidth = lw;
      g.fillStyle = c.color; g.beginPath(); g.ellipse(ax, ay, 0.44 * u * cs, 0.3 * u * cs, side * 0.4, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(ax + side * 0.12 * u * cs, ay - 0.05 * u); g.lineTo(ax - side * 0.38 * u * cs, ay + 0.12 * u * cs); g.stroke();
    }
    // eyes on stalks: raised when alert, lowered while it eats
    const eh = (0.3 + 0.5 * c.eyes) * u;
    for (const side of [-1, 1]) {
      const ex = side * u * 0.38, top = by - 0.45 * u - eh;
      g.strokeStyle = ink(0.85); g.lineWidth = lw; g.beginPath(); g.moveTo(side * u * 0.3, by - 0.45 * u); g.lineTo(ex, top); g.stroke();
      g.fillStyle = ink(0.95); g.beginPath(); g.ellipse(ex, top - 0.12 * u, 0.16 * u, 0.26 * u, 0, 0, TAU); g.fill();
    }
    g.restore();
  }

  /** A small shorebird: grey-brown back, white front, long fine bill, legs a blur when it runs. */
  protected drawPiper(g: CanvasRenderingContext2D, b: Piper) {
    const s = this.sc(b.y), u = 13 * s, d = b.dir;
    g.save(); g.translate(b.x, b.y);
    g.fillStyle = 'rgba(90,60,30,0.22)'; g.beginPath(); g.ellipse(0, 0.2 * u, 1.3 * u, 0.25 * u, 0, 0, TAU); g.fill();
    g.lineCap = 'round'; g.strokeStyle = ink(0.85); g.lineWidth = Math.max(1, 0.16 * u);
    const sw = b.moving ? Math.sin(b.leg) * 0.5 * u : 0;
    for (const o of [sw, -sw]) { g.beginPath(); g.moveTo(0, -0.9 * u); g.lineTo(o, 0); g.stroke(); }
    const peck = b.moving ? 0 : Math.pow(Math.max(0, Math.sin(b.peck)), 4);
    g.save(); g.translate(0, -1.35 * u); g.rotate(d * (0.15 + peck * 0.5));
    g.fillStyle = '#fbf8f2'; g.beginPath(); g.ellipse(0, 0.1 * u, 1.05 * u, 0.55 * u, 0, 0, TAU); g.fill();
    g.fillStyle = '#8b7760'; g.beginPath(); g.ellipse(-d * 0.15 * u, -0.15 * u, 1.0 * u, 0.4 * u, 0, 0, TAU); g.fill();
    g.strokeStyle = ink(0.8); g.lineWidth = Math.max(1, 0.12 * u); g.beginPath(); g.ellipse(0, 0, 1.05 * u, 0.6 * u, 0, 0, TAU); g.stroke();
    g.fillStyle = '#8b7760'; g.beginPath(); g.arc(d * 0.95 * u, -0.45 * u, 0.4 * u, 0, TAU); g.fill(); g.stroke();
    g.strokeStyle = ink(0.9); g.lineWidth = Math.max(1, 0.14 * u); g.beginPath(); g.moveTo(d * 1.3 * u, -0.4 * u); g.lineTo(d * 2.1 * u, -0.15 * u); g.stroke();
    g.restore(); g.restore();
  }

  protected drawGullGround(g: CanvasRenderingContext2D, b: Gull) {
    const s = this.sc(b.y), v = 17 * s, d = b.dir;
    const walking = b.mode === 'ground' && b.act === 'walk';
    const hop = b.mode === 'takeoff' ? Math.sin(clamp(1 - b.timer / 0.4, 0, 1) * Math.PI) * v * 1.2 : 0;
    g.save(); g.translate(b.x, b.y);
    const sx = clamp((b.x - this.sunX) / this.W * 2, -0.8, 0.8);
    g.fillStyle = `rgba(90,58,28,${0.24 - (hop / v) * 0.05})`; g.beginPath(); g.ellipse(sx * 1.2 * v, 0.3 * v, 2.2 * v, 0.4 * v, 0, 0, TAU); g.fill();
    g.translate(0, -hop);
    g.lineCap = 'round'; g.lineJoin = 'round';
    // legs, stepping when it walks
    const la = walking ? Math.sin(b.walk) * 0.4 * v : 0;
    g.strokeStyle = '#d98e7e'; g.lineWidth = Math.max(1.4, 0.18 * v);
    for (const o of [la, -la]) { g.beginPath(); g.moveTo(-d * 0.1 * v, -1.05 * v); g.lineTo(-d * 0.1 * v + o, 0); g.lineTo(-d * 0.1 * v + o + d * 0.35 * v, 0); g.stroke(); }
    if (b.mode === 'takeoff' || b.mode === 'land') { g.save(); g.translate(0, -1.8 * v); this.wingPair(g, v, b.lift); g.restore(); }
    // body tilted tail-up, grey back, black wingtips
    g.save(); g.translate(0, -1.75 * v); g.rotate(-0.14 * d);
    g.fillStyle = '#fbfaf6'; g.strokeStyle = ink(0.85); g.lineWidth = Math.max(1.5, 0.13 * v);
    g.beginPath(); g.ellipse(0, 0, 1.55 * v, 0.8 * v, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#a3abb4'; g.beginPath(); g.ellipse(-d * 0.3 * v, -0.22 * v, 1.35 * v, 0.48 * v, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#1f2328'; g.beginPath(); g.moveTo(-d * 1.2 * v, -0.4 * v); g.lineTo(-d * 2.3 * v, -0.1 * v); g.lineTo(-d * 1.25 * v, 0.12 * v); g.closePath(); g.fill();
    g.restore();
    // neck and head: a forward thrust and hold as it walks, a dip to peck, a turn to look
    const f = frac(b.walk / Math.PI), bob = walking ? (f < 0.3 ? f / 0.3 : 1 - (f - 0.3) / 0.7) : 0;
    const peck = b.mode === 'ground' && b.act === 'peck' ? Math.pow(Math.max(0, Math.sin(b.timer * 7)), 3) : 0;
    const hx = d * lerp(1.3 * v + bob * 0.35 * v, 1.8 * v, peck), hy = lerp(-2.55 * v, -0.75 * v, peck);
    g.strokeStyle = '#fbfaf6'; g.lineWidth = 0.8 * v; g.beginPath(); g.moveTo(d * 0.8 * v, -2.0 * v); g.lineTo(hx, hy); g.stroke();
    g.fillStyle = '#fbfaf6'; g.strokeStyle = ink(0.85); g.lineWidth = Math.max(1.5, 0.13 * v);
    g.beginPath(); g.arc(hx, hy, 0.55 * v, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#f2c230'; g.beginPath(); g.moveTo(hx + d * 0.45 * v, hy - 0.12 * v); g.lineTo(hx + d * 1.3 * v, hy + 0.08 * v); g.lineTo(hx + d * 0.45 * v, hy + 0.2 * v); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#d3412c'; g.beginPath(); g.arc(hx + d * 1.0 * v, hy + 0.14 * v, 0.09 * v, 0, TAU); g.fill();
    g.fillStyle = ink(1); g.beginPath(); g.arc(hx + d * 0.18 * v, hy - 0.14 * v, 0.11 * v, 0, TAU); g.fill();
    g.restore();
  }

  /** Two wings around a point. lift: -1 fully down, 0 level, 1 fully up. */
  protected wingPair(g: CanvasRenderingContext2D, v: number, lift: number) {
    const tipY = -lift * 2.3 * v, elbowY = -lift * 1.0 * v;
    for (const side of [-1, 1]) {
      const w = new Path2D();
      w.moveTo(side * 0.3 * v, -0.2 * v);
      w.lineTo(side * 1.5 * v, elbowY - 0.25 * v);
      w.lineTo(side * 3.3 * v, tipY);
      w.lineTo(side * 1.6 * v, elbowY + 0.45 * v);
      w.lineTo(side * 0.25 * v, 0.35 * v);
      w.closePath();
      g.fillStyle = '#d8cfc6'; g.fill(w);   // the underside, warm from the low sun
      g.strokeStyle = ink(0.85); g.lineWidth = Math.max(1.4, 0.14 * v); g.stroke(w);
      g.fillStyle = '#1f2328'; g.beginPath();
      g.moveTo(side * 2.6 * v, lerp(elbowY, tipY, 0.62) - 0.15 * v); g.lineTo(side * 3.3 * v, tipY); g.lineTo(side * 2.5 * v, lerp(elbowY, tipY, 0.6) + 0.3 * v); g.closePath(); g.fill();
    }
  }

  protected drawGullFlying(g: CanvasRenderingContext2D, x: number, y: number, s: number, dir: number, lift: number, vy: number) {
    const v = 15 * s;
    g.save(); g.translate(x, y); g.rotate(clamp(vy / (90 * s), -0.3, 0.3) * dir);
    g.lineCap = 'round'; g.lineJoin = 'round';
    this.wingPair(g, v, lift);
    g.scale(dir, 1);
    g.fillStyle = '#fbfaf6'; g.strokeStyle = ink(0.85); g.lineWidth = Math.max(1.4, 0.13 * v);
    g.beginPath(); g.ellipse(0, 0.1 * v, 1.25 * v, 0.45 * v, 0, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.arc(1.2 * v, -0.15 * v, 0.42 * v, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#f2c230'; g.beginPath(); g.moveTo(1.55 * v, -0.2 * v); g.lineTo(2.15 * v, -0.05 * v); g.lineTo(1.55 * v, 0.05 * v); g.closePath(); g.fill();
    g.fillStyle = '#1f2328'; g.beginPath(); g.moveTo(-1.1 * v, -0.05 * v); g.lineTo(-1.7 * v, 0.1 * v); g.lineTo(-1.1 * v, 0.3 * v); g.closePath(); g.fill();
    g.restore();
  }

  /** A coconut palm leaning in from the right edge: it frames the view and gives the picture a near layer. */
  protected drawPalm(g: CanvasRenderingContext2D, t: number) {
    const { W, H, small } = this;
    const base: [number, number] = small ? [W * 1.06, H * 0.48] : [W * 1.04, H * 1.04];
    const crown: [number, number] = small ? [W * 0.9, H * 0.05] : [W * 0.91, H * 0.12];
    const ctrl: [number, number] = small ? [W * 1.02, H * 0.25] : [W * 1.0, H * 0.55];
    const gust = 0.5 + 0.5 * noise(t * 0.22, 77);
    const sway = Math.sin(t * 0.9) * 0.012 * W * (0.5 + gust);
    const cx = crown[0] + sway, cy = crown[1];
    const at = (u: number): [number, number] => { const m = 1 - u; return [m * m * base[0] + 2 * m * u * ctrl[0] + u * u * cx, m * m * base[1] + 2 * m * u * ctrl[1] + u * u * cy]; };
    const wBase = small ? 14 : 30, wTop = small ? 7 : 14;
    // trunk: a tapering band with the ring scars of old fronds
    const left: [number, number][] = [], right: [number, number][] = [];
    for (let i = 0; i <= 30; i++) {
      const u = i / 30, [x, y] = at(u), [x2, y2] = at(Math.min(1, u + 0.01)), l = Math.hypot(x2 - x, y2 - y) || 1, nx = -(y2 - y) / l, ny = (x2 - x) / l, w = lerp(wBase, wTop, u) / 2;
      left.push([x + nx * w, y + ny * w]); right.push([x - nx * w, y - ny * w]);
    }
    const trunk = new Path2D(); left.forEach(([x, y], i) => (i ? trunk.lineTo(x, y) : trunk.moveTo(x, y))); for (let i = right.length - 1; i >= 0; i--) trunk.lineTo(right[i][0], right[i][1]); trunk.closePath();
    const tg = g.createLinearGradient(cx - wBase, 0, cx + wBase, 0);
    tg.addColorStop(0, '#6f5236'); tg.addColorStop(1, '#a07a52');
    g.fillStyle = tg; g.fill(trunk); g.strokeStyle = ink(0.8); g.lineWidth = 2; g.stroke(trunk);
    g.strokeStyle = ink(0.45); g.lineWidth = 1.4;
    for (let i = 1; i < 30; i += 2) { g.beginPath(); g.moveTo(left[i][0], left[i][1]); g.quadraticCurveTo((left[i][0] + right[i][0]) / 2, (left[i][1] + right[i][1]) / 2 + 3, right[i][0], right[i][1]); g.stroke(); }
    // fronds: each a drooping spine with leaflets, moving with the wind
    const L = small ? W * 0.22 : W * 0.15;
    const angles = [-2.95, -2.55, -2.15, -1.75, -1.3, -0.85, -0.35, 0.15, 2.6];
    angles.forEach((a0, i) => {
      const a = a0 + (0.05 + 0.07 * gust) * Math.sin(t * 1.3 + i * 0.9) + gust * 0.05, len = L * (0.75 + 0.35 * hash(i, 5));
      let x = cx, y = cy, dx = Math.cos(a), dy = Math.sin(a);
      const spine: [number, number][] = [[x, y]];
      for (let j = 1; j <= 12; j++) { dy += 0.09 + 0.02 * gust; const l = Math.hypot(dx, dy); dx /= l; dy /= l; x += (dx * len) / 12; y += (dy * len) / 12; spine.push([x, y]); }
      for (let j = 1; j < spine.length; j++) {
        const [px, py] = spine[j], [qx, qy] = spine[j - 1], tx = px - qx, ty = py - qy, tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl;
        const ll = len * 0.2 * (1 - j / 13) + 4, flutter = Math.sin(t * 6 + i + j) * 0.12 * gust;
        for (const side of [-1, 1]) {
          g.strokeStyle = side > 0 ? '#2f6b34' : '#4f8f45'; g.lineWidth = small ? 1.8 : 3;
          g.beginPath(); g.moveTo(px, py); g.lineTo(px + (nx * side - (tx / tl) * 0.55 + flutter) * ll, py + (ny * side - (ty / tl) * 0.55 + 0.35) * ll); g.stroke();
        }
      }
      g.strokeStyle = '#25472a'; g.lineWidth = small ? 1.8 : 3;
      g.beginPath(); spine.forEach(([sx, sy], j) => (j ? g.lineTo(sx, sy) : g.moveTo(sx, sy))); g.stroke();
    });
    g.fillStyle = '#5a3d22'; g.strokeStyle = ink(0.8); g.lineWidth = 1.4;
    for (const [dx, dy] of [[-7, 9], [5, 11], [-1, 15]]) { const k = small ? 0.5 : 1; g.beginPath(); g.arc(cx + dx * k, cy + dy * k, 6 * k, 0, TAU); g.fill(); g.stroke(); }
  }

  /** A faint lens flare: soft discs strung from the sun through the middle of the frame. */
  protected drawFlare(g: CanvasRenderingContext2D, bg: { x: number; y: number }) {
    const { W, H, sunR } = this, sx = this.sunX + bg.x, sy = this.sunY + bg.y, mx = W * 0.5, my = H * 0.5;
    for (const [f, r, col] of [[0.55, 0.5, '255,220,170'], [0.95, 0.9, '190,220,255'], [1.3, 0.35, '255,200,150']] as [number, number, string][]) {
      const x = lerp(sx, mx, f), y = lerp(sy, my, f), rr = sunR * r * (this.small ? 1 : 1.4);
      const gr = g.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, `rgba(${col},0.16)`); gr.addColorStop(0.8, `rgba(${col},0.1)`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill();
    }
  }
}
