// npm run bake [samples]
// A small path tracer. For every vertex of the street it works out how much light arrives from
// three sources, kept apart so the page can mix night into morning at runtime:
//   lamps (RGB, two bounces), open sky (one number), the low morning sun (one number, soft shadows).
// Output: public/street/light.bin (gzip). 5 bytes per vertex, stored one channel after another.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { gzipSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { buildStreet } from '../src/street/build.ts';

export const LAMP_MAX = 6, SKY_MAX = 1, SUN_MAX = 1.6;
const SUN = new THREE.Vector3(0.62, 0.42, 0.66).normalize();
const samples = Number(process.argv[2] || 64);

if (isMainThread) {
  const t0 = performance.now(), s = buildStreet(), n = s.position.length / 3;
  const threads = Math.max(1, availableParallelism() - 2), size = 2048;
  console.log(`${n} vertices, ${s.index.length / 3} triangles, ${s.lights.length} lamps, ${samples} samples, ${threads} threads`);
  const out = new Uint8Array(n * 5);
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: threads }, () => new Promise<void>((ok, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { samples } });
    const feed = () => { if (next >= n) { w.terminate(); ok(); return; } w.postMessage([next, Math.min(n, next + size)]); next += size; };
    w.on('message', (m: { a: number; b: number; d: Uint8Array } | 'ready') => {
      if (m !== 'ready') { for (let c = 0; c < 5; c++) out.set(m.d.subarray(c * (m.b - m.a), (c + 1) * (m.b - m.a)), c * n + m.a); done += m.b - m.a; if (done % (size * 24) < size) console.log(Math.round(done / n * 100) + '%'); }
      feed();
    });
    w.on('error', fail);
  })));
  const gz = gzipSync(out, { level: 9 });
  mkdirSync('public/street', { recursive: true });
  writeFileSync('public/street/light.bin', gz);
  writeFileSync('src/street/stats.json', JSON.stringify({ points: n, lamps: s.lights.length, seconds: Math.round((performance.now() - t0) / 1000) }) + '\n');
  console.log(`light.bin ${(gz.length / 1024).toFixed(0)} KB in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
} else {
  const s = buildStreet(), N = workerData.samples as number;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(s.position, 3));
  geo.setIndex(new THREE.BufferAttribute(s.index.slice(), 1));
  const bvh = new MeshBVH(geo), idx = geo.index!.array;
  const lin = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2));
  let seed = 1;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ray = new THREE.Ray();
  type P3 = [number, number, number];
  const hit = (p: P3, d: P3, far: number) => { ray.origin.set(...p); ray.direction.set(...d); return bvh.raycastFirst(ray, THREE.DoubleSide, 0.0005, far); };
  const blocked = (p: P3, d: P3, far: number) => hit(p, d, far) !== null;
  const hemi = (n: P3, u: number, v: number): P3 => { // cosine-weighted
    const a = u * 6.28318, z = 1 - 2 * v, r = Math.sqrt(Math.max(0, 1 - z * z));
    const x: P3 = [n[0] + r * Math.cos(a), n[1] + r * Math.sin(a), n[2] + z], l = Math.hypot(...x) || 1; return [x[0] / l, x[1] / l, x[2] / l];
  };
  const near = (p: P3) => { const o: { i: number; w: number }[] = []; let sum = 0; s.lights.forEach((l, i) => { const d2 = (l.p[0] - p[0]) ** 2 + (l.p[1] - p[1]) ** 2 + (l.p[2] - p[2]) ** 2; if (d2 > 260) return; const w = (l.c[0] + l.c[1] + l.c[2]) / (d2 + 0.15); if (w > 0.004) { o.push({ i, w }); sum += w; } }); return { o, sum }; };
  const lampAt = (p: P3, n: P3, i: number, out: P3, k: number) => {
    const l = s.lights[i]; const q: P3 = [l.p[0] + (rnd() - 0.5) * 2 * l.r, l.p[1] + (rnd() - 0.5) * 2 * l.r, l.p[2] + (rnd() - 0.5) * 2 * l.r];
    const d: P3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], r = Math.hypot(...d) || 1e-3; d[0] /= r; d[1] /= r; d[2] /= r;
    const c = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (c <= 0 || blocked(p, d, r - 0.02)) return;
    const w = k * c / (r * r + 0.06); out[0] += l.c[0] * w; out[1] += l.c[1] * w; out[2] += l.c[2] * w;
  };
  const oneLamp = (p: P3, n: P3, out: P3, k: number) => { const { o, sum } = near(p); if (!o.length) return; let r = rnd() * sum; for (const e of o) { r -= e.w; if (r <= 0) { lampAt(p, n, e.i, out, k * sum / e.w); return; } } };
  const sunAt = (p: P3, n: P3) => { const d: P3 = [SUN.x + (rnd() - 0.5) * 0.05, SUN.y + (rnd() - 0.5) * 0.05, SUN.z + (rnd() - 0.5) * 0.05], c = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; return c > 0 && !blocked(p, d, 200) ? c : 0; };
  const skyOf = (d: P3) => d[1] > 0 ? 0.55 + 0.45 * d[1] : 0.42;

  parentPort!.on('message', ([a, b]: [number, number]) => {
    const m = b - a, d = new Uint8Array(m * 5); seed = a * 7919 + 1;
    for (let v = a; v < b; v++) {
      const n: P3 = [s.normal[v * 3], s.normal[v * 3 + 1], s.normal[v * 3 + 2]];
      const e = 0.008, p: P3 = [s.position[v * 3] + n[0] * e, s.position[v * 3 + 1] + n[1] * e, s.position[v * 3 + 2] + n[2] * e];
      const lamp: P3 = [0, 0, 0]; let sky = 0, sun = 0;
      const { o } = near(p); const per = Math.max(2, Math.round(N / 8));
      for (const l of o) for (let i = 0; i < per; i++) lampAt(p, n, l.i, lamp, 1 / per);
      for (let i = 0; i < N / 4; i++) sun += sunAt(p, n) / (N / 4);
      const g = Math.ceil(Math.sqrt(N)), G = g * g; let inside = 0;
      for (let i = 0; i < G; i++) {
        let dir = hemi(n, ((i % g) + rnd()) / g, (Math.floor(i / g) + rnd()) / g), q = p, tr = 1, tg = 1, tb = 1;
        for (let bounce = 0; bounce < 3; bounce++) {
          const h = hit(q, dir, 200);
          if (!h) { sky += skyOf(dir) * (tr + tg + tb) / 3 / G; break; }
          if (bounce === 0 && h.distance < 0.012) { inside++; break; }
          const t = h.faceIndex! * 3, i0 = idx[t], k = i0 * 3, em = s.meta[k + 1] / 42.5;
          const cr = lin[s.albedo[k]], cg = lin[s.albedo[k + 1]], cb = lin[s.albedo[k + 2]];
          if (em > 0) { const c = Math.min(em, 1.6) * 0.8 / G; lamp[0] += cr * tr * c; lamp[1] += cg * tg * c; lamp[2] += cb * tb * c; break; }
          const w: P3 = [s.normal[k], s.normal[k + 1], s.normal[k + 2]]; if (w[0] * dir[0] + w[1] * dir[1] + w[2] * dir[2] > 0) { w[0] = -w[0]; w[1] = -w[1]; w[2] = -w[2]; }
          q = [q[0] + dir[0] * h.distance + w[0] * 0.004, q[1] + dir[1] * h.distance + w[1] * 0.004, q[2] + dir[2] * h.distance + w[2] * 0.004];
          tr *= cr; tg *= cg; tb *= cb; if (bounce === 2) break;
          const add: P3 = [0, 0, 0]; oneLamp(q, w, add, 1 / G); lamp[0] += add[0] * tr; lamp[1] += add[1] * tg; lamp[2] += add[2] * tb;
          sun += sunAt(q, w) * (tr + tg + tb) / 3 / G; dir = hemi(w, rnd(), rnd());
        }
      }
      const fix = 1 / Math.max(0.25, 1 - inside / G), enc = (x: number, max: number) => Math.round(255 * Math.pow(Math.min(1, x / max), 1 / 2.2)), i = v - a;
      d[i] = enc(lamp[0] * fix, LAMP_MAX); d[m + i] = enc(lamp[1] * fix, LAMP_MAX); d[2 * m + i] = enc(lamp[2] * fix, LAMP_MAX); d[3 * m + i] = enc(sky * fix, SKY_MAX); d[4 * m + i] = enc(sun, SUN_MAX);
    }
    parentPort!.postMessage({ a, b, d });
  });
  parentPort!.postMessage('ready');
}
