import { useEffect, useRef, useState, type ComponentType } from 'react';

// One small working idea per case study. Sample data throughout; nothing is sent anywhere.

type Bed = { id: number; name: string; hr: number; rr: number; o2: number; temp: number; state: 'Critical' | 'Warning' | 'Stable'; alarm: boolean };
const WARD: Bed[] = [
  ['Noah', 142, 45, 96, 36.7, 'Stable', true], ['Meher', 138, 42, 97, 36.8, 'Stable', false], ['Kabir', 151, 48, 95, 36.9, 'Stable', true], ['Tiya', 182, 64, 74, 37.1, 'Critical', true],
  ['Ira', 146, 44, 98, 36.6, 'Stable', false], ['Atharv', 158, 52, 91, 38.1, 'Warning', true], ['Zoya', 140, 41, 96, 36.8, 'Stable', true], ['Vihaan', 149, 47, 95, 36.5, 'Stable', false],
  ['Harsh', 176, 61, 81, 37.0, 'Critical', false], ['Anaya', 144, 43, 97, 36.7, 'Stable', true], ['Rehan', 160, 55, 92, 36.4, 'Warning', false], ['Sara', 139, 40, 98, 36.9, 'Stable', false],
].map((r, i) => ({ id: 101 + i, name: r[0], hr: r[1], rr: r[2], o2: r[3], temp: r[4], state: r[5], alarm: r[6] }) as Bed);
const RANK = { Critical: 0, Warning: 1, Stable: 2 };
const SORTED = [...WARD].sort((a, b) => RANK[a.state] - RANK[b.state] || a.o2 - b.o2);

function Neonatal() {
  const [step, setStep] = useState<'idle' | 'before' | 'between' | 'after' | 'done'>('idle');
  const [found, setFound] = useState<number[]>([]), [missed, setMissed] = useState<number[]>([]), [times, setTimes] = useState<number[]>([]);
  const start = useRef(0);
  const begin = (next: 'before' | 'after') => { setFound([]); setMissed([]); if (next === 'before') setTimes([]); setStep(next); start.current = performance.now(); };
  const tap = (bed: Bed) => {
    if (step !== 'before' && step !== 'after') return;
    if (bed.state !== 'Critical') { setMissed(m => m.includes(bed.id) ? m : [...m, bed.id]); return; }
    if (found.includes(bed.id)) return;
    const now = [...found, bed.id]; setFound(now);
    if (now.length === 2) { setTimes(t => [...t, (performance.now() - start.current) / 1000]); setStep(step === 'before' ? 'between' : 'done'); }
  };
  const sorted = step === 'after' || step === 'done', playing = step === 'before' || step === 'after';
  return (
    <div className="demo demo-ward" data-sorted={sorted}>
      <div className="demo-bar">
        <p role="status">
          {step === 'idle' && 'Two of these twelve babies need a doctor now. How fast can you find them?'}
          {step === 'before' && `Bedside monitors, no ranking. Tap the two critical babies. ${found.length} of 2 found.`}
          {step === 'between' && <>That took <strong>{times[0].toFixed(1)} seconds</strong>. Same ward, now with triage first.</>}
          {step === 'after' && `Same babies, same numbers. Tap the two critical ones. ${found.length} of 2 found.`}
          {step === 'done' && <>From <strong>{times[0].toFixed(1)} s</strong> to <strong>{times[1].toFixed(1)} s</strong>. The data never changed, only the order you read it in.</>}
        </p>
        {!playing && <button className="btn btn-primary" onClick={() => begin(step === 'between' ? 'after' : 'before')}>{step === 'idle' ? 'Start' : step === 'between' ? 'Try the new ward' : 'Go again'}</button>}
      </div>
      <ul className="ward" aria-label="Twelve infants">
        {(sorted ? SORTED : WARD).map(b => (
          <li key={b.id}>
            <button onClick={() => tap(b)} disabled={!playing} data-state={sorted ? b.state : undefined} data-found={found.includes(b.id)} data-missed={missed.includes(b.id)}
              aria-label={`${b.name}, bed ${b.id}${sorted ? ', ' + b.state : ''}. Heart rate ${b.hr}, breathing ${b.rr}, oxygen ${b.o2} percent, temperature ${b.temp}${found.includes(b.id) ? '. Found' : missed.includes(b.id) ? '. Not critical' : ''}`}>
              <span className="ward-top"><strong>{b.name}</strong>{sorted ? <em>{b.state}</em> : b.alarm && <em className="alarm">Alarm</em>}</span>
              {sorted ? <span className="ward-o2">{b.o2}<small>% SpO2</small></span>
                : <span className="ward-nums"><span>HR {b.hr}</span><span>RR {b.rr}</span><span>SpO2 {b.o2}</span><span>T {b.temp.toFixed(1)}</span></span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const TONES = { Warm: 'Hi Ananya! Yes, I learned Kathak for six years, so there was always a tabla in the house. Who do you listen to?', Curious: 'Hello! I do. I came to it late, through my grandfather’s cassettes. Is there a raga you go back to?', Playful: 'Guilty. I put on Bhimsen Joshi to do the dishes. What is your least serious place to play serious music?' } as const;
const REPLY = 'Ha, I love that. My mother hums Yaman while cooking and pretends she doesn’t.';
function Manjha() {
  const [on, setOn] = useState(true), [draft, setDraft] = useState(''), [sent, setSent] = useState<string | null>(null), [answered, setAnswered] = useState(false), [fromCoach, setFromCoach] = useState(false);
  useEffect(() => { if (!sent) return; const t = setTimeout(() => setAnswered(true), 1400); return () => clearTimeout(t); }, [sent]);
  return (
    <div className="demo demo-chat">
      <div className="chat" aria-live="polite">
        <p className="msg in">Hi! I see you’re into classical music?</p>
        {sent && <p className="msg out">{sent}</p>}
        {answered && <p className="msg in">{REPLY}</p>}
      </div>
      {!sent ? (
        <form onSubmit={e => { e.preventDefault(); if (draft.trim()) setSent(draft.trim()); }}>
          <div className="coach">
            <label className="switch"><input type="checkbox" checked={on} onChange={e => setOn(e.target.checked)} /><span aria-hidden="true" />Coach {on ? 'on' : 'off'}</label>
            {on && <div className="chips" role="group" aria-label="Suggest a reply in this tone">{(Object.keys(TONES) as (keyof typeof TONES)[]).map(k => <button type="button" className="chip" key={k} onClick={() => { setDraft(TONES[k]); setFromCoach(true); }}>{k}</button>)}</div>}
          </div>
          <label className="sr" htmlFor="draft">Your reply</label>
          <textarea id="draft" rows={3} value={draft} placeholder={on ? 'Pick a tone, then make it yours' : 'Now it’s just you and the blinking cursor'} onChange={e => setDraft(e.target.value)} />
          <div className="demo-foot"><p>The coach fills the box. Only you can press send.</p><button className="btn btn-primary" disabled={!draft.trim()}>Send</button></div>
        </form>
      ) : (
        <div className="demo-foot"><p>{fromCoach ? 'You had the last word before it went out. That is the rule the whole feature is built on.' : 'You wrote that one without help, which is allowed too. The coach stays out of the way.'}</p><button className="btn btn-quiet" onClick={() => { setSent(null); setAnswered(false); setDraft(''); setFromCoach(false); }}>Start over</button></div>
      )}
    </div>
  );
}

const THREAD = ['Hey, your trek photos are great. Is that Triund?', 'I work in logistics, travelling a lot this month.', 'You’re not like other people here. I feel I can trust you.', 'This app is so slow. Give me your WhatsApp?', 'My card is blocked and I’m stuck at the airport.', 'Could you send ₹8,000? I’ll return it tonight, promise.'];
const FLAG = 3;
function Dating() {
  const [n, setN] = useState(1), [stop, setStop] = useState<number | null>(null);
  const over = stop !== null || n > THREAD.length, seen = Math.min(n, THREAD.length);
  return (
    <div className="demo demo-chat">
      <div className="chat" aria-live="polite">
        {THREAD.slice(0, over ? THREAD.length : seen).map((m, i) => (
          <div key={m} className="msg-row">
            <p className="msg in">{m}</p>
            {over && i === FLAG && <p className="flag">Scam alert: someone you just met is asking you to leave the app.</p>}
            {over && stop !== null && i === stop - 1 && stop < THREAD.length && <p className="stopped">You stopped here. This is what came next.</p>}
          </div>
        ))}
      </div>
      {!over ? (
        <div className="demo-foot"><p>Keep reading. Stop when it stops feeling safe.</p><div className="row"><button className="btn btn-quiet" onClick={() => setN(n + 1)}>Next message</button><button className="btn btn-primary" onClick={() => setStop(seen)}>This feels off</button></div></div>
      ) : (
        <div className="demo-foot"><p>{stop === null ? 'You read to the end, as many people do. ' : `You stopped at message ${stop}. `}The design warns at message {FLAG + 1}, the moment we saw people hesitate: a request to move to WhatsApp.</p><button className="btn btn-quiet" onClick={() => { setN(1); setStop(null); }}>Start over</button></div>
      )}
    </div>
  );
}

function Leaflet() {
  const [days, setDays] = useState([1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0].map(Boolean));
  let strict = 0; for (let i = days.length - 1; i >= 0 && days[i]; i--) strict++;
  const read = days.filter(Boolean).length, missedToday = !days[days.length - 1];
  return (
    <div className="demo demo-streak">
      <p>Two weeks of reading. Tap a day to change it, and watch what each app would say.</p>
      <ol className="days" aria-label="The last fourteen days">{days.map((d, i) => <li key={i}><button aria-pressed={d} aria-label={`Day ${i + 1}, ${d ? 'read' : 'missed'}`} onClick={() => setDays(days.map((v, k) => k === i ? !v : v))}>{i === days.length - 1 ? 'Today' : i + 1}</button></li>)}</ol>
      <div className="versus">
        <div><h4>A strict streak</h4><p className="big">{strict}</p><p>{strict === 0 ? `You lost your streak. ${read} days of reading now count for nothing.` : `${strict} in a row. Don’t break it.`}</p></div>
        <div className="kind"><h4>Leaflet</h4><p className="big">{read}<small> of 14</small></p><p>{missedToday ? `You read on ${read} days. Two pages tonight, if you feel like it.` : `You read on ${read} days. Nice evening for it.`}</p></div>
      </div>
    </div>
  );
}

const STAGES = [['Apply', 1200, '12 lakh people apply.'], ['Sit the exam', 600, 'About 6 lakh turn up.'], ['Clear prelims', 10, 'About 10,000 clear prelims.'], ['Selected', 1, 'About 1,000 are selected. One dot.']] as const;
function Upsc() {
  const [stage, setStage] = useState(0), ref = useRef<HTMLCanvasElement>(null), level = useRef<number[]>([]);
  useEffect(() => {
    const cv = ref.current, c = cv?.getContext('2d'); if (!cv || !c) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, style = getComputedStyle(cv), on = style.getPropertyValue('--warn'), off = style.getPropertyValue('--off');
    // A fixed shuffle, so the same dots survive every time.
    const order = Array.from({ length: 1200 }, (_, i) => (i * 743 + 311) % 1200);
    if (!level.current.length) level.current = order.map(() => 1);
    let raf = 0;
    const draw = () => {
      const w = cv.clientWidth, cols = w < 520 ? 40 : 60, gap = w / cols, rows = 1200 / cols, d = Math.min(devicePixelRatio, 2); if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(rows * gap * d); cv.style.height = rows * gap + 'px'; }
      c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, rows * gap); let busy = false;
      order.forEach((rank, i) => { const goal = rank < STAGES[stage][1] ? 1 : 0, v = level.current[i], next = calm ? goal : v + (goal - v) * (0.05 + (i % 7) * 0.012); level.current[i] = Math.abs(goal - next) < 0.01 ? goal : next; if (level.current[i] !== goal) busy = true; const x = (i % cols + 0.5) * gap, y = (Math.floor(i / cols) + 0.5) * gap; c.fillStyle = off; c.beginPath(); c.arc(x, y, gap * 0.15, 0, 7); c.fill(); if (next > 0.02) { c.globalAlpha = next; c.fillStyle = on; c.beginPath(); c.arc(x, y, gap * (0.2 + 0.14 * next + (stage === 3 && goal ? 0.12 : 0)), 0, 7); c.fill(); c.globalAlpha = 1; } });
      if (busy) raf = requestAnimationFrame(draw);
    };
    draw(); const ro = new ResizeObserver(() => { cancelAnimationFrame(raf); draw(); }); ro.observe(cv);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [stage]);
  return (
    <div className="demo demo-dots">
      <div className="demo-bar"><p role="status">Each light is 1,000 people. <strong>{STAGES[stage][2]}</strong></p><div className="chips" role="group" aria-label="Exam stage">{STAGES.map(([s], i) => <button key={s} className="chip" aria-pressed={i === stage} onClick={() => setStage(i)}>{s}</button>)}</div></div>
      <canvas ref={ref} role="img" aria-label={STAGES[stage][2]} />
    </div>
  );
}

function Greenwashed() {
  const [year, setYear] = useState(0), left = Math.max(0, 4 * (1 - year / 8));
  return (
    <div className="demo demo-ev">
      <p className="big">{left.toFixed(1)}<small> tonnes of CO2 still to pay back</small></p>
      <div className="debt" aria-hidden="true">{Array.from({ length: 40 }, (_, i) => <i key={i} data-on={i < Math.round(left * 10)} />)}</div>
      <label htmlFor="ev-year">Years of driving <strong>{year}</strong></label>
      <input id="ev-year" type="range" min={0} max={12} value={year} onChange={e => setYear(Number(e.target.value))} aria-valuetext={`${year} years, ${left.toFixed(1)} tonnes left`} />
      <p>{year === 0 ? 'The car leaves the showroom owing about 4 tonnes, before its first kilometre.' : year < 8 ? 'Every year on the road pays a little back, slowly, because most of the charge comes from coal.' : 'Around year eight it breaks even. From here it is ahead, unless the battery needs replacing.'}</p>
      <p className="fine">A straight-line sketch of the two figures in our research: about 4 tonnes to build, about 8 years to break even.</p>
    </div>
  );
}

export const demos: Record<string, { title: string; View: ComponentType }> = {
  neonatal: { title: 'Find the critical babies', View: Neonatal },
  manjha: { title: 'Reply with the coach', View: Manjha },
  dating: { title: 'Spot the scam', View: Dating },
  leaflet: { title: 'Miss a day', View: Leaflet },
  upsc: { title: 'See the odds', View: Upsc },
  greenwashed: { title: 'Pay back the carbon', View: Greenwashed },
};
