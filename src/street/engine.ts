import * as THREE from 'three';
import { shots } from './shots';
import { drawVitals, paint } from './decals';
import { BEAM_FRAG, DECAL_FRAG, DECAL_VERT, MOVE_FRAG, MOVE_VERT, PUFF_FRAG, PUFF_VERT, ROOMS, STATIC_FRAG, STATIC_VERT } from './shaders';
import type { Loaded } from './worker';

const lin = (hex: number) => new THREE.Color(hex); // three converts sRGB hex to linear
// Sky, night to morning. The same colour is handed to the page as --sky, so canvas and page never part.
const SKY: [number, THREE.Color][] = [[0, lin(0x0b2430)], [0.12, lin(0x0d2a38)], [0.34, lin(0x24505f)], [0.62, lin(0x7fa7ab)], [1, lin(0xbfd8d6)]];
const ramp = (r: [number, THREE.Color][], t: number, out: THREE.Color) => { let i = 0; while (i < r.length - 2 && t > r[i + 1][0]) i++; return out.copy(r[i][1]).lerp(r[i + 1][1], clamp((t - r[i][0]) / (r[i + 1][0] - r[i][0]))); };
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

export type StreetApi = {
  /** Position along the walk: 0 is the first shot, 1 the second. Fractions travel between them. */
  walk(p: number): void;
  /** Brighten one room, or none. */
  light(room: number | null): void;
  /** Show the baked light samples as points. */
  samples(on: boolean): void;
  pause(on: boolean): void;
  reduce(on: boolean): void;
  /** Where a point of the street is on screen, in CSS pixels. */
  locate(p: [number, number, number]): { x: number; y: number };
  dispose(): void;
};
type Opts = { base: string; reduced: boolean; onReady: () => void; onFrame: () => void };

export function startStreet(canvas: HTMLCanvasElement, { base, reduced, onReady, onFrame }: Opts): StreetApi {
  const phone = Math.min(innerWidth, innerHeight) < 600;
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio, phone ? 1.75 : 2);
  gl.setPixelRatio(dpr); gl.setClearColor(0, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 1, 260);
  const u = {
    uSky: { value: new THREE.Color() }, uAir: { value: new THREE.Color() }, uSun: { value: new THREE.Color() },
    uLevel: { value: new Array(ROOMS).fill(0) as number[] }, uGain: { value: 1 }, uTime: { value: 0 }, uPx: { value: 1.6 },
  };
  const live: { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; kind: number }[] = [], fans: THREE.Object3D[] = [];
  let ready = false, dead = false, paused = false, showSamples = false, goal = 0, pos = 0, hover: number | null = null;
  let hold = 0; // 1 keeps it night while the light samples are shown
  let W = 1, H = 1, born = 0, last = 0, slow = 0, lastVitals = 0, sent = '';
  let street: THREE.Mesh | null = null, points: THREE.Points | null = null, auto: THREE.Group | null = null, birds: THREE.InstancedMesh | null = null;
  const autoLamp = { value: new THREE.Color() }, pointer = { x: 0, y: 0, sx: 0, sy: 0 };

  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = async (e: MessageEvent<Loaded>) => {
    worker.terminate(); if (dead) return;
    const d = e.data;
    // Signs are painted once, so wait for their typefaces (but not forever).
    const fonts = Promise.all(['700 20px "Anek Latin Variable"', '800 20px "Anek Devanagari Variable"'].map(f => document.fonts.load(f, 'अA')));
    await Promise.race([fonts, new Promise(r => setTimeout(r, 2500))]).catch(() => undefined);
    if (dead) return;
    const g = new THREE.BufferGeometry(), bytes = (n: string, a: Uint8Array, k: number) => g.setAttribute(n, new THREE.BufferAttribute(a, k, true));
    g.setAttribute('position', new THREE.BufferAttribute(d.position, 3)); bytes('albedo', d.albedo, 3); bytes('meta', d.meta, 3); bytes('lamp', d.lamp, 3); bytes('air', d.air, 2);
    g.setIndex(new THREE.BufferAttribute(d.index, 1));
    const mat = (dim: number) => new THREE.ShaderMaterial({ uniforms: { ...u, uDim: { value: dim } }, vertexShader: STATIC_VERT, fragmentShader: STATIC_FRAG, side: THREE.DoubleSide });
    street = new THREE.Mesh(g, mat(1)); street.frustumCulled = false; scene.add(street);
    points = new THREE.Points(g, mat(1.5)); points.frustumCulled = false; points.visible = false; scene.add(points);
    d.decals.forEach((k, i) => {
      const l = d.decalLight.subarray(i * 5, i * 5 + 5);
      if (k.id === 'fan') { fans.push(makeFan(k.o, k.room)); return; }
      if (k.id === 'hood') { const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.4, 0.54), new THREE.MeshBasicMaterial({ color: 0xbfe0e6, transparent: true, opacity: 0.09, depthWrite: false })); m.position.set(...k.o); scene.add(m); return; }
      const cv = paint(k.id, Math.hypot(...k.u) / Math.hypot(...k.v), phone); if (!cv) return;
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const q = new THREE.BufferGeometry(), corner = (a: number, b: number) => k.o.map((v, j) => v + k.u[j] * a + k.v[j] * b);
      q.setAttribute('position', new THREE.Float32BufferAttribute([corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)].flat(), 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); q.setIndex([0, 1, 2, 0, 2, 3]);
      const c = (v: number, m: number) => Math.pow(v, 2.2) * m;
      scene.add(new THREE.Mesh(q, new THREE.ShaderMaterial({
        uniforms: { ...u, map: { value: tex }, lampL: { value: new THREE.Vector3(c(l[0], 6), c(l[1], 6), c(l[2], 6)) }, airL: { value: new THREE.Vector2(c(l[3], 1), c(l[4], 1.6)) }, glow: { value: k.glow * 0.55 }, room: { value: k.room } },
        vertexShader: DECAL_VERT, fragmentShader: DECAL_FRAG,
      })));
      if (k.id.startsWith('vitals')) live.push({ cv, tex, kind: Number(k.id.slice(6)) });
    });
    puff(-3.88, 1.3, -0.4, 0.5, 0.9, 0.5, 0xfff1dc, 3); puff(19.4, 15.5, -15, 7, 13, 0.4, 0x8ba0a4, 8); puff(21.6, 13.6, -15, 6, 11, 0.36, 0x8ba0a4, 21);
    auto = makeAuto(); scene.add(auto); birds = makeBirds(); scene.add(birds);
    resize(); gl.compile(scene, camera); ready = true; born = performance.now(); onReady();
  };
  worker.postMessage(new URL(base + 'street/light.bin', location.href).href);

  // --- things that move
  function puff(x: number, y: number, z: number, w: number, h: number, amt: number, tint: number, seed: number) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({ uniforms: { uTime: u.uTime, uSeed: { value: seed }, uAmt: { value: amt }, uTint: { value: new THREE.Color(tint) }, uSize: { value: new THREE.Vector2(w, h) } }, vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG, transparent: true, depthWrite: false }));
    o.position.set(x, y, z); o.frustumCulled = false; scene.add(o);
  }
  function moving(g: THREE.BufferGeometry, color: number, lamp: { value: THREE.Color }, glow = 0) {
    const n = g.attributes.position.count * 3, c = [color >> 16 & 255, color >> 8 & 255, color & 255];
    g.setAttribute('albedo', new THREE.BufferAttribute(Uint8Array.from({ length: n }, (_, i) => c[i % 3]), 3, true));
    g.setAttribute('meta', new THREE.BufferAttribute(Uint8Array.from({ length: n }, (_, i) => i % 3 === 1 ? glow : 0), 3, true));
    return new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...u, uLamp: lamp }, vertexShader: MOVE_VERT, fragmentShader: MOVE_FRAG, side: THREE.DoubleSide }));
  }
  function makeFan(o: [number, number, number], room: number) {
    const lamp = { value: new THREE.Color(0.3, 0.26, 0.2) }, f = new THREE.Group(); f.userData = { lamp, room };
    for (let i = 0; i < 3; i++) { const b = moving(new THREE.BoxGeometry(0.62, 0.012, 0.13).translate(0.4, 0, 0), 0xe3dfd2, lamp); b.rotation.y = i * 2.0944; f.add(b); }
    f.position.set(...o); scene.add(f); return f;
  }
  function makeAuto() {
    const g = new THREE.Group(), yellow = 0xf0b41c, green = 0x1f6b45, dark = 0x22282b;
    const add = (geo: THREE.BufferGeometry, c: number, x: number, y: number, z: number, glow = 0) => { const m = moving(geo, c, autoLamp, glow); m.position.set(x, y, z); g.add(m); return m; };
    const side = new THREE.Shape(); side.moveTo(-1.3, 0.32); side.lineTo(1.0, 0.32); side.quadraticCurveTo(1.3, 0.4, 1.22, 0.86); side.lineTo(-1.34, 0.92); side.closePath();
    add(new THREE.ExtrudeGeometry(side, { depth: 1.16, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }), green, 0, 0, -0.58);
    const top = new THREE.Shape(); top.moveTo(-1.36, 1.5); top.quadraticCurveTo(-1.34, 1.78, -1.0, 1.8); top.lineTo(0.62, 1.8); top.quadraticCurveTo(0.95, 1.76, 1.1, 1.42); top.lineTo(0.98, 1.42); top.quadraticCurveTo(0.8, 1.62, 0.6, 1.64); top.lineTo(-0.95, 1.64); top.lineTo(-1.2, 1.5); top.closePath();
    add(new THREE.ExtrudeGeometry(top, { depth: 1.2, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), yellow, 0, 0, -0.6);
    add(new THREE.BoxGeometry(0.08, 0.95, 1.14), yellow, -1.3, 1.25, 0);
    for (const z of [-0.56, 0.56]) { add(new THREE.CylinderGeometry(0.03, 0.03, 0.85), dark, 1.03, 1.16, z).rotation.z = 0.28; add(new THREE.CylinderGeometry(0.03, 0.03, 0.8), dark, -0.25, 1.24, z); }
    add(new THREE.BoxGeometry(0.5, 0.5, 1.0), 0x3a2b22, -0.85, 1.05, 0); add(new THREE.CapsuleGeometry(0.17, 0.35, 6, 12), 0xa98d62, 0.25, 1.05, 0); add(new THREE.SphereGeometry(0.13, 14, 10), 0x6d4630, 0.3, 1.5, 0); add(new THREE.SphereGeometry(0.14, 14, 10), 0x1c1614, 0.27, 1.54, 0);
    for (const [x, z] of [[-0.85, -0.55], [-0.85, 0.55], [0.95, 0]]) add(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 20), 0x15191b, x, 0.24, z).rotation.x = Math.PI / 2;
    add(new THREE.SphereGeometry(0.1, 12, 10), 0xfff0c4, 1.27, 0.72, 0, 230); for (const z of [-0.45, 0.45]) add(new THREE.BoxGeometry(0.04, 0.09, 0.14), 0xe0301f, -1.41, 0.7, z, 120);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.4).rotateX(-Math.PI / 2).translate(3.7, 0.03, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } }, vertexShader: DECAL_VERT, fragmentShader: BEAM_FRAG }));
    beam.name = 'beam'; g.add(beam); g.position.z = 5.6; return g;
  }
  function makeBirds() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, -0.42, 0.16, 0, 0, 0, -0.1, 0, 0, 0.12, 0, 0, -0.1, 0.42, 0.16, 0], 3));
    const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x1f333b, side: THREE.DoubleSide }), 14); m.frustumCulled = false; m.visible = false; return m;
  }

  // --- camera
  const frame = (i: number) => {
    const s = shots[i], small = W < 900, tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // fw, fh: share of the screen the subject may fill. ox, oy: how far its centre sits from the middle.
    let fw = 0.94, fh = s.id === 'contact' ? 0.54 : 0.62, ox = 0, oy = s.id === 'contact' ? 0.09 : 0.15;
    if (s.layout === 'side') { if (small) { fw = 0.88; fh = 0.4; oy = -0.2; } else { fw = 0.55; fh = 0.78; ox = 0.2; oy = 0.02; } }
    else if (small) { fw = 1.9; fh = 0.6; oy = s.id === 'contact' ? 0.06 : 0.02; }
    return { x: s.at[0], y: s.at[1], z: s.at[2], d: Math.max(s.w / (2 * tan * W / H * fw), s.h / (2 * tan * fh)), az: s.az, el: s.el, ox, oy, dawn: s.dawn };
  };
  const cur = { x: 0, y: 0, z: 0, d: 60, az: 0, el: 0, ox: 0, oy: 0, dawn: 0 };
  const place = () => {
    const i = Math.min(shots.length - 1, Math.floor(pos)), j = Math.min(shots.length - 1, i + 1), t = ease(clamp(pos - i)), a = frame(i), b = frame(j);
    for (const k of Object.keys(cur) as (keyof typeof cur)[]) cur[k] = k === 'd' ? Math.exp(mix(Math.log(a.d), Math.log(b.d), t)) : mix(a[k], b[k], t);
    if (i > 0 && j < shots.length - 1) cur.d *= 1 + Math.sin(t * Math.PI) * 0.35; // lift off a little between windows
    const wide = W >= 900 ? 1 : 0.4, az = cur.az + pointer.sx * 0.07 * wide, el = cur.el - pointer.sy * 0.035 * wide;
    camera.position.set(cur.x + Math.sin(az) * Math.cos(el) * cur.d, cur.y + Math.sin(el) * cur.d, cur.z + Math.cos(az) * Math.cos(el) * cur.d); camera.lookAt(cur.x, cur.y, cur.z);
    camera.near = Math.max(0.5, cur.d - 16); camera.far = cur.d + 60; camera.setViewOffset(W, H, -cur.ox * W, -cur.oy * H, W, H);
  };

  const WAKE = [0, 0.9, 1.5, 2.1, 1.2, 1.8, 0.5]; // seconds until each room's light comes on
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), v3 = new THREE.Vector3(), sc = new THREE.Vector3();
  const tick = (now: number) => {
    if (dead) return;
    raf = requestAnimationFrame(tick);
    if (!ready || paused || document.hidden) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!reduced) u.uTime.value += dt;
    const k = reduced ? 1 : 1 - Math.exp(-dt * 7), follow = reduced ? 0 : k * 0.5;
    pos += (goal - pos) * k; pointer.sx += (pointer.x - pointer.sx) * follow; pointer.sy += (pointer.y - pointer.sy) * follow;
    place();
    hold += ((showSamples ? 1 : 0) - hold) * (reduced ? 1 : 1 - Math.exp(-dt * 4));
    const D = cur.dawn * (1 - hold), near = shots[Math.round(pos)], T = u.uTime.value, age = (now - born) / 1000, lampDay = mix(1, 0.22, clamp((D - 0.45) / 0.5));
    ramp(SKY, D, u.uSky.value); u.uAir.value.copy(u.uSky.value).multiplyScalar(mix(4.2, 0.95, clamp(D * 1.6))); u.uSun.value.setRGB(1.5, 1.12, 0.78).multiplyScalar(Math.pow(clamp((D - 0.3) / 0.7), 1.3) * 1.25);
    for (let r = 0; r < ROOMS; r++) {
      const wake = reduced ? 1 : clamp((age - 0.25 - WAKE[r]) / 0.25), focus = near.room < 0 ? 1 : near.room === r ? 1.12 : r === 0 ? 0.5 : 0.3;
      const want = (hover === null ? focus : hover === r ? 1.45 : 0.32) * lampDay * wake;
      u.uLevel.value[r] += (want - u.uLevel.value[r]) * (reduced ? 1 : 1 - Math.exp(-dt * 5));
    }
    fans.forEach((f, i) => { if (!reduced) f.rotation.y = T * (5 + i % 3); (f.userData.lamp.value as THREE.Color).setRGB(0.42, 0.36, 0.28).multiplyScalar(u.uLevel.value[f.userData.room]); });
    if (live.length && !reduced && near.id === 'neonatal' && now - lastVitals > 70) { lastVitals = now; for (const v of live) { const c = v.cv.getContext('2d'); if (c) drawVitals(c, v.cv.width, v.cv.height, v.kind, T); v.tex.needsUpdate = true; } }
    if (auto) {
      const x = -34 + (T * 3.2 + 12) % 74; auto.visible = !reduced && x > -19 && x < 6; auto.position.x = x; auto.position.y = Math.abs(Math.sin(T * 9)) * 0.012;
      let l = 0; for (const p of [-17.8, -6, 5.9]) l += 20 / ((x - p) ** 2 + 30);
      autoLamp.value.setRGB(8, 4.7, 1.75).multiplyScalar(l * 0.34 * u.uLevel.value[0]); auto.scale.setScalar(Math.max(0.001, ease(clamp((x + 19) / 1.5) * clamp((6 - x) / 1.5))));
      const b = auto.getObjectByName('beam') as THREE.Mesh | undefined; if (b) (b.material as THREE.ShaderMaterial).uniforms.k.value = 1 - clamp(D * 1.4);
    }
    if (birds) {
      birds.visible = D > 0.5 && !reduced;
      if (birds.visible) { for (let i = 0; i < 14; i++) { const a = T * 0.16 + i * 0.09 + Math.sin(i * 7) * 0.08; m4.compose(v3.set(Math.cos(a) * (13 + i % 4), 18 + Math.sin(i * 3.1) * 1.4 + Math.sin(T + i) * 0.3, -9 + Math.sin(a) * 6), qt.setFromEuler(eu.set(0, -a, 0)), sc.set(1, Math.sin(T * 9 + i * 2) * 2.2, 1)); birds.setMatrixAt(i, m4); } birds.instanceMatrix.needsUpdate = true; }
    }
    if (street && points) { points.visible = hold > 0.02; (street.material as THREE.ShaderMaterial).uniforms.uDim.value = mix(1, 0.04, hold); u.uPx.value = Math.max(1, dpr * 62 / cur.d); }
    gl.render(scene, camera);
    const css = '#' + u.uSky.value.getHexString();
    if (css !== sent) { sent = css; const root = document.documentElement; root.style.setProperty('--sky', css); root.dataset.hour = D > 0.5 ? 'morning' : 'night'; }
    onFrame();
    // If the device can't keep up, trade sharpness for smoothness.
    if (age > 4) { slow = dt > 0.028 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 45 && dpr > 1) { dpr = Math.max(1, dpr - 0.35); gl.setPixelRatio(dpr); resize(); slow = 0; } }
  };
  const resize = () => { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; gl.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); };
  const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; } };
  addEventListener('resize', resize); addEventListener('pointermove', move, { passive: true }); resize();
  let raf = requestAnimationFrame(tick);
  const v = new THREE.Vector3();
  return {
    walk: p => { goal = clamp(p, 0, shots.length - 1); if (!ready) pos = goal; },
    light: r => { hover = r; }, samples: on => { showSamples = on; }, pause: on => { paused = on; }, reduce: on => { reduced = on; },
    locate: p => { v.set(...p).project(camera); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H }; },
    dispose: () => {
      dead = true; cancelAnimationFrame(raf); worker.terminate(); removeEventListener('resize', resize); removeEventListener('pointermove', move);
      scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); }); gl.dispose();
    },
  };
}
