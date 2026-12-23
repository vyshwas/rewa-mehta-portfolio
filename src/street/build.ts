// The whole street, as code. One unit is one metre. Rooms are cut open at z = 0 and face the camera (+z).
// This file runs twice: in Node (scripts/bake.ts path-traces light onto every vertex) and in the
// browser (a worker rebuilds the same vertices). Vertex order must stay deterministic, so all
// randomness goes through rnd(). After any edit here, run `npm run bake`.

export const ROOM = { street: 0, neonatal: 1, manjha: 2, dating: 3, leaflet: 4, upsc: 5, greenwashed: 6 } as const;
export type V3 = [number, number, number];
export type Light = { p: V3; r: number; c: V3 };
export type Decal = { id: string; o: V3; u: V3; v: V3; room: number; glow: number };
export type Street = {
  position: Float32Array; normal: Float32Array; albedo: Uint8Array;
  /** x: room id, y: emission (0-255 = 0-6), z: sway amount */
  meta: Uint8Array; index: Uint32Array; lights: Light[]; decals: Decal[];
};

const C = {
  mint: 0xb9cfc0, mintDeep: 0x6f9a8b, tile: 0xd5dcd3, white: 0xe9ebe6, steel: 0x9aa7ab, dark: 0x27323a, black: 0x14191d,
  ochre: 0xc99a4b, plaster: 0xb7a58c, brick: 0x9c5a44, rose: 0xb4505a, mustard: 0xd99a2b, green: 0x2f6b50,
  leaf: 0x3f7a45, leafDark: 0x2b5a3a, wood: 0x8a5a36, woodDark: 0x5a3a26, blue: 0x2c5a78, blueDeep: 0x24465f, sky: 0x7fb0c4,
  damp: 0x8b968a, dampLow: 0x66736a, road: 0x4a4f52, pave: 0x8d8b84, earth: 0x846650, earthDark: 0x5a4638, skin: 0xa9714c,
  skin2: 0x8c5a3b, hair: 0x1c1614, red: 0xc23b2e, paper: 0xe6dfcd, concrete: 0x8f9290, shutter: 0x6f8791, teal: 0x2f7f86,
};
const BOOKS = [0xc23b2e, 0xd99a2b, 0x2c5a78, 0x2f6b50, 0xe6dfcd, 0x7a4a5a, 0x2f7f86, 0xb7643c, 0x34434c, 0xc9b98a];

export function buildStreet(): Street {
  const P: number[] = [], N: number[] = [], A: number[] = [], M: number[] = [], I: number[] = [];
  const lights: Light[] = [], decals: Decal[] = [];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];

  // --- transform stack (3x4, row major)
  let m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  const mul = (b: number[]) => {
    const a = m, o: number[] = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++)
      o.push(a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0));
    m = o;
  };
  const at = (x: number, y: number, z: number, f: () => void, ry = 0, rx = 0, rz = 0) => {
    const keep = m;
    mul([1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]);
    if (ry) { const c = Math.cos(ry), s = Math.sin(ry); mul([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]); }
    if (rx) { const c = Math.cos(rx), s = Math.sin(rx); mul([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]); }
    if (rz) { const c = Math.cos(rz), s = Math.sin(rz); mul([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]); }
    f(); m = keep;
  };
  const tp = (p: V3): V3 => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
  const td = (p: V3): V3 => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[4] * p[0] + m[5] * p[1] + m[6] * p[2], m[8] * p[0] + m[9] * p[1] + m[10] * p[2]];

  // --- state
  let room = 0, emit = 0, sway = 0, fine = 0.24;
  const inRoom = (id: number, res: number, f: () => void) => { const a = room, b = fine; room = id; fine = res; f(); room = a; fine = b; };
  const glow = (e: number, f: () => void) => { const k = emit; emit = e; f(); emit = k; };
  const vert = (p: V3, n: V3, c: number) => {
    const q = tp(p), d = td(n), l = Math.hypot(...d) || 1;
    P.push(q[0], q[1], q[2]); N.push(d[0] / l, d[1] / l, d[2] / l);
    A.push(c >> 16 & 255, c >> 8 & 255, c & 255);
    M.push(room, Math.min(255, Math.round(emit * 42.5)), Math.round(sway * 255));
    return P.length / 3 - 1;
  };
  const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
  const strip = (b: number, rows: number, cols: number) => {
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = b + j * (cols + 1) + i; I.push(k, k + 1, k + cols + 2, k, k + cols + 2, k + cols + 1); }
  };

  // --- primitives
  const quad = (o: V3, u: V3, v: V3, c: number, res = fine) => {
    const nu = Math.max(1, Math.ceil(len(u) / res)), nv = Math.max(1, Math.ceil(len(v) / res)), n = cross(u, v), b = P.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const s = i / nu, t = j / nv;
      vert([o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t, o[2] + u[2] * s + v[2] * t], n, c);
    }
    strip(b, nv, nu);
  };
  /** Min corner + size. `skip` drops faces: l r b(ottom) t(op) k(back) f(ront). */
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: number, skip = '', res = fine) => {
    if (!skip.includes('f')) quad([x, y, z + d], [w, 0, 0], [0, h, 0], c, res);
    if (!skip.includes('k')) quad([x + w, y, z], [-w, 0, 0], [0, h, 0], c, res);
    if (!skip.includes('l')) quad([x, y, z], [0, 0, d], [0, h, 0], c, res);
    if (!skip.includes('r')) quad([x + w, y, z + d], [0, 0, -d], [0, h, 0], c, res);
    if (!skip.includes('t')) quad([x, y + h, z + d], [w, 0, 0], [0, 0, -d], c, res);
    if (!skip.includes('b')) quad([x, y, z], [w, 0, 0], [0, 0, d], c, res);
  };
  /** Soft, cushion-like box: a sphere pushed out to a rounded cube. */
  const soft = (x: number, y: number, z: number, w: number, h: number, d: number, c: number, r = 0.08, seg = 14) => {
    const b = P.length / 3, hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r, cx = x + w / 2, cy = y + h / 2, cz = z + d / 2;
    const cols = seg * 2, f = (v: number) => Math.max(-1, Math.min(1, v * 2.4));
    for (let j = 0; j <= seg; j++) for (let i = 0; i <= cols; i++) {
      const th = j / seg * Math.PI, ph = i / cols * Math.PI * 2;
      const n: V3 = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      vert([cx + f(n[0]) * hx + n[0] * r, cy + f(n[1]) * hy + n[1] * r, cz + f(n[2]) * hz + n[2] * r], n, c);
    }
    strip(b, seg, cols);
  };
  const ball = (x: number, y: number, z: number, r: number, c: number, sy = 1, seg = 9, sz = 1) => {
    const b = P.length / 3, cols = seg * 2;
    for (let j = 0; j <= seg; j++) for (let i = 0; i <= cols; i++) {
      const th = j / seg * Math.PI, ph = i / cols * Math.PI * 2;
      const n: V3 = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      vert([x + n[0] * r, y + n[1] * r * sy, z + n[2] * r * sz], [n[0], n[1] / sy, n[2] / sz], c);
    }
    strip(b, seg, cols);
  };
  /** Tapered round bar with domed ends. */
  const limb = (a: V3, b: V3, r1: number, r2: number, c: number, seg = 8, dome = true) => {
    const d = sub(b, a), L = len(d) || 1e-4, w: V3 = [d[0] / L, d[1] / L, d[2] / L];
    let u = cross(Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], w); const ul = len(u); u = [u[0] / ul, u[1] / ul, u[2] / ul];
    const v = cross(w, u), start = P.length / 3, rings: [number, number, number][] = [];
    if (dome) for (const q of [0.05, 0.5, 0.87]) rings.push([-r1 * Math.sqrt(1 - q * q), r1 * q, -1]);
    const mid = Math.max(1, Math.min(24, Math.round(L / Math.max(0.12, fine))));
    for (let i = 0; i <= mid; i++) rings.push([L * i / mid, r1 + (r2 - r1) * i / mid, 0]);
    if (dome) for (const q of [0.87, 0.5, 0.05]) rings.push([L + r2 * Math.sqrt(1 - q * q), r2 * q, 1]);
    for (const [t, r, e] of rings) for (let i = 0; i <= seg; i++) {
      const ph = i / seg * Math.PI * 2, cu = Math.cos(ph), cv = Math.sin(ph);
      const o: V3 = [u[0] * cu + v[0] * cv, u[1] * cu + v[1] * cv, u[2] * cu + v[2] * cv];
      vert([a[0] + w[0] * t + o[0] * r, a[1] + w[1] * t + o[1] * r, a[2] + w[2] * t + o[2] * r], [o[0] + w[0] * e, o[1] + w[1] * e, o[2] + w[2] * e], c);
    }
    strip(start, rings.length - 1, seg);
  };
  const disc = (x: number, y: number, z: number, r: number, c: number, seg = 20) => {
    const b = vert([x, y, z], [0, 1, 0], c), rings = Math.max(1, Math.ceil(r / fine));
    for (let j = 1; j <= rings; j++) for (let i = 0; i <= seg; i++) { const a = -i / seg * Math.PI * 2; vert([x + Math.cos(a) * r * j / rings, y, z + Math.sin(a) * r * j / rings], [0, 1, 0], c); }
    for (let i = 0; i < seg; i++) I.push(b, b + 1 + i, b + 2 + i);
    strip(b + 1, rings - 1, seg);
  };
  const can = (x: number, y: number, z: number, r: number, h: number, c: number, seg = 16, r2 = r) => { limb([x, y, z], [x, y + h, z], r, r2, c, seg, false); disc(x, y + h, z, r2, c, seg); };
  const light = (x: number, y: number, z: number, r: number, c: V3) => { lights.push({ p: tp([x, y, z]), r, c }); };
  const decal = (id: string, o: V3, u: V3, v: V3, g = 0) => { decals.push({ id, o: tp(o), u: td(u), v: td(v), room, glow: g }); };
  /** A flat picture or sign on a wall facing +z. */
  const sign = (id: string, x: number, y: number, z: number, w: number, h: number, g = 0, back = C.dark) => { box(x, y, z, w, h, 0.05, back); decal(id, [x + 0.02, y + 0.02, z + 0.056], [w - 0.04, 0, 0], [0, h - 0.04, 0], g); };
  const blade = (a: V3, b: V3, w: number, c: number) => {
    const d = sub(b, a), s = cross(d, [0, 0.2, 1]), l = len(s) || 1, q: V3 = [s[0] / l * w, s[1] / l * w, s[2] / l * w];
    const mid: V3 = [a[0] + d[0] * 0.6, a[1] + d[1] * 0.7, a[2] + d[2] * 0.6], n: V3 = [d[0], 0.4, d[2] + 0.3];
    const i0 = vert(a, n, c), i1 = vert([mid[0] - q[0], mid[1] - q[1], mid[2] - q[2]], n, c), i2 = vert([mid[0] + q[0], mid[1] + q[1], mid[2] + q[2]], n, c), i3 = vert(b, n, c);
    I.push(i0, i1, i2, i1, i3, i2);
  };

  // --- people. Local space: standing at the origin, facing +z.
  type Look = { top: number; low: number; skin?: number; hair?: 'short' | 'long' | 'bun' | 'grey'; coat?: boolean };
  const head = (x: number, y: number, z: number, l: Look, tilt = 0) => {
    const skin = l.skin ?? C.skin, hc = l.hair === 'grey' ? 0x8d8d8a : C.hair;
    at(x, y, z, () => {
      limb([0, -0.2, -0.02], [0, -0.08, 0], 0.05, 0.05, skin);
      ball(0, 0, 0, 0.125, skin, 1.12, 12);
      ball(0, 0.035, -0.03, 0.137, hc, 1.05, 12);
      if (l.hair === 'long') limb([0, 0.0, -0.09], [0, -0.34, -0.1], 0.115, 0.075, hc, 10);
      if (l.hair === 'bun') ball(0, 0.03, -0.18, 0.065, hc);
      ball(0, -0.015, 0.125, 0.018, skin, 1.2, 6); for (const s of [-1, 1]) ball(0.047 * s, 0.012, 0.115, 0.013, C.black, 1.2, 5);
    }, 0, tilt);
  };
  const body = (hip: V3, neck: V3, l: Look, skirt = 0) => {
    const mid: V3 = [(hip[0] + neck[0]) / 2, (hip[1] + neck[1]) / 2, (hip[2] + neck[2]) / 2];
    limb(hip, mid, 0.145, 0.135, l.top, 12); limb(mid, [neck[0], neck[1] - 0.12, neck[2]], 0.135, 0.13, l.top, 12);
    limb([neck[0] - 0.13, neck[1] - 0.1, neck[2]], [neck[0] + 0.13, neck[1] - 0.1, neck[2]], 0.075, 0.075, l.top, 10);
    if (skirt) limb([hip[0], hip[1] + 0.05, hip[2]], [hip[0], hip[1] - skirt, hip[2]], 0.15, 0.19, l.top, 12, false);
  };
  const arm = (s: V3, e: V3, h: V3, l: Look) => { limb(s, e, 0.052, 0.045, l.top); limb(e, h, 0.042, 0.034, l.coat ? l.top : l.skin ?? C.skin); ball(h[0], h[1], h[2], 0.042, l.skin ?? C.skin, 1, 6); };
  const leg = (h: V3, k: V3, f: V3, l: Look) => { limb(h, k, 0.082, 0.064, l.low); limb(k, f, 0.06, 0.045, l.low); limb([f[0], f[1] - 0.01, f[2]], [f[0], f[1] - 0.02, f[2] + 0.12], 0.045, 0.04, C.woodDark, 6); };
  const sitter = (l: Look, hold: 'phone' | 'book' | 'desk' | 'none' = 'none', lean = 0.1, tilt = 0.45) => {
    body([0, 0.52, 0], [0, 1.0, lean], l); head(0, 1.2, lean + 0.05, l, tilt);
    leg([-0.09, 0.52, 0.04], [-0.12, 0.53, 0.44], [-0.12, 0.07, 0.42], l); leg([0.09, 0.52, 0.04], [0.12, 0.53, 0.44], [0.13, 0.07, 0.46], l);
    const hy = hold === 'desk' ? 0.8 : 0.82, hz = hold === 'desk' ? 0.42 : 0.33;
    arm([-0.18, 0.9, lean], [-0.25, 0.7, lean + 0.1], [-0.08, hy, hz], l); arm([0.18, 0.9, lean], [0.25, 0.7, lean + 0.1], [0.08, hy, hz], l);
    if (hold === 'phone') {
      at(0, 0.88, 0.36, () => { box(-0.04, -0.07, -0.01, 0.08, 0.15, 0.012, C.black, '', 1); glow(3, () => quad([0.035, -0.065, -0.012], [-0.07, 0, 0], [0, 0.14, 0], 0xcfe8f2, 1)); }, 0, -0.6);
      light(0, 0.97, 0.27, 0.03, [0.35, 0.5, 0.6]);
    }
    if (hold === 'book') at(0, 0.9, 0.35, () => {
      quad([0, -0.11, 0], [0.15, 0, 0.04], [0, 0.21, 0], C.red, 1); quad([-0.15, -0.11, 0.04], [0.15, 0, -0.04], [0, 0.21, 0], C.red, 1);
      quad([0.14, -0.1, 0.03], [-0.14, 0, -0.04], [0, 0.19, 0], C.paper, 1); quad([0, -0.1, -0.01], [-0.14, 0, 0.04], [0, 0.19, 0], C.paper, 1);
    }, 0, -0.5);
  };
  const stander = (l: Look, hands: [V3, V3] = [[-0.24, 0.8, 0.05], [0.24, 0.8, 0.05]], skirt = 0, tilt = 0.15) => {
    body([0, 0.9, 0], [0, 1.4, 0], l, skirt); head(0, 1.6, 0.02, l, tilt);
    leg([-0.08, 0.88, 0], [-0.09, 0.48, 0.02], [-0.1, 0.07, 0], l); leg([0.08, 0.88, 0], [0.09, 0.48, 0.02], [0.1, 0.07, 0.03], l);
    const el = (s: number, h: V3): V3 => [s * 0.26, (1.3 + h[1]) / 2 - 0.04, h[2] / 2 - 0.05];
    arm([-0.18, 1.3, 0], el(-1, hands[0]), hands[0], l); arm([0.18, 1.3, 0], el(1, hands[1]), hands[1], l);
  };

  // --- things
  const books = (x: number, y: number, z: number, w: number, d: number, h = 0.26) => {
    let k = x;
    while (k < x + w - 0.05) { const t = 0.025 + rnd() * 0.035, g = h * (0.7 + rnd() * 0.3); if (rnd() > 0.08) box(k, y, z, t - 0.004, g, d * (0.8 + rnd() * 0.2), pick(BOOKS), 'b', 0.14); k += t; }
  };
  const stack = (x: number, y: number, z: number, n: number) => {
    let k = y;
    for (let i = 0; i < n; i++) { const t = 0.03 + rnd() * 0.03, a = rnd() * 0.7 - 0.35, c = pick(BOOKS); at(x, k, z, () => box(-0.11, 0, -0.08, 0.22, t - 0.002, 0.16, c, 'b', 0.1), a); k += t; }
  };
  const plant = (x: number, y: number, z: number, s = 1, pot = C.brick) => at(x, y, z, () => {
    can(0, 0, 0, 0.11 * s, 0.22 * s, pot, 14, 0.14 * s);
    sway = 0.25;
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = (0.1 + rnd() * 0.2) * s, h = (0.4 + rnd() * 0.45) * s; blade([0, 0.2 * s, 0], [Math.cos(a) * r, h, Math.sin(a) * r], 0.07 * s, rnd() > 0.5 ? C.leaf : C.leafDark); }
    sway = 0;
  });
  const chair = (c: number) => {
    box(-0.21, 0.42, -0.2, 0.42, 0.05, 0.42, c, '', 0.14); box(-0.21, 0.47, -0.22, 0.42, 0.42, 0.04, c, '', 0.14);
    for (const [a, b] of [[-0.19, -0.19], [0.15, -0.19], [-0.19, 0.17], [0.15, 0.17]]) box(a, 0, b, 0.035, 0.42, 0.035, C.dark, 'tb', 0.3);
  };
  const fanRod = (x: number, y: number, z: number) => { can(x, y - 0.42, z, 0.09, 0.12, C.white, 12); limb([x, y, z], [x, y - 0.35, z], 0.015, 0.015, C.white, 6); decal('fan', [x, y - 0.4, z], [1, 0, 0], [0, 0, 1]); };
  /** An open room with a back wall, two sides, floor and ceiling. */
  const shell = (x: number, y: number, w: number, h: number, d: number, wall: number, floor: number, ceil: number, dado?: number, side = wall) => {
    quad([x, y, -d], [w, 0, 0], [0, h, 0], wall); quad([x, y, 0], [0, 0, -d], [0, h, 0], side); quad([x + w, y, -d], [0, 0, d], [0, h, 0], side);
    quad([x, y, 0], [w, 0, 0], [0, 0, -d], floor); quad([x, y + h, -d], [w, 0, 0], [0, 0, d], ceil);
    if (dado) { box(x, y, -d, w, 0.95, 0.025, dado, 'kb'); quad([x + 0.02, y, 0], [0, 0, -d], [0, 0.95, 0], dado); quad([x + w - 0.02, y, -d], [0, 0, d], [0, 0.95, 0], dado); }
    box(x, y, -d + 0.02, w, 0.1, 0.03, C.woodDark, 'kb');
  };
  const windowUnit = (x: number, y: number, z: number, w: number, h: number, lit: number, frame = C.white, shade = true) => {
    box(x - 0.07, y - 0.07, z, w + 0.14, h + 0.14, 0.07, frame, 'k', 0.4);
    const pane = lit ? pick([0xffc877, 0xffb765, 0xffdca0, 0xcfe6d8]) : 0x1b2c36;
    glow(lit, () => quad([x, y, z + 0.075], [w, 0, 0], [0, h, 0], pane, 0.5));
    box(x + w / 2 - 0.02, y, z + 0.07, 0.04, h, 0.03, frame, 'k', 0.5); box(x, y + h * 0.66, z + 0.07, w, 0.035, 0.03, frame, 'k', 0.5);
    if (shade) box(x - 0.16, y + h + 0.12, z, w + 0.32, 0.07, 0.42, C.concrete, 'k', 0.2);
  };
  const ac = (x: number, y: number, z: number) => {
    box(x, y, z, 0.8, 0.55, 0.32, 0xc9ccc6, 'k', 0.15);
    at(x + 0.3, y + 0.28, z + 0.325, () => { disc(0, 0, 0, 0.2, C.dark); for (let i = 0; i < 5; i++) box(-0.2, 0.004, -0.17 + i * 0.08, 0.4, 0.01, 0.012, 0xaeb3ae, 'b', 0.5); }, 0, Math.PI / 2);
    box(x + 0.05, y - 0.08, z, 0.05, 0.08, 0.3, C.dark, '', 0.5); box(x + 0.7, y - 0.08, z, 0.05, 0.08, 0.3, C.dark, '', 0.5);
    limb([x + 0.75, y, z + 0.03], [x + 0.75, y - 0.3, z + 0.03], 0.018, 0.018, C.dark, 5);
  };
  const railing = (x: number, y: number, z: number, w: number, d: number, c: number) => {
    box(x, y - 0.14, z, w, 0.14, d, C.concrete, 'k', 0.18);
    const n = Math.round(w / 0.16);
    for (let i = 0; i <= n; i++) box(x + 0.01 + i * (w - 0.04) / n, y, z + d - 0.04, 0.02, 0.85, 0.02, c, 'bt', 1);
    box(x, y + 0.85, z + d - 0.05, w, 0.045, 0.045, c, '', 0.3); box(x, y + 0.85, z, 0.045, 0.045, d, c, '', 0.3); box(x + w - 0.045, y + 0.85, z, 0.045, 0.045, d, c, '', 0.3);
  };
  const pipe = (x: number, y0: number, y1: number, z = 0.06, c = 0xa9a79c) => limb([x, y0, z], [x, y1, z], 0.045, 0.045, c, 8, false);
  const tank = (x: number, y: number, z: number, r: number, h: number, c: number) => {
    can(x, y, z, r, h, c, 20); limb([x, y + h, z], [x, y + h + 0.16, z], r * 0.94, 0.2, c, 20, false); can(x, y + h + 0.14, z, 0.2, 0.09, c, 12);
    for (let i = 1; i < 4; i++) limb([x, y + h * i / 4, z], [x, y + h * i / 4 + 0.05, z], r + 0.02, r + 0.02, c, 20, false);
  };
  const parapet = (x: number, y: number, w: number, c: number, h = 0.7) => {
    box(x, y, -0.14, w, h, 0.14, c, 'b', 0.18); box(x, y, -5, 0.14, h, 5, c, 'b', 0.3); box(x + w - 0.14, y, -5, 0.14, h, 5, c, 'b', 0.3);
  };

  // ===== Ground
  const GX = 6.3, GZ = 6.8, BACK = -15;
  quad([-19, -4, GZ], [19 + GX, 0, 0], [0, 4, 0], C.earth, 0.4); quad([GX, -4, GZ], [0, 0, -GZ], [0, 4, 0], C.earth, 0.4);
  quad([-19, -4, BACK], [0, 0, GZ - BACK], [0, 4, 0], C.earth, 0.6); quad([18, -4, 0], [0, 0, BACK], [0, 4, 0], C.earth, 0.6);
  quad([GX, -4, 0], [0.55, 0, 0], [0, 4, 0], C.earthDark, 0.2); quad([16.7, -4, 0], [1.3, 0, 0], [0, 4, 0], C.earthDark, 0.25); quad([6.85, -4, 0], [9.85, 0, 0], [0, 0.6, 0], C.earthDark, 0.25);
  for (let i = 0; i < 70; i++) ball(-18.5 + rnd() * 24.5, -0.5 - rnd() * 3.2, GZ, 0.05 + rnd() * 0.12, pick([0x6f5a48, 0x4b3a2e, 0x7d7265]), 0.7, 5, 0.35);
  quad([-19, 0, GZ], [19 + GX, 0, 0], [0, 0, -(GZ - 1.7)], C.road, 0.17); box(-19, 0, 1.58, 19 + GX, 0.1, 0.16, 0xb5b2a6, 'bk', 0.2);
  quad([-19, 0.1, 1.6], [19 + GX, 0, 0], [0, 0, -1.6], C.pave, 0.14);
  for (let i = 0; i < 7; i++) box(-18 + i * 3.6, 0.004, 5.0, 1.7, 0.004, 0.09, 0xd8d3bf, 'b', 0.3);
  quad([-19, 0, 0], [37, 0, 0], [0, 0, BACK], C.pave, 0.6);

  // ===== Hospital
  const F = 3.2;
  {
    const x0 = -17, w = 10.4, wall = 0xc3cbbf;
    for (const y of [0, 1, 3]) quad([x0, y * F, 0], [w, 0, 0], [0, F, 0], wall, 0.16);
    quad([x0, 0, -5], [0, 0, 5], [0, F * 4, 0], wall, 0.3); quad([x0 + w, 0, 0], [0, 0, -5], [0, F * 4, 0], wall, 0.3); quad([x0 + w, 0, -5], [-w, 0, 0], [0, F * 4, 0], wall, 0.6);
    for (let i = 1; i <= 4; i++) box(x0 - 0.06, i * F - 0.13, 0, w + 0.12, 0.2, 0.1, C.white, 'k', 0.2);
    quad([x0, 2 * F, 0], [0.9, 0, 0], [0, F, 0], wall, 0.16); quad([x0 + w - 0.9, 2 * F, 0], [0.9, 0, 0], [0, F, 0], wall, 0.16);
    quad([x0, F * 4, 0], [w, 0, 0], [0, 0, -5], C.concrete, 0.3); parapet(x0, F * 4, w, wall);
    inRoom(0, 0.13, () => {
      box(x0 + 3.2, 0.1, 0, 4, 2.5, 0.06, C.white, 'k');
      glow(0.7, () => { for (let i = 0; i < 4; i++) quad([x0 + 3.3 + i * 0.97, 0.15, 0.07], [0.89, 0, 0], [0, 2.35, 0], 0xcfe3d6, 0.4); });
      box(x0 + 2.7, 2.75, 0, 5, 0.12, 1.5, C.white, 'k'); for (const a of [2.9, 7.5]) limb([x0 + a, 0.1, 1.35], [x0 + a, 2.75, 1.35], 0.05, 0.05, C.steel);
      light(x0 + 5.2, 2.6, 0.8, 0.12, [2.2, 2.4, 2.1]);
    });
    sign('hospital', x0 + 2.9, 2.95, 0.12, 4.6, 0.72, 2.2);
    const W: [number, number, number][] = [[0.7, 0.9, 0], [8.4, 0.9, 0.9], [0.6, F + 0.9, 0], [2.6, F + 0.9, 1.2], [4.6, F + 0.9, 0], [6.6, F + 0.9, 0], [8.6, F + 0.9, 1.1], [0.8, 3 * F + 0.9, 0], [3.0, 3 * F + 0.9, 0], [5.4, 3 * F + 0.9, 1.0], [8.2, 3 * F + 0.9, 0]];
    for (const [x, y, l] of W) windowUnit(x0 + x, y, 0, 1.2, 1.35, l);
    ac(x0 + 3.95, F + 0.35, 0.02); ac(x0 + 7.2, 3 * F + 0.4, 0.02); pipe(x0 + 0.3, 0, F * 4); pipe(x0 + w - 0.25, 0, F * 4);
    for (const [x, z] of [[1.4, -2.6], [2.9, -2.8]]) tank(x0 + x, F * 4 + 0.2, z, 0.62, 1.25, 0x1b2226);
    box(x0 + 6.6, F * 4, -4.2, 2.6, 2.2, 2.2, wall, 'b'); windowUnit(x0 + 7.5, F * 4 + 0.8, -2.0, 0.7, 0.8, 0.8);
  }
  // NICU, second floor
  inRoom(ROOM.neonatal, 0.1, () => {
    const x = -16.1, y = 2 * F + 0.05, w = 8.6, h = 2.95;
    shell(x, y, w, h, 4.4, C.mint, C.tile, C.white, C.mintDeep);
    for (let i = 1; i < 9; i++) box(x + i * w / 9, y + 0.002, -4.4, 0.012, 0.003, 4.4, C.mintDeep, 'b', 1);
    for (const k of [1.5, 5.2]) { // ceiling lights, dimmed for the night
      glow(2.2, () => box(x + k, y + h - 0.05, -2.6, 1.5, 0.05, 0.3, 0xeaf5ec, 't', 0.3));
      for (const o of [0.3, 0.75, 1.2]) light(x + k + o, y + h - 0.16, -2.45, 0.1, [0.62, 0.72, 0.66]);
    }
    box(x + 4.75, y + 1.18, -4.37, 2.72, 1.44, 0.07, C.black); decal('ward', [x + 4.8, y + 1.23, -4.29], [2.62, 0, 0], [0, 1.34, 0], 1.7); light(x + 6.1, y + 1.9, -3.9, 0.3, [0.34, 0.34, 0.4]);
    const inc = (px: number, pz: number, kind: number) => at(px, y, pz, () => {
      for (const [a, b] of [[-0.42, -0.24], [0.42, -0.24], [-0.42, 0.24], [0.42, 0.24]]) { limb([a, 0.12, b], [a, 0.62, b], 0.022, 0.022, C.steel, 6); ball(a, 0.06, b, 0.055, C.dark, 1, 6); }
      box(-0.3, 0.26, -0.22, 0.6, 0.36, 0.44, C.white, '', 0.12); box(-0.52, 0.62, -0.32, 1.04, 0.16, 0.64, 0xdfe6e2, '', 0.08); soft(-0.44, 0.76, -0.25, 0.88, 0.09, 0.5, 0xf3f1ea, 0.04);
      for (const a of [0.35, 0.47]) box(-0.24, a, 0.222, 0.48, 0.02, 0.01, C.mintDeep, '', 1);
      // the baby, swaddled
      limb([-0.08, 0.89, 0], [0.2, 0.88, 0], 0.082, 0.055, [0xdfe7ee, 0xf0d9a8, 0xcfe3cf, 0xe9c9b8][kind], 12); ball(-0.2, 0.9, 0, 0.068, C.skin, 1, 10); ball(-0.215, 0.915, 0, 0.069, [C.white, C.rose, C.teal, C.mustard][kind], 1, 10);
      // hood frame; the glass is added at runtime
      for (const [a, b] of [[-0.48, -0.29], [0.48, -0.29], [-0.48, 0.29], [0.48, 0.29]]) limb([a, 0.78, b], [a * 0.92, 1.18, b * 0.86], 0.011, 0.011, 0xc6d3d3, 5);
      for (const s of [-1, 1]) { limb([-0.44, 1.18, 0.25 * s], [0.44, 1.18, 0.25 * s], 0.011, 0.011, 0xc6d3d3, 5); limb([0.44 * s, 1.18, -0.25], [0.44 * s, 1.18, 0.25], 0.011, 0.011, 0xc6d3d3, 5); }
      decal('hood', [0, 0.98, 0], [0.96, 0, 0], [0, 0.4, 0]);
      limb([0.62, 0.1, -0.3], [0.62, 1.4, -0.3], 0.02, 0.02, C.steel, 6); can(0.62, 0.02, -0.3, 0.16, 0.05, C.dark, 14);
      box(0.4, 1.32, -0.33, 0.46, 0.34, 0.08, C.dark, '', 0.12); decal('vitals' + kind, [0.42, 1.34, -0.245], [0.42, 0, 0], [0, 0.3, 0], 2.6);
      light(0.62, 1.48, -0.1, 0.08, kind === 1 ? [0.55, 0.12, 0.08] : [0.1, 0.32, 0.26]);
      if (kind === 2) { // phototherapy
        glow(5, () => box(-0.3, 1.5, -0.1, 0.6, 0.03, 0.2, 0x4aa8ff, '', 0.2)); limb([-0.55, 0.7, -0.3], [-0.3, 1.52, -0.2], 0.016, 0.016, C.steel, 5);
        for (const o of [-0.2, 0, 0.2]) light(o, 1.42, 0, 0.05, [0.05, 0.42, 1.15]);
      }
    });
    inc(x + 0.95, -3.3, 0); inc(x + 2.6, -3.3, 1); inc(x + 4.15, -1.6, 2); inc(x + 1.2, -1.15, 3);
    // a doctor reading the ward display, a nurse at bed two
    at(x + 5.45, y, -2.45, () => stander({ top: 0xeef0ec, low: C.blueDeep, hair: 'bun', coat: true }, [[-0.2, 1.12, 0.28], [0.12, 1.15, 0.3]], 0.42, -0.12), Math.PI * 0.9);
    at(x + 2.15, y, -2.35, () => stander({ top: C.teal, low: C.teal, hair: 'short', skin: C.skin2 }, [[-0.08, 1.0, 0.42], [0.14, 1.02, 0.4]], 0, 0.35), Math.PI * 0.95);
    box(x + 6.35, y, -1.75, 2.0, 0.92, 0.6, 0xcad6cc, 'b'); box(x + 6.28, y + 0.92, -1.8, 2.14, 0.05, 0.72, C.wood); box(x + 6.7, y + 0.97, -1.55, 0.5, 0.02, 0.3, C.paper); can(x + 7.45, y + 0.97, -1.5, 0.045, 0.1, C.rose, 10); stack(x + 7.85, y + 0.97, -1.5, 4);
    at(x + 7.1, y, -0.85, () => chair(C.teal), 0.5);
    box(x + 0.05, y + 0.85, -0.7, 0.4, 0.12, 0.5, C.white); limb([x + 0.1, y + 0.97, -0.45], [x + 0.1, y + 1.2, -0.45], 0.015, 0.015, C.steel, 6); limb([x + 0.1, y + 1.2, -0.45], [x + 0.28, y + 1.18, -0.45], 0.015, 0.015, C.steel, 6);
    decal('clock', [x + 3.75, y + 2.1, -4.36], [0.42, 0, 0], [0, 0.42, 0]);
    for (let i = 0; i < 9; i++) limb([x + 8.3 + Math.sin(i * 1.7) * 0.04, y + 0.3, -4.1 + i * 0.13], [x + 8.3 + Math.sin(i * 1.7) * 0.04, y + 2.5, -4.1 + i * 0.13], 0.07, 0.06, 0x9fc3bb, 7, false);
  });

  // ===== Apartments
  {
    const x0 = -5.8, w = 11.6, wall = 0xc39a72, trim = 0xe0cfae, cut = new Set(['1r', '2l', '3r']);
    for (let f = 1; f < 4; f++) for (const s of ['l', 'r']) if (!cut.has(f + s)) {
      const x = s === 'l' ? x0 : 0; quad([x, f * F, 0], [5.8, 0, 0], [0, F, 0], wall, 0.15);
      windowUnit(x + 0.9, f * F + 0.95, 0, 1.3, 1.35, f === 2 ? 1.0 : 0); windowUnit(x + 3.4, f * F + 0.12, 0, 1.0, 2.2, f === 3 ? 0.9 : 0, C.green, false);
      if (f > 1) { railing(x + 2.8, f * F + 0.1, 0, 2.5, 1.0, C.green); plant(x + 3.05, f * F + 0.1, 0.6, 0.8); plant(x + 5.0, f * F + 0.1, 0.65, 0.65, C.ochre); } ac(x + 1.1, f * F + 0.25, 0.02);
    }
    quad([x0, 0, -5], [0, 0, 5], [0, F * 4, 0], wall, 0.3); quad([x0 + w, 0, 0], [0, 0, -5], [0, F * 4, 0], wall, 0.22); quad([x0 + w, 0, -5], [-w, 0, 0], [0, F * 4, 0], wall, 0.6);
    for (let i = 1; i <= 4; i++) box(x0 - 0.05, i * F - 0.14, 0, w + 0.1, 0.19, 0.08, trim, 'k', 0.18);
    box(-0.16, F, -0.02, 0.32, F * 3, 0.06, trim, 'k', 0.18); box(x0, F, -0.02, 0.17, F * 3, 0.06, trim, 'k', 0.18); box(x0 + w - 0.17, F, -0.02, 0.17, F * 3, 0.06, trim, 'k', 0.18);
    pipe(x0 + 0.4, 0, F * 2, 0.07); pipe(5.35, 0, F, 0.07);
    // roof
    const R = F * 4; quad([x0, R, 0], [w, 0, 0], [0, 0, -5], 0xa38468, 0.2); parapet(x0, R, w, wall, 0.75);
    tank(-4.3, R + 0.3, -3.2, 0.65, 1.3, 0x1b2226); for (const a of [-0.4, 0.4]) box(-4.4 + a, R, -3.6, 0.15, 0.3, 0.8, C.brick, 'b');
    for (const a of [-2.2, 2.6]) limb([a, R, -1.5], [a, R + 1.9, -1.5], 0.035, 0.035, C.steel);
    { let p: V3 = [-2.2, R + 1.85, -1.5]; for (let i = 1; i <= 12; i++) { const q: V3 = [-2.2 + i * 0.4, R + 1.85 - 0.2 * Math.sin(i / 12 * Math.PI), -1.5]; limb(p, q, 0.008, 0.008, C.white, 4, false); p = q; } }
    sway = 1;
    for (const [x, cw, ch, c] of [[-1.8, 0.7, 1.0, C.mustard], [-0.9, 0.55, 0.6, C.white], [-0.1, 0.9, 1.15, C.rose], [1.0, 0.5, 0.65, C.teal], [1.7, 0.6, 0.9, C.sky]]) quad([x, R + 1.7 - ch, -1.49], [cw, 0, 0], [0, ch, 0], c, 0.1);
    sway = 0;
    box(3.6, R, -4.4, 1.9, 2.3, 2.2, wall, 'b', 0.2); box(3.45, R + 2.3, -4.55, 2.2, 0.12, 2.5, trim); box(4.1, R + 0.05, -2.2, 0.8, 1.9, 0.04, C.blue, 'k'); light(4.5, R + 2.15, -1.9, 0.06, [1.5, 0.95, 0.45]); glow(5, () => ball(4.5, R + 2.15, -2.05, 0.06, 0xffc877));
    for (const [x, s] of [[-5.2, 1], [-3.2, 0.8], [0.6, 0.9], [3.1, 1.1]]) plant(x, R, -0.45, s, pick([C.brick, C.ochre, C.blue]));
    at(-0.6, R, -3.2, () => { limb([0, 0, 0], [0, 0.5, 0], 0.03, 0.03, C.steel); at(0, 0.62, 0, () => { for (let r = 1; r <= 4; r++) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, b = (i + 1) / 16 * 6.283, q = (k: number, t: number): V3 => [Math.cos(t) * k * 0.13, k * k * 0.014, Math.sin(t) * k * 0.13], n: V3 = [0, 1, 0]; const i0 = vert(q(r - 1, a), n, C.white), i1 = vert(q(r, a), n, C.white), i2 = vert(q(r, b), n, C.white), i3 = vert(q(r - 1, b), n, C.white); I.push(i0, i2, i1, i0, i3, i2); } }, 0.6, 0.9); });
    // ground floor: tea stall (open) and two shutters
    quad([x0, 2.75, 0], [w, 0, 0], [0, 0.45, 0], wall, 0.15); for (const x of [x0, -0.25, 2.65, 5.5]) box(x, 0, -0.1, 0.32, 2.8, 0.14, trim, 'bk', 0.18);
    inRoom(0, 0.12, () => {
      const sx = -5.48, sw = 5.23; shell(sx, 0.05, sw, 2.7, 2.6, 0x4f8a80, 0x857a6a, C.plaster, C.blueDeep);
      for (const y of [1.3, 1.75, 2.2]) { box(sx + 0.3, y, -2.55, 4.6, 0.04, 0.3, C.wood); for (let i = 0; i < 20; i++) if (rnd() > 0.15) can(sx + 0.45 + i * 0.23, y + 0.04, -2.38, 0.06 + rnd() * 0.025, 0.14 + rnd() * 0.14, pick([C.mustard, C.red, C.leaf, C.paper, C.rose, C.steel]), 10); }
      box(sx + 1.1, 0.05, -0.75, 2.9, 0.92, 0.6, C.blue, 'b'); box(sx + 1.0, 0.97, -0.82, 3.1, 0.06, 0.75, C.steel);
      can(sx + 1.6, 1.03, -0.45, 0.2, 0.07, C.black); can(sx + 1.6, 1.1, -0.45, 0.17, 0.2, C.steel, 16, 0.2); can(sx + 2.3, 1.03, -0.5, 0.15, 0.3, C.steel, 14, 0.1);
      for (let i = 0; i < 6; i++) can(sx + 2.75 + (i % 3) * 0.11, 1.03, -0.55 + Math.floor(i / 3) * 0.13, 0.034, 0.09, 0xd9a066, 8, 0.042); for (let i = 0; i < 3; i++) can(sx + 3.35 + i * 0.22, 1.03, -0.5, 0.085, 0.24, pick([C.mustard, C.paper, C.rose]), 12);
      at(sx + 2.0, 0.05, -1.35, () => stander({ top: C.mustard, low: C.dark, hair: 'short', skin: C.skin2 }, [[-0.2, 1.1, 0.4], [0.2, 1.12, 0.42]]), 0.1);
      for (const k of [1.4, 3.6]) { limb([sx + k, 2.75, -0.7], [sx + k, 2.25, -0.7], 0.008, 0.008, C.black, 4); glow(6, () => ball(sx + k, 2.2, -0.7, 0.07, 0xffc26a)); light(sx + k, 2.07, -0.7, 0.07, [3.4, 2.05, 0.9]); }
    });
    sway = 0.2;
    for (let i = 0; i < 10; i++) { quad([-5.5 + i * 0.525, 2.45, 1.15], [0.525, 0, 0], [0, 0.3, -1.1], i % 2 ? C.red : C.paper, 0.13); quad([-5.5 + i * 0.525, 2.3, 1.15], [0.525, 0, 0], [0, 0.16, 0], i % 2 ? C.red : C.paper, 0.2); }
    sway = 0;
    sign('chai', -5.0, 2.78, 0.05, 4.2, 0.62, 1.5);
    for (const [x, sw, c] of [[0.07, 2.58, C.shutter], [2.97, 2.53, 0x4d7f6b]]) { box(x, 0.1, -0.04, sw, 2.6, 0.02, c, 'k', 0.15); for (let i = 0; i < 20; i++) box(x, 0.14 + i * 0.128, -0.02, sw, 0.07, 0.035, c, 'k', 0.3); box(x + sw / 2 - 0.12, 0.3, 0.02, 0.24, 0.04, 0.03, C.dark); }
    sign('books', 0.15, 2.78, 0.05, 2.45, 0.62); sign('tailor', 3.0, 2.78, 0.05, 2.45, 0.62);
    box(-1.4, 0.45, 0.75, 1.5, 0.05, 0.32, C.wood); for (const a of [-1.3, -0.05]) box(a, 0.1, 0.8, 0.06, 0.36, 0.22, C.woodDark, 'tb');
    at(-0.9, 0.07, 0.82, () => sitter({ top: C.blue, low: C.plaster, hair: 'grey', skin: C.skin2 }, 'none', 0.12, 0.2), -0.3); can(-0.35, 0.5, 0.9, 0.034, 0.09, 0xd9a066, 8, 0.042);
  }
  // Manjha: first floor, right
  inRoom(ROOM.manjha, 0.1, () => {
    const x = 0.17, y = F + 0.05, w = 5.45, h = 2.95;
    shell(x, y, w, h, 4.3, 0xc98a6e, 0x9a6b48, C.paper, 0xa65e4c);
    quad([x + 0.7, y + 0.012, -0.5], [3.7, 0, 0], [0, 0, -2.3], C.rose); quad([x + 0.85, y + 0.018, -0.65], [3.4, 0, 0], [0, 0, -2.0], 0x7f3440); quad([x + 1.05, y + 0.024, -0.85], [3.0, 0, 0], [0, 0, -1.6], C.rose);
    const sf = C.mustard, cu = 0xe3ab45;
    at(x + 0.75, y, -3.7, () => {
      soft(0, 0.12, 0, 2.7, 0.32, 0.95, sf, 0.1, 20); soft(0, 0.3, -0.12, 2.7, 0.65, 0.3, sf, 0.12, 20); soft(-0.05, 0.15, 0, 0.3, 0.52, 0.95, sf, 0.12); soft(2.45, 0.15, 0, 0.3, 0.52, 0.95, sf, 0.12);
      soft(0.28, 0.4, 0.12, 1.07, 0.16, 0.8, cu, 0.07); soft(1.36, 0.4, 0.12, 1.07, 0.16, 0.8, cu, 0.07); at(0.42, 0.62, 0.2, () => soft(-0.18, -0.02, -0.06, 0.38, 0.36, 0.14, C.teal, 0.06), 0.3, -0.25);
    });
    at(x + 2.45, y + 0.04, -3.25, () => sitter({ top: C.teal, low: C.paper, hair: 'long' }, 'phone', 0.06, 0.5), -0.08);
    // her mother, very casually not looking
    at(x + 4.35, y, -2.5, () => {
      soft(-0.42, 0.1, -0.42, 0.84, 0.36, 0.8, C.green, 0.1); soft(-0.42, 0.35, -0.48, 0.84, 0.62, 0.24, C.green, 0.1); soft(-0.5, 0.15, -0.4, 0.2, 0.5, 0.78, C.green, 0.08); soft(0.3, 0.15, -0.4, 0.2, 0.5, 0.78, C.green, 0.08);
      sitter({ top: C.rose, low: C.rose, hair: 'bun' }, 'book', 0.02, 0.2);
    }, -0.75);
    box(x + 1.55, y + 0.34, -2.05, 1.25, 0.05, 0.62, C.wood); for (const [a, b] of [[1.6, -2.0], [2.7, -2.0], [1.6, -1.5], [2.7, -1.5]]) box(x + a, y, b, 0.05, 0.34, 0.05, C.woodDark, 'tb');
    can(x + 1.95, y + 0.39, -1.75, 0.04, 0.1, C.steel, 10); can(x + 2.35, y + 0.39, -1.7, 0.13, 0.05, C.brick, 14, 0.16); for (let i = 0; i < 5; i++) ball(x + 2.3 + (i % 3) * 0.06, y + 0.46, -1.74 + (i % 2) * 0.07, 0.04, pick([C.mustard, C.red]), 1, 6);
    windowUnit(x + 1.2, y + 1.25, -4.28, 1.7, 1.15, 0, C.woodDark, false); for (const [a, b] of [[0.85, 1.35], [2.8, 3.3]]) for (let i = 0; i < 6; i++) limb([x + a + (b - a) * i / 5, y + 0.75, -4.12], [x + a + (b - a) * i / 5, y + 2.55, -4.12], 0.055, 0.05, 0xe2b98a, 6, false); limb([x + 0.7, y + 2.57, -4.1], [x + 3.45, y + 2.57, -4.1], 0.02, 0.02, C.woodDark, 6);
    // a framed picture with a marigold garland
    sign('portrait', x + 3.85, y + 1.6, -4.29, 0.6, 0.75, 0, C.woodDark); for (let i = 0; i <= 18; i++) { const t = i / 18; ball(x + 3.8 + 0.7 * t, y + 2.38 - Math.sin(t * Math.PI) * 0.75, -4.18, 0.036, i % 2 ? 0xe8951f : 0xe0b02a, 1, 6); }
    can(x + 0.35, y, -3.5, 0.25, 0.55, C.wood, 16); can(x + 0.35, y + 0.55, -3.5, 0.06, 0.22, C.brick, 12); glow(2.6, () => limb([x + 0.35, y + 0.78, -3.5], [x + 0.35, y + 1.08, -3.5], 0.2, 0.13, 0xffc98a, 16, false)); light(x + 0.35, y + 1.15, -3.45, 0.1, [3.0, 1.75, 0.8]); light(x + 0.35, y + 0.74, -3.4, 0.08, [1.2, 0.7, 0.32]);
    glow(5, () => limb([x + 2.4, y + h - 0.12, -4.2], [x + 3.4, y + h - 0.12, -4.2], 0.03, 0.03, 0xfff0d2, 8)); for (const k of [2.5, 2.9, 3.3]) light(x + k, y + h - 0.2, -4.05, 0.05, [1.05, 0.85, 0.6]);
    plant(x + 5.05, y, -3.8, 1.7, C.ochre); fanRod(x + 2.75, y + h, -2.0);
  });
  // Dating: third floor, right
  inRoom(ROOM.dating, 0.1, () => {
    const x = 0.17, y = 3 * F + 0.05, w = 5.45, h = 2.95;
    shell(x, y, w, h, 4.3, 0x3d6e8c, 0x7a5a44, 0x9fb4bd, undefined, 0x356480); quad([x + 0.5, y + 0.012, -0.35], [2.6, 0, 0], [0, 0, -1.5], C.mustard); quad([x + 0.65, y + 0.018, -0.5], [2.3, 0, 0], [0, 0, -1.2], 0xe6c67a);
    at(x + 2.3, y, -3.95, () => {
      box(-0.05, 0.1, 0, 2.75, 0.24, 1.5, C.wood); box(2.66, 0.1, -0.05, 0.08, 0.95, 1.6, C.woodDark); soft(0, 0.3, 0.03, 2.66, 0.22, 1.44, C.paper, 0.09, 22); soft(-0.02, 0.36, 0.01, 1.7, 0.2, 1.5, C.rose, 0.09, 22); at(2.3, 0.6, 0.72, () => soft(-0.28, -0.1, -0.45, 0.5, 0.2, 0.9, C.white, 0.09), 0, 0, 0.35);
      // lying down, phone held above
      at(0.62, 0.68, 0.72, () => {
        const l: Look = { top: C.teal, low: C.dark, hair: 'short' };
        body([0, 0.75, 0], [0, 1.28, 0.02], l); head(0, 1.48, 0.1, l, 0.35);
        leg([-0.09, 0.75, 0], [-0.13, 0.36, 0.28], [-0.12, 0.0, 0.02], l); leg([0.09, 0.75, 0], [0.11, 0.35, 0.04], [0.12, -0.05, 0.03], l);
        arm([-0.18, 1.2, 0.03], [-0.24, 1.08, 0.24], [-0.05, 1.3, 0.42], l); arm([0.18, 1.2, 0.03], [0.24, 1.08, 0.24], [0.05, 1.3, 0.42], l);
        at(0, 1.35, 0.46, () => { box(-0.04, -0.075, 0, 0.08, 0.16, 0.012, C.black, '', 1); glow(5, () => quad([0.037, -0.07, -0.002], [-0.074, 0, 0], [0, 0.15, 0], 0xbfe6ff, 1)); }, 0, -0.35);
        light(0, 1.38, 0.36, 0.05, [0.7, 1.35, 1.75]);
      }, -Math.PI / 2, -Math.PI / 2);
    });
    let k = 0; // string lights
    for (let s = 0; s < 3; s++) for (let i = 0; i <= 8; i++) { const t = i / 8, a = x + 0.5 + s * 1.55 + t * 1.55, b = y + 2.55 - Math.sin(t * Math.PI) * 0.32; glow(6, () => ball(a, b, -4.24, 0.026, [0xffb35a, 0xffd08a][k++ % 2], 1, 5)); if (i % 2 === 0) light(a, b, -4.12, 0.05, [0.34, 0.19, 0.075]); }
    box(x + 0.3, y + 0.72, -4.2, 1.6, 0.05, 0.65, C.wood); for (const [a, b] of [[0.33, -4.15], [1.8, -4.15], [0.33, -3.65], [1.8, -3.65]]) box(x + a, y, b, 0.05, 0.72, 0.05, C.woodDark, 'tb');
    box(x + 0.85, y + 0.77, -3.95, 0.42, 0.02, 0.28, C.steel); at(x + 0.85, y + 0.79, -3.95, () => { box(0, 0, 0, 0.42, 0.28, 0.015, C.dark); decal('laptop', [0.015, 0.015, 0.02], [0.39, 0, 0], [0, 0.25, 0], 1.2); }, 0, -0.25); stack(x + 0.55, y + 0.77, -3.85, 5); can(x + 1.6, y + 0.77, -3.9, 0.05, 0.12, C.rose, 10); at(x + 1.1, y, -3.1, () => chair(C.ochre), 2.7);
    sign('poster1', x + 0.6, y + 1.25, -4.29, 0.55, 0.78, 0, C.white); sign('poster2', x + 1.3, y + 1.4, -4.29, 0.45, 0.6, 0, C.white);
    box(x + 5.0, y, -2.3, 0.42, 2.1, 1.4, C.wood); box(x + 4.985, y + 0.1, -1.61, 0.02, 1.9, 0.015, C.woodDark); limb([x + 4.97, y + 1.0, -1.72], [x + 4.97, y + 1.2, -1.72], 0.015, 0.015, C.mustard, 5);
    for (const [a, b] of [[1.0, -1.1], [1.2, -0.95]]) limb([x + a, y + 0.05, b], [x + a + 0.16, y + 0.05, b - 0.1], 0.05, 0.04, C.white, 7);
    plant(x + 0.35, y, -2.6, 1.3, C.white); fanRod(x + 2.75, y + h, -2.0);
  });
  // Leaflet: second floor, left
  inRoom(ROOM.leaflet, 0.1, () => {
    const x = -5.62, y = 2 * F + 0.05, w = 5.45, h = 2.95;
    shell(x, y, w, h, 4.3, 0x4f8262, 0x9a6b42, C.paper, undefined, 0x457556); quad([x + 1.4, y + 0.012, -0.55], [3.2, 0, 0], [0, 0, -2.4], 0xcdbb8a); quad([x + 1.6, y + 0.018, -0.75], [2.8, 0, 0], [0, 0, -2.0], C.brick);
    const s0 = x + 0.15, sw = 3.1; // shelves
    for (const o of [0, sw / 2, sw]) box(s0 + o, y, -4.28, 0.05, 2.45, 0.36, C.wood);
    for (let i = 0; i < 8; i++) {
      box(s0, y + 0.05 + i * 0.34, -4.28, sw, 0.035, 0.36, C.wood); if (i === 7) break;
      for (const o of [0.07, sw / 2 + 0.07]) if (i === 3 && o > 1) { can(s0 + o + 0.3, y + 0.085 + i * 0.34, -4.1, 0.08, 0.16, C.teal, 12, 0.05); ball(s0 + o + 0.8, y + 0.17 + i * 0.34, -4.1, 0.085, C.mustard); } else books(s0 + o, y + 0.085 + i * 0.34, -4.22, sw / 2 - 0.12 - (rnd() > 0.6 ? 0.35 : 0), 0.26);
    }
    const g = 0xc7793a;
    at(x + 3.25, y, -2.5, () => {
      soft(-0.5, 0.12, -0.45, 1.0, 0.36, 0.95, g, 0.12, 18); soft(-0.5, 0.35, -0.55, 1.0, 0.8, 0.3, g, 0.13, 18); soft(-0.62, 0.15, -0.45, 0.24, 0.55, 0.92, g, 0.1); soft(0.38, 0.15, -0.45, 0.24, 0.55, 0.92, g, 0.1);
      at(0, 0.03, 0.02, () => sitter({ top: C.paper, low: C.blueDeep, hair: 'bun' }, 'book', 0.0, 0.4));
    }, -0.35);
    at(x + 2.35, y, -1.5, () => soft(-0.3, 0.05, -0.25, 0.6, 0.32, 0.5, g, 0.12), 0.2);
    can(x + 4.55, y, -2.9, 0.18, 0.04, C.black, 16); limb([x + 4.55, y, -2.9], [x + 4.55, y + 1.75, -2.9], 0.018, 0.018, C.black, 6); limb([x + 4.55, y + 1.75, -2.9], [x + 4.15, y + 1.95, -2.75], 0.018, 0.018, C.black, 6);
    glow(3.4, () => limb([x + 4.05, y + 1.68, -2.72], [x + 4.12, y + 1.95, -2.74], 0.24, 0.09, 0xffd79a, 18, false)); for (const [a, b, c] of [[4.05, 1.62, 1], [4.1, 2.05, 0.35]]) light(x + a, y + b, -2.72, 0.09, [6.2 * c, 3.9 * c, 1.9 * c]);
    can(x + 4.5, y, -2.1, 0.22, 0.5, C.wood, 16); can(x + 4.5, y + 0.5, -2.1, 0.05, 0.1, C.white, 10); stack(x + 1.0, y, -1.3, 7); stack(x + 1.35, y, -1.15, 4); stack(x + 4.75, y, -1.2, 9); plant(x + 5.0, y, -3.7, 2.0, C.brick);
    windowUnit(x + 3.75, y + 1.2, -4.28, 1.1, 1.3, 0, C.white, false); fanRod(x + 2.4, y + h, -1.7);
  });

  // ===== Hostel and coaching centre, with the basement library
  {
    const x0 = 6.85, w = 9.85, wall = 0x9fb0a6;
    for (const f of [0, 1, 2]) quad([x0, f * F, 0], [w, 0, 0], [0, F, 0], wall, 0.16);
    quad([x0, 0, -5], [0, 0, 5], [0, F * 3, 0], wall, 0.22); quad([x0 + w, 0, 0], [0, 0, -5], [0, F * 3, 0], wall, 0.3); quad([x0 + w, 0, -5], [-w, 0, 0], [0, F * 3, 0], wall, 0.6); quad([x0, F * 3, 0], [w, 0, 0], [0, 0, -5], C.concrete, 0.25);
    for (let i = 1; i <= 3; i++) box(x0 - 0.05, i * F - 0.13, 0, w + 0.1, 0.18, 0.1, C.white, 'k', 0.2); parapet(x0, F * 3, w, wall, 0.65);
    for (const f of [1, 2]) for (let i = 0; i < 5; i++) windowUnit(x0 + 0.6 + i * 1.85, f * F + 0.9, 0, 1.05, 1.3, [[0, 1.1, 0, 0.9, 0], [1, 0, 0, 1.2, 0.9]][f - 1][i]);
    ac(x0 + 1.7, F + 0.3, 0.02); ac(x0 + 7.3, 2 * F + 0.3, 0.02); pipe(x0 + 0.25, 0, F * 3); pipe(x0 + 9.5, 0, F * 3);
    sign('coaching', x0 + 0.5, 2.35, 0.03, 5.2, 0.78, 1.6); sign('library', x0 + 6.2, 2.35, 0.03, 3.1, 0.78, 1.9);
    windowUnit(x0 + 0.7, 0.6, 0, 1.6, 1.4, 0.9, C.white, false); windowUnit(x0 + 2.9, 0.6, 0, 1.6, 1.4, 0, C.white, false); box(x0 + 6.6, 0, 0, 1.3, 2.15, 0.05, C.blueDeep, 'kb');
    sign('notice1', x0 + 4.85, 0.75, 0.02, 0.75, 1.05); sign('notice2', x0 + 5.7, 0.9, 0.02, 0.6, 0.85); sign('notice1', x0 + 8.2, 0.8, 0.02, 0.75, 1.05);
    tank(x0 + 7.5, F * 3 + 0.2, -3, 0.62, 1.25, 0x1b2226); tank(x0 + 1.5, F * 3 + 0.2, -3.2, 0.55, 1.1, 0xb9c4c0);
  }
  inRoom(ROOM.upsc, 0.1, () => {
    const x = 7.05, y = -3.4, w = 9.45, h = 3.15;
    shell(x, y, w, h, 4.6, C.damp, 0x6e716c, 0xa3a79d, C.dampLow); quad([6.85, -3.4, 0], [0.2, 0, 0], [0, 3.4, 0], C.concrete); quad([16.5, -3.4, 0], [0.2, 0, 0], [0, 3.4, 0], C.concrete); quad([7.05, -0.25, 0], [9.45, 0, 0], [0, 0.25, 0], C.concrete);
    for (let i = 0; i < 26; i++) box(x + rnd() * (w - 0.6), y + 0.95, -4.585, 0.1 + rnd() * 0.5, 0.05 + rnd() * 0.3, 0.004, 0x747f73, 'k', 0.4); // damp
    for (const k of [1.6, 4.6, 7.4]) { // tube lights
      box(x + k - 0.05, y + h - 0.09, -2.55, 1.4, 0.07, 0.12, C.white); glow(6, () => limb([x + k, y + h - 0.13, -2.49], [x + k + 1.3, y + h - 0.13, -2.49], 0.024, 0.024, 0xe3f6e6, 8));
      for (const o of [0.15, 0.5, 0.85, 1.2]) light(x + k + o, y + h - 0.2, -2.49, 0.03, [1.02, 1.22, 1.02]);
    }
    const looks: Look[] = [{ top: C.blue, low: C.dark, hair: 'short' }, { top: C.rose, low: C.dark, hair: 'long' }, { top: C.mustard, low: C.blueDeep, hair: 'short', skin: C.skin2 }, { top: C.paper, low: C.dark, hair: 'short' }, { top: C.green, low: C.plaster, hair: 'bun' }, { top: 0x6a7b86, low: C.dark, hair: 'short', skin: C.skin2 }];
    let n = 0;
    for (const [z, ks] of [[-3.75, [0.6, 2.0, 3.4, 4.8, 6.2]], [-1.55, [0.75, 2.4, 4.05, 5.7]]] as [number, number[]][]) for (const k of ks) at(x + k, y, z, () => {
      const back = z < -2, empty = k === 4.8 || k === 4.05;
      box(0, 0.7, -0.5, 1.15, 0.04, 0.6, C.wood); for (const a of [0.02, 1.09]) box(a, 0, -0.45, 0.04, 0.7, 0.5, C.woodDark, 'tb');
      if (back) { box(-0.03, 0.74, -0.5, 0.03, 0.5, 0.55, 0xb59a6a); box(1.15, 0.74, -0.5, 0.03, 0.5, 0.55, 0xb59a6a); box(-0.03, 0.74, -0.53, 1.21, 0.5, 0.03, 0xb59a6a); }
      stack(0.2, 0.74, -0.25, 4 + Math.floor(rnd() * 7)); if (rnd() > 0.35) stack(0.98, 0.74, -0.3, 3 + Math.floor(rnd() * 5)); box(0.42, 0.742, -0.2, 0.17, 0.012, 0.22, C.white, 'b'); box(0.6, 0.742, -0.2, 0.17, 0.012, 0.22, C.paper, 'b');
      at(0.58, 0, 0.52, () => chair(C.shutter), empty ? 2.6 : Math.PI); if (!empty) at(0.58, 0, 0.5, () => sitter(looks[n++ % 6], 'desk', 0.17, 0.6), Math.PI + (rnd() - 0.5) * 0.2);
    });
    sign('timetable', x + 1.0, y + 1.45, -4.59, 1.1, 0.8, 0, C.woodDark); decal('clock', [x + 3.3, y + 1.95, -4.57], [0.45, 0, 0], [0, 0.45, 0]); sign('silence', x + 5.1, y + 1.75, -4.59, 1.2, 0.36, 0, C.red); sign('notice2', x + 2.4, y + 1.45, -4.59, 0.55, 0.75);
    for (let i = 0; i < 9; i++) box(x + 8.0, y, -4.5 + i * 0.36, 1.4, 0.36 * (9 - i) - 0.05, 0.36, C.concrete, 'kb'); limb([x + 7.95, y + 0.9, -1.35], [x + 7.95, y + 3.1, -3.9], 0.025, 0.025, C.red, 6); limb([x + 7.95, y, -1.35], [x + 7.95, y + 0.9, -1.35], 0.025, 0.025, C.red, 6);
    pipe(x + 7.6, y, y + h, -4.45, C.steel); limb([x + 0.1, y + h - 0.35, -4.4], [x + 7.6, y + h - 0.35, -4.4], 0.05, 0.05, C.steel, 8); for (const k of [3.4, 6.4]) fanRod(x + k, y + h, -1.4);
  });

  // ===== The electric car, charging
  inRoom(ROOM.greenwashed, 0.09, () => {
    type Sec = [number, number, number, number]; // x, low, high, width factor
    at(1.2, 0.02, 3.35, () => {
      const c = 0xd9e2dc, L = 3.9, W = 1.66;
      const loft = (pr: Sec[], col: number, half: number, e = 5) => {
        const b = P.length / 3, S = 28, q = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 2 / e), nn = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 1.4);
        for (const [x, lo, hi, k] of pr) for (let i = 0; i <= S; i++) { const a = i / S * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); vert([x - L / 2, (lo + hi) / 2 + q(sa) * (hi - lo) / 2, q(ca) * half * k], [x < 0.3 ? -0.5 : x > 3.6 ? 0.5 : 0, nn(sa), nn(ca)], col); }
        strip(b, pr.length - 1, S);
        for (const j of [0, pr.length - 1]) { const [x, lo, hi] = pr[j], cc = vert([x - L / 2, (lo + hi) / 2, 0], [j ? 1 : -1, 0, 0], col); for (let i = 0; i < S; i++) { const k = b + j * (S + 1) + i; I.push(cc, k, k + 1); } }
      };
      const fill = (pr: Sec[], n: number) => { const o: Sec[] = []; for (let i = 0; i < pr.length - 1; i++) { const s = Math.max(1, Math.round((pr[i + 1][0] - pr[i][0]) / n)); for (let k = 0; k < s; k++) o.push(pr[i].map((v, j) => v + (pr[i + 1][j] - v) * k / s) as Sec); } o.push(pr[pr.length - 1]); return o; };
      loft(fill([[0, 0.42, 0.74, 0.78], [0.06, 0.3, 0.86, 0.9], [0.35, 0.26, 0.93, 0.98], [1.0, 0.26, 1.0, 1], [2.9, 0.26, 1.02, 1], [3.55, 0.28, 0.99, 0.98], [3.82, 0.32, 0.93, 0.92], [3.9, 0.42, 0.82, 0.84]], 0.12), c, W / 2);
      loft(fill([[0.62, 0.9, 1.0, 0.86], [1.18, 0.9, 1.4, 0.8], [1.6, 0.9, 1.5, 0.78], [2.6, 0.9, 1.52, 0.78], [3.2, 0.9, 1.42, 0.8], [3.72, 0.9, 1.0, 0.84]], 0.12), 0x20303a, W / 2, 4);
      loft(fill([[1.35, 1.43, 1.5, 0.74], [1.6, 1.46, 1.545, 0.74], [2.6, 1.48, 1.565, 0.74], [3.1, 1.42, 1.5, 0.74]], 0.12), c, W / 2, 4);
      for (const [px, o] of [[1.32, -0.22], [2.12, 0], [2.95, 0.2]]) for (const s of [-1, 1]) limb([px - L / 2 + o, 0.98, 0.69 * s], [px - L / 2, 1.47, 0.62 * s], 0.035, 0.03, c, 6);
      for (const px of [0.78, 3.12]) for (const s of [-1, 1]) at(px - L / 2, 0.31, 0.75 * s, () => {
        limb([0, 0, -0.1], [0, 0, 0.1], 0.31, 0.31, C.black, 22, false);
        at(0, 0, 0.105 * s, () => { disc(0, 0, 0, 0.31, C.black, 22); disc(0, 0.006, 0, 0.2, C.steel, 18); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; limb([0, 0.012, 0], [Math.cos(a) * 0.18, 0.012, Math.sin(a) * 0.18], 0.025, 0.018, C.dark, 5); } }, 0, s * Math.PI / 2);
      });
      box(1.14 - L / 2, 0.24, W / 2 - 0.02, 1.62, 0.1, 0.03, 0x5fae5c);
      glow(1.5, () => { for (const s of [-1, 1]) { box(L / 2 - 0.08, 0.66, s * 0.55 - 0.14, 0.05, 0.09, 0.28, C.red); box(-L / 2 + 0.02, 0.66, s * 0.55 - 0.14, 0.05, 0.09, 0.28, 0xeaf5ff); } });
      for (const px of [1.75, 2.55]) box(px - L / 2, 0.8, W / 2, 0.16, 0.03, 0.02, C.dark); limb([-0.05, 0.36, W / 2 + 0.005], [-0.05, 0.92, W / 2], 0.006, 0.006, 0x8d9993, 4);
      box(3.42 - L / 2, 0.72, -W / 2 - 0.012, 0.18, 0.16, 0.03, C.dark);
    });
    box(3.55, 0.1, 1.05, 0.5, 1.65, 0.34, 0xe5ebe4); box(3.5, 0.1, 1.0, 0.6, 0.08, 0.44, C.dark); glow(4, () => box(3.55, 1.6, 1.392, 0.5, 0.05, 0.012, 0x4ce06a)); decal('charger', [3.6, 1.1, 1.396], [0.4, 0, 0], [0, 0.42, 0], 2.2);
    light(3.8, 1.45, 1.65, 0.12, [0.35, 1.5, 0.55]); light(3.8, 0.7, 1.7, 0.1, [0.12, 0.55, 0.2]);
    let p: V3 = [3.8, 0.85, 1.4];
    for (let i = 1; i <= 16; i++) { const t = i / 16, q: V3 = [3.8 - 1.13 * t + Math.sin(t * Math.PI) * 0.5, 0.85 - 0.05 * t - Math.sin(t * Math.PI) * 0.72, 1.4 + 1.1 * t]; limb(p, q, 0.028, 0.028, C.black, 6, false); p = q; }
    sign('evsign', 4.4, 1.9, 1.0, 0.7, 0.7, 1.2); limb([4.75, 0.1, 1.0], [4.75, 1.95, 1.0], 0.03, 0.03, C.steel, 6);
  });

  // ===== Street furniture
  for (const x of [-6.1, 5.75, -17.9]) { // sodium lamps
    limb([x, 0.1, 1.35], [x, 5.6, 1.35], 0.075, 0.05, C.dark, 10); limb([x, 5.6, 1.35], [x + 0.15, 5.95, 2.25], 0.04, 0.035, C.dark, 7); box(x, 5.9, 2.1, 0.32, 0.09, 0.6, C.dark);
    glow(6, () => quad([x + 0.03, 5.895, 2.15], [0.26, 0, 0], [0, 0, 0.5], 0xffb45a, 1)); for (const o of [0, 0.25]) light(x + 0.16, 5.75, 2.3 + o, 0.12, [8, 4.7, 1.75]);
  }
  // pole with the usual tangle
  limb([6.05, 0.1, 0.6], [6.05, 8.4, 0.6], 0.11, 0.08, C.concrete, 10); box(5.4, 7.7, 0.55, 1.3, 0.09, 0.09, C.dark); box(5.55, 7.1, 0.55, 1.0, 0.09, 0.09, C.dark); box(5.82, 4.6, 0.7, 0.46, 0.6, 0.24, C.steel);
  for (let k = 0; k < 11; k++) {
    const a: V3 = [5.45 + rnd() * 1.2, 7.2 + rnd() * 0.65, 0.6], b: V3 = [pick([8, 9.5, 11, 13, 16.6]), 5.9 + rnd() * 3.4, 0.1], sag = 0.3 + rnd() * 0.8;
    let p = a;
    for (let i = 1; i <= 18; i++) { const t = i / 18, q: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t + Math.sin(t * Math.PI) * 0.35]; limb(p, q, 0.012, 0.012, C.black, 4, false); p = q; }
  }
  const tree = (x: number, z: number, h: number, r: number, n: number) => {
    limb([x, 0, z], [x + 0.2, h * 0.55, z], 0.26, 0.17, C.woodDark, 12);
    for (let i = 0; i < 6; i++) { const a = i * 1.05; limb([x + 0.2, h * (0.45 + i * 0.02), z], [x + 0.2 + Math.cos(a) * r * 0.65, h * 0.8 + rnd() * 0.6, z + Math.sin(a) * r * 0.65], 0.1, 0.03, C.woodDark, 7); }
    sway = 0.5;
    for (let i = 0; i < n; i++) {
      const b = i % 9, a = b * 2.4, br = r * (b ? 0.55 : 0), u = rnd() * 2 - 1, t = rnd() * 6.283, s = Math.sqrt(1 - u * u), R = r * 0.6 * (0.72 + rnd() * 0.36), d: V3 = [s * Math.cos(t), u, s * Math.sin(t)];
      const p: V3 = [x + 0.2 + Math.cos(a) * br + d[0] * R, h * 0.86 + (b ? Math.sin(b * 2.3) * r * 0.2 : r * 0.42) + d[1] * R * 0.85, z + Math.sin(a) * br + d[2] * R];
      blade(p, [p[0] + d[0] * 0.18 + (rnd() - 0.5) * 0.25, p[1] + d[1] * 0.1 - 0.14, p[2] + d[2] * 0.18 + (rnd() - 0.5) * 0.25], 0.085, rnd() > 0.5 ? C.leaf : C.leafDark);
    }
    sway = 0; can(x, 0, z, 0.75, 0.32, C.brick, 20);
  };
  tree(-17.6, 3.4, 6.2, 2.0, 5200); tree(-6.2, -7.2, 13.5, 3.0, 4200); tree(12.6, -7.4, 13, 3.2, 4200);
  at(-9.2, 0, 2.5, () => { // scooter
    for (const a of [-0.6, 0.6]) at(a, 0.24, 0, () => { limb([0, 0, -0.05], [0, 0, 0.05], 0.24, 0.24, C.black, 16, false); at(0, 0, 0.055, () => { disc(0, 0, 0, 0.24, C.black, 16); disc(0, 0.005, 0, 0.12, C.steel, 12); }, 0, Math.PI / 2); });
    soft(-0.75, 0.3, -0.17, 0.8, 0.42, 0.34, C.teal, 0.12); soft(-0.65, 0.68, -0.14, 0.75, 0.12, 0.28, C.black, 0.05); box(-0.1, 0.24, -0.16, 0.5, 0.06, 0.32, C.teal); limb([0.6, 0.25, 0], [0.42, 1.02, 0], 0.04, 0.04, C.steel); soft(0.36, 0.35, -0.18, 0.14, 0.58, 0.36, C.teal, 0.06); limb([0.4, 1.0, -0.3], [0.4, 1.0, 0.3], 0.02, 0.02, C.black, 6); ball(0.5, 0.95, 0, 0.08, C.paper);
  }, 0.25);
  at(-2.9, 0.1, 1.2, () => { // street dog, asleep
    const d = 0xb98a56; limb([-0.2, 0.12, 0], [0.18, 0.13, 0.02], 0.12, 0.13, d, 12); ball(0.32, 0.12, 0.14, 0.085, d); limb([0.33, 0.1, 0.2], [0.33, 0.07, 0.3], 0.045, 0.03, d); limb([0.28, 0.17, 0.08], [0.24, 0.23, 0.08], 0.03, 0.01, C.woodDark, 5); limb([0.38, 0.17, 0.1], [0.42, 0.22, 0.1], 0.03, 0.01, C.woodDark, 5); limb([-0.26, 0.09, 0.05], [-0.1, 0.05, 0.24], 0.035, 0.015, d); limb([0.1, 0.06, 0.12], [0.28, 0.04, 0.24], 0.035, 0.03, d);
  });
  at(1.75, F * 4 + 0.75, -0.07, () => { // the cat, on the parapet
    const c = 0xd98236, w = 0xf0e6d6; ball(0, 0.13, 0, 0.11, c, 1.25, 12); ball(0, 0.12, 0.05, 0.075, w, 1.2, 10); ball(0, 0.32, 0.02, 0.078, c, 0.95, 12); ball(0, 0.295, 0.07, 0.035, w, 0.8, 8);
    for (const s of [-1, 1]) { limb([0.045 * s, 0.36, 0.02], [0.06 * s, 0.42, 0.02], 0.03, 0.004, c, 6); limb([0.05 * s, 0.12, 0.08], [0.05 * s, 0.02, 0.09], 0.03, 0.025, w, 6); ball(0.028 * s, 0.335, 0.088, 0.013, C.black, 1, 5); }
    limb([0.08, 0.05, 0], [0.2, -0.05, 0.1], 0.026, 0.022, c, 7); limb([0.2, -0.05, 0.1], [0.23, -0.35, 0.11], 0.022, 0.018, c, 7);
  });

  // ===== The city behind
  for (const [x, w, h, z, c] of [[-18.5, 4.6, 8, -9.5, 0x8a9a94], [-13.4, 4.2, 13.2, -11, 0x9b8672], [-8.6, 3.6, 11.5, -10.5, 0x7f8f98], [-4.6, 4.4, 14.4, -12, 0x8c8378], [0.2, 3.6, 12.6, -10.2, 0x9a7a66], [4.3, 3.4, 14.8, -12.4, 0x7d8d8a], [8.2, 4.2, 11, -10.6, 0x94897a], [12.9, 4.6, 13, -11.8, 0x80888c]]) {
    box(x, 0, z - 2.4, w, h, 2.4, c, 'bk', 0.45); box(x - 0.05, h, z - 2.45, w + 0.1, 0.35, 2.5, c, 'b', 0.6);
    for (let y = 1.0; y < h - 1.6; y += 2.5) for (let k = 0.45; k < w - 0.9; k += 1.25) { const lit = rnd() > 0.76 ? 0.7 + rnd() * 0.5 : 0, col = lit ? pick([0xffc877, 0xffb765, 0xd5e8dc]) : 0x1d2e38; glow(lit, () => box(x + k, y, z, 0.75, 1.05, 0.04, col, 'k', 0.6)); }
    tank(x + w * 0.3, h + 0.35, z - 1.2, 0.5, 1.0, 0x1b2226);
  }
  for (const [x, h] of [[19.4, 15.5], [21.6, 13.6]]) { // the coal plant on the horizon
    limb([x, -2, -15], [x, h, -15], 1.0, 0.6, 0xa9a49a, 18, false); for (const y of [h - 1.4, h - 4.2]) limb([x, y, -15], [x, y + 1.1, -15], 0.72, 0.68, C.red, 18, false); glow(6, () => ball(x, h + 0.2, -14.5, 0.13, 0xff3b28));
  }

  return { position: new Float32Array(P), normal: new Float32Array(N), albedo: new Uint8Array(A), meta: new Uint8Array(M), index: new Uint32Array(I), lights, decals };
}
