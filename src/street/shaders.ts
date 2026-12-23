export const ROOMS = 7;

const LIGHT = /* glsl */`
  uniform vec3 uSky, uAir, uSun; uniform float uLevel[${ROOMS}]; uniform float uGain;
  vec3 tone(vec3 x) { x *= 1.05; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
  vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
  float level(float r) { for (int i = 0; i < ${ROOMS}; i++) if (abs(float(i) - r) < 0.5) return uLevel[i]; return 1.0; }`;

// The street itself. All light was worked out ahead of time; here it is only mixed:
// lamps by room, sky and sun by the hour.
export const STATIC_VERT = /* glsl */`
  attribute vec3 albedo; attribute vec3 meta; attribute vec3 lamp; attribute vec2 air;
  uniform float uTime, uPx; varying vec3 vCol; varying float vFar;
  ${LIGHT}
  void main() {
    vec3 p = position; float s = meta.z;
    p.x += s * 0.05 * sin(uTime * 1.3 + p.x * 1.7 + p.y * 0.9); p.z += s * 0.07 * sin(uTime * 1.05 + p.x * 2.3 + p.y);
    vec3 a = pow(albedo, vec3(2.2)); float L = level(floor(meta.x * 255.0 + 0.5));
    vec3 l = pow(lamp, vec3(2.2)) * 6.0 * L; vec2 q = pow(air, vec2(2.2)) * vec2(1.0, 1.6);
    vCol = a * (l + q.x * uAir + q.y * uSun) + a * meta.y * 6.0 * mix(L, 1.0, 0.12);
    vFar = smoothstep(-5.5, -17.0, p.z) * 0.62;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); gl_PointSize = uPx;
  }`;
export const STATIC_FRAG = /* glsl */`
  varying vec3 vCol; varying float vFar; uniform float uDim; ${LIGHT}
  void main() { gl_FragColor = vec4(srgb(tone(mix(vCol * uGain, uSky * 0.95, vFar) * uDim)), 1.0); }`;

export const DECAL_VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export const DECAL_FRAG = /* glsl */`
  uniform sampler2D map; uniform vec3 lampL; uniform vec2 airL; uniform float glow, room; varying vec2 vUv; ${LIGHT}
  void main() {
    vec4 t = texture2D(map, vUv); if (t.a < 0.5) discard; float L = level(room);
    gl_FragColor = vec4(srgb(tone(t.rgb * (lampL * L * (glow > 0.0 ? 0.3 : 1.0) + airL.x * uAir + airL.y * uSun + glow * mix(L, 1.0, 0.15)) * uGain)), 1.0);
  }`;

export const MOVE_VERT = /* glsl */`
  attribute vec3 albedo; attribute vec3 meta; varying vec3 vCol; uniform vec3 uLamp; ${LIGHT}
  void main() {
    vec3 n = normalize(mat3(modelMatrix) * normal), a = pow(albedo, vec3(2.2)); float up = n.y * 0.5 + 0.5;
    vCol = a * (uLamp * (0.25 + up) + uAir * (0.35 + up * 0.6) + uSun * max(0.0, dot(n, vec3(0.62, 0.42, 0.66)))) + a * meta.y * 6.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
export const MOVE_FRAG = /* glsl */`varying vec3 vCol; ${LIGHT} void main() { gl_FragColor = vec4(srgb(tone(vCol * uGain)), 1.0); }`;

// Tea steam and chimney smoke: one upright card each.
export const PUFF_VERT = /* glsl */`varying vec2 vUv; uniform vec2 uSize; void main() { vUv = uv; vec4 v = modelViewMatrix * vec4(0.0, position.y * uSize.y, 0.0, 1.0); v.x += position.x * uSize.x; gl_Position = projectionMatrix * v; }`;
export const PUFF_FRAG = /* glsl */`
  varying vec2 vUv; uniform float uTime, uSeed, uAmt; uniform vec3 uTint;
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
  void main() {
    float y = vUv.y; vec2 p = vec2((vUv.x - 0.5) * 4.0, y * 5.0 - uTime * 0.5) + uSeed;
    float w = (n(p) - 0.5) * y * 0.55, d = abs(vUv.x - 0.5 + w), s = smoothstep(0.08 + y * 0.3, 0.0, d) * (0.35 + 0.65 * n(p * 1.7));
    gl_FragColor = vec4(uTint, s * smoothstep(1.0, 0.35, y) * smoothstep(0.0, 0.06, y) * uAmt);
  }`;
export const BEAM_FRAG = /* glsl */`
  varying vec2 vUv; uniform float k;
  void main() { float x = vUv.x, y = abs(vUv.y - 0.5) / (0.12 + x * 0.4); gl_FragColor = vec4(1.0, 0.82, 0.5, 1.0) * smoothstep(1.0, 0.0, y) * smoothstep(1.0, 0.1, x) * smoothstep(0.0, 0.1, x) * 0.42 * k; }`;
