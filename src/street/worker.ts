// Builds the street and unpacks the baked light off the main thread.
import { buildStreet, type Street } from './build';
export type Loaded = Omit<Street, 'lights'> & { lamp: Uint8Array; air: Uint8Array; decalLight: Float32Array; baked: boolean };

self.onmessage = async (e: MessageEvent<string>) => {
  const s = buildStreet(), n = s.position.length / 3;
  const lamp = new Uint8Array(n * 3).fill(110), air = new Uint8Array(n * 2).fill(150);
  let baked = false;
  try {
    const res = await fetch(e.data);
    if (!res.ok) throw new Error(String(res.status));
    let raw = new Uint8Array(await res.arrayBuffer());
    // Some hosts already undo the gzip; only unpack when the magic bytes are there.
    if (raw[0] === 0x1f && raw[1] === 0x8b) raw = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    if (raw.length !== n * 5) throw new Error(`light.bin holds ${raw.length / 5} vertices, the street has ${n}. Run npm run bake.`);
    for (let i = 0; i < n; i++) { lamp[i * 3] = raw[i]; lamp[i * 3 + 1] = raw[n + i]; lamp[i * 3 + 2] = raw[2 * n + i]; air[i * 2] = raw[3 * n + i]; air[i * 2 + 1] = raw[4 * n + i]; }
    baked = true;
  } catch (error) { console.error('Street light not loaded, using flat light.', error); }

  // Signs and pictures take the average light of the wall right around them.
  const decalLight = new Float32Array(s.decals.length * 5);
  s.decals.forEach((d, k) => {
    const c = [0, 1, 2].map(i => d.o[i] + (d.u[i] + d.v[i]) / 2), r = Math.max(0.25, Math.hypot(...d.u, ...d.v) / 2), sum = [0, 0, 0, 0, 0];
    let m = 0;
    for (let i = 0; i < n; i++) {
      const x = s.position[i * 3] - c[0], y = s.position[i * 3 + 1] - c[1], z = s.position[i * 3 + 2] - c[2];
      if (x * x + y * y + z * z > r * r || s.normal[i * 3 + 2] < 0.7 || Math.abs(z) > 0.12) continue;
      for (let j = 0; j < 3; j++) sum[j] += lamp[i * 3 + j];
      sum[3] += air[i * 2]; sum[4] += air[i * 2 + 1]; m++;
    }
    for (let j = 0; j < 5; j++) decalLight[k * 5 + j] = m ? sum[j] / m / 255 : 0.45;
  });
  const out: Loaded = { position: s.position, normal: s.normal, albedo: s.albedo, meta: s.meta, index: s.index, decals: s.decals, lamp, air, decalLight, baked };
  (self as unknown as Worker).postMessage(out, [s.position.buffer, s.normal.buffer, s.albedo.buffer, s.meta.buffer, s.index.buffer, lamp.buffer, air.buffer]);
};
