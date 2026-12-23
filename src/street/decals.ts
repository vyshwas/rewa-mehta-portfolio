// Everything on the street that carries drawing or lettering, painted on canvases.
type Ctx = CanvasRenderingContext2D;
type Draw = (c: Ctx, w: number, h: number) => void;
const LATIN = "'Anek Latin Variable', sans-serif", HINDI = "'Anek Devanagari Variable', 'Nirmala UI', sans-serif";
const fill = (c: Ctx, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(0, 0, w, h); };
const text = (c: Ctx, s: string, x: number, y: number, size: number, col: string, font = LATIN, weight = 700, align: CanvasTextAlign = 'left') => { c.font = `${weight} ${size}px ${font}`; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y); };
const card = (c: Ctx, x: number, y: number, w: number, h: number, r: number, col: string) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };

const board = (hi: string, en: string, bg: string, fg: string, ac: string): Draw => (c, w, h) => {
  fill(c, w, h, bg); c.strokeStyle = ac; c.lineWidth = h * 0.035; c.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h * 0.86);
  c.font = `800 ${h * 0.58}px ${HINDI}`; const a = c.measureText(hi).width;
  c.font = `800 ${h * 0.46}px ${LATIN}`; const b = c.measureText(en).width, gap = h * 0.38;
  const k = Math.min(1, (w - h * 0.6) / (a + b + gap)), x = (w - (a + b + gap) * k) / 2;
  text(c, hi, x, h * 0.54, h * 0.58 * k, fg, HINDI, 800); text(c, en, x + (a + gap) * k, h * 0.55, h * 0.46 * k, ac, LATIN, 800);
};
const poster = (bg: string, fg: string, l1: string, l2: string, l3: string): Draw => (c, w, h) => {
  fill(c, w, h, bg); text(c, l1, w * 0.08, h * 0.16, w * 0.19, fg, LATIN, 800); text(c, l2, w * 0.08, h * 0.34, w * 0.13, fg, HINDI, 600);
  c.fillStyle = fg; for (let i = 0; i < 6; i++) c.fillRect(w * 0.08, h * (0.5 + i * 0.055), w * (i % 3 === 2 ? 0.5 : 0.84), h * 0.018);
  text(c, l3, w * 0.08, h * 0.91, w * 0.11, fg, LATIN, 700);
};
const clock: Draw = (c, w) => {
  const r = w / 2; c.clearRect(0, 0, w, w); c.fillStyle = '#27323a'; c.beginPath(); c.arc(r, r, r, 0, 7); c.fill(); c.fillStyle = '#eef0ea'; c.beginPath(); c.arc(r, r, r * 0.88, 0, 7); c.fill();
  c.strokeStyle = '#27323a'; c.lineCap = 'round';
  const hand = (a: number, from: number, to: number, t: number) => { c.lineWidth = r * t; c.beginPath(); c.moveTo(r + Math.cos(a) * r * from, r + Math.sin(a) * r * from); c.lineTo(r + Math.cos(a) * r * to, r + Math.sin(a) * r * to); c.stroke(); };
  for (let i = 0; i < 12; i++) hand(i / 6 * Math.PI, 0.7, 0.78, 0.05);
  hand(-0.5, 0, 0.42, 0.09); hand(-0.9, 0, 0.62, 0.06);
};

// After Rewa's own neonatal dashboard: summary cards, infant cards, alerts grouped by type.
const ward: Draw = (c, w, h) => {
  const ink = '#2b2140', soft = '#5d5470';
  fill(c, w, h, '#f7f4fc'); card(c, 0, 0, w * 0.15, h, 0, '#efeaf7'); card(c, w * 0.012, h * 0.17, w * 0.126, h * 0.085, 14, '#9d78dd'); text(c, 'neonatalcare', w * 0.018, h * 0.08, h * 0.044, '#4b2f7d'); text(c, 'Dashboard', w * 0.03, h * 0.214, h * 0.04, '#fff', LATIN, 600);
  ['Infants', 'Alerts', 'Reports', 'Settings'].forEach((s, i) => text(c, s, w * 0.03, h * (0.33 + i * 0.1), h * 0.04, soft, LATIN, 500));
  text(c, 'Neonatal Dashboard', w * 0.175, h * 0.09, h * 0.07, ink);
  [['Infants', '12', '#ebe3fa'], ['Critical', '2', '#ffd9d3'], ['Stable', '8', '#d9edf8'], ['Alerts', '15', '#ffe9dc']].forEach(([a, b, k], i) => {
    const x = w * (0.175 + i * 0.205); card(c, x, h * 0.17, w * 0.19, h * 0.17, 16, k); text(c, a, x + w * 0.014, h * 0.215, h * 0.036, soft, LATIN, 500); text(c, b, x + w * 0.014, h * 0.285, h * 0.075, ink);
  });
  [['Tiya', 'Critical', '#e5483a', '74'], ['Harsh', 'Critical', '#e5483a', '81'], ['Atharv', 'Warning', '#e79a2f', '91'], ['Noah', 'Stable', '#3b8fd0', '96'], ['Meher', 'Stable', '#3b8fd0', '97'], ['Kabir', 'Stable', '#3b8fd0', '98']].forEach(([n, s, k, o], i) => {
    const x = w * (0.175 + (i % 3) * 0.195), y = h * (0.39 + Math.floor(i / 3) * 0.3);
    card(c, x, y, w * 0.183, h * 0.27, 16, '#fff'); card(c, x, y, w * 0.008, h * 0.27, 4, k); text(c, n, x + w * 0.02, y + h * 0.05, h * 0.045, ink);
    card(c, x + w * 0.105, y + h * 0.025, w * 0.068, h * 0.05, 20, k); text(c, s, x + w * 0.139, y + h * 0.053, h * 0.03, '#fff', LATIN, 600, 'center'); text(c, o + '%', x + w * 0.02, y + h * 0.14, h * 0.075, k);
    c.strokeStyle = k; c.lineWidth = 3; c.beginPath(); for (let j = 0; j <= 60; j++) { const q = (j / 15) % 1, v = q > 0.4 && q < 0.46 ? -1 : q >= 0.46 && q < 0.52 ? 0.5 : 0; c.lineTo(x + w * (0.02 + j / 60 * 0.145), y + h * (0.22 + v * 0.03)); } c.stroke();
  });
  card(c, w * 0.765, h * 0.39, w * 0.225, h * 0.57, 16, '#fff'); text(c, 'Alerts by type', w * 0.78, h * 0.44, h * 0.045, ink);
  [['Low SpO2', '6'], ['Apnea', '5'], ['Fever', '4']].forEach(([a, b], i) => { card(c, w * 0.778, h * (0.49 + i * 0.15), w * 0.2, h * 0.125, 12, '#fdf0ec'); text(c, a, w * 0.79, h * (0.553 + i * 0.15), h * 0.04, ink, LATIN, 600); text(c, b, w * 0.962, h * (0.553 + i * 0.15), h * 0.05, '#e5483a', LATIN, 700, 'right'); });
};

export const drawVitals = (c: Ctx, w: number, h: number, kind: number, t: number) => {
  const bad = kind === 1, col = bad ? '#ff5a45' : '#57e6b0', col2 = bad ? '#ffb38a' : '#62b8ff';
  fill(c, w, h, bad ? '#2a0b0a' : '#06151a');
  [[0.28, 1.6 + kind * 0.15], [0.68, 1.1]].forEach(([y, f], r) => {
    c.strokeStyle = r ? col2 : col; c.lineWidth = w / 80; c.beginPath();
    for (let i = 0; i <= 90; i++) { const q = ((i / 90) * 3 + t * f) % 1, v = r ? Math.sin(q * 6.283) * 0.55 : q > 0.42 && q < 0.47 ? -1.3 : q >= 0.47 && q < 0.52 ? 0.7 : Math.sin(q * 6.283) * 0.08; c.lineTo(w * (0.04 + i / 90 * 0.6), h * (y + v * 0.13)); }
    c.stroke();
  });
  text(c, bad ? '182' : String(138 + kind * 4), w * 0.7, h * 0.28, h * 0.27, col); text(c, bad ? '74' : String(96 + (kind % 3)), w * 0.7, h * 0.68, h * 0.27, col2);
};

const DRAW: Record<string, Draw> = {
  ward, clock,
  hospital: board('अस्पताल', 'HOSPITAL', '#e9f1ea', '#1d6a55', '#1d6a55'), chai: board('चाय', 'TEA & SNACKS', '#b9281e', '#fff3d6', '#ffd36a'),
  books: board('किताबें', 'BOOKS', '#1d4a66', '#f3e8cf', '#ffc24d'), tailor: board('दर्ज़ी', 'TAILOR', '#e0b23c', '#7a2219', '#22323a'),
  coaching: board('सफलता', 'IAS COACHING', '#f2d43d', '#b9281e', '#1b2c52'), library: board('24 घंटे', 'LIBRARY', '#f5f3ea', '#1b2c52', '#b9281e'), silence: board('शांत रहें', 'SILENCE', '#b9281e', '#fff', '#fff'),
  notice1: poster('#f2d43d', '#8f1d15', 'PRELIMS', 'नया बैच शुरू', 'JOIN NOW'), notice2: poster('#e9ece6', '#1b2c52', 'ROOM', 'किराये के लिए', 'NO BROKER'), poster1: poster('#e2673f', '#fdf0d8', 'LIVE', 'दिल्ली', 'SUNDAY 8PM'), poster2: poster('#1f5c56', '#f4d9a0', 'HILLS', 'पहाड़', 'SPITI'),
  timetable: (c, w, h) => { fill(c, w, h, '#f1eee2'); text(c, 'TIMETABLE', w * 0.05, h * 0.1, h * 0.11, '#1b2c52', LATIN, 800); for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) { c.fillStyle = ['#d8dfe2', '#f0cf7a', '#e7a593', '#b7cfb9'][(x * 3 + y * 5) % 4]; c.fillRect(w * (0.05 + x * 0.152), h * (0.2 + y * 0.155), w * 0.14, h * 0.135); } },
  portrait: (c, w, h) => { const oval = (x: number, y: number, a: number, b: number, k: string) => { c.fillStyle = k; c.beginPath(); c.ellipse(w * x, h * y, w * a, h * b, 0, 0, 7); c.fill(); }; fill(c, w, h, '#d9c8a4'); oval(0.5, 1.02, 0.36, 0.38, '#6a4a38'); oval(0.5, 0.43, 0.17, 0.19, '#b98662'); oval(0.5, 0.3, 0.19, 0.11, '#e9e4da'); },
  laptop: (c, w, h) => { fill(c, w, h, '#12232e'); c.fillStyle = '#2f5c74'; for (let i = 0; i < 7; i++) c.fillRect(w * 0.08, h * (0.14 + i * 0.11), w * (0.3 + (i * 37 % 50) / 100), h * 0.045); },
  charger: (c, w, h) => { fill(c, w, h, '#062418'); text(c, '62%', w / 2, h * 0.36, h * 0.38, '#7dffa6', LATIN, 700, 'center'); card(c, w * 0.12, h * 0.68, w * 0.76, h * 0.14, 10, '#17503a'); card(c, w * 0.12, h * 0.68, w * 0.47, h * 0.14, 10, '#4ce06a'); },
  evsign: (c, w, h) => { fill(c, w, h, '#1c7a45'); c.fillStyle = '#fff'; c.beginPath(); for (const [x, y] of [[0.56, 0.14], [0.28, 0.56], [0.47, 0.56], [0.42, 0.87], [0.73, 0.42], [0.53, 0.42]]) c.lineTo(w * x, h * y); c.fill(); },
};

export function paint(id: string, aspect: number, small: boolean): HTMLCanvasElement | null {
  const vitals = id.startsWith('vitals'), draw: Draw | undefined = vitals ? (c, w, h) => drawVitals(c, w, h, Number(id.slice(6)), 0) : DRAW[id];
  if (!draw) return null;
  const cv = document.createElement('canvas'), base = (id === 'ward' ? 1400 : vitals ? 320 : aspect > 3 ? 900 : 420) * (small ? 0.6 : 1);
  cv.width = Math.round(base); cv.height = Math.round(base / aspect);
  const c = cv.getContext('2d'); if (!c) return null;
  draw(c, cv.width, cv.height); return cv;
}
