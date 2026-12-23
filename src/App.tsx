import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, Check, Copy, DownloadSimple } from '@phosphor-icons/react';
import StreetStage from './components/StreetStage';
import CaseStudyBoundary from './components/CaseStudyBoundary';
import { asset, email, featuredProject, playgroundProjects, projects, type Project } from './data';
import { ROOM } from './street/build';
import type { StreetApi } from './street/engine';
import stats from './street/stats.json';

const Case = lazy(() => import('./components/Case'));
const all: Project[] = [featuredProject, ...projects, ...playgroundProjects];
const byId = (id: string) => all.find(p => p.id === id);

// The walk: who is awake behind each lit window, and when.
type Stop = { id: keyof typeof ROOM; time: string; who: string; tryIt: string; spot: [number, number, number] };
const walk: Stop[] = [
  { id: 'neonatal', time: '12:10 AM', who: 'A doctor on the night shift', tryIt: 'Find the critical babies', spot: [-11.8, 9.4, 0] },
  { id: 'manjha', time: '12:55 AM', who: 'Someone who has typed “hi” and stopped', tryIt: 'Reply with the coach', spot: [2.9, 6.2, 0] },
  { id: 'dating', time: '1:40 AM', who: 'Someone wondering if the match is real', tryIt: 'Spot the scam', spot: [2.9, 12.6, 0] },
  { id: 'leaflet', time: '2:30 AM', who: 'A reader who fell behind on her goal', tryIt: 'Miss a day', spot: [-2.9, 9.4, 0] },
  { id: 'upsc', time: '3:45 AM', who: 'Seven aspirants in a basement library', tryIt: 'See the odds', spot: [11.8, -0.25, 0] },
  { id: 'greenwashed', time: '5:05 AM', who: 'A car charging on coal', tryIt: 'Pay back the carbon', spot: [1.2, 1.75, 3.4] },
];

const path = [
  ['Akoode Technologies', 'UI/UX designer'],
  ['Chitrankitt Ventures', 'UI/UX design research intern'],
  ['NIFT New Delhi', 'M.Des, UI/UX'],
  ['IGU Rewari', 'B.Sc, Science'],
];

const readHash = () => { const m = /^#work\/([a-z]+)(\/read)?$/.exec(location.hash); return m && byId(m[1]) ? { id: m[1], read: Boolean(m[2]) } : null; };
const still = () => { try { return localStorage.getItem('motion') === 'off'; } catch { return false; } };

export default function App() {
  const api = useRef<StreetApi | null>(null), spots = useRef<(HTMLButtonElement | null)[]>([]), rail = useRef<HTMLElement>(null), spotList = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(readHash), [reduced, setReduced] = useState(() => still() || matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [points, setPoints] = useState(false), [copied, setCopied] = useState<'idle' | 'yes' | 'no'>('idle');
  const pushed = useRef(false);

  // Case studies have their own address, so one can be sent to someone. Back closes it.
  useEffect(() => { const sync = () => { setOpen(readHash()); if (!readHash()) pushed.current = false; }; addEventListener('popstate', sync); addEventListener('hashchange', sync); return () => { removeEventListener('popstate', sync); removeEventListener('hashchange', sync); }; }, []);
  const openCase = (id: string, read = false) => { const url = `#work/${id}${read ? '/read' : ''}`; if (open) history.replaceState(null, '', url); else { history.pushState(null, '', url); pushed.current = true; } setOpen({ id, read }); };
  const closeCase = () => { if (pushed.current) { pushed.current = false; history.back(); } else { history.replaceState(null, '', location.pathname + location.search); setOpen(null); } };

  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  const lit = useRef(-1);
  const onFrame = useCallback((street: StreetApi, at: number) => {
    const show = at < 0.35; if (spotList.current) spotList.current.dataset.show = String(show);
    if (show) walk.forEach((s, i) => { const el = spots.current[i]; if (!el) return; const p = street.locate(s.spot); el.style.setProperty('--x', p.x.toFixed(1) + 'px'); el.style.setProperty('--y', p.y.toFixed(1) + 'px'); const half = el.offsetWidth / 2; el.dataset.cut = String(p.x < half || p.x > innerWidth - half); });
    const now = Math.round(at); if (now !== lit.current && rail.current) { lit.current = now; rail.current.dataset.show = String(now >= 1 && now <= walk.length); [...rail.current.querySelectorAll('a')].forEach((a, i) => { if (i === now - 1) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); }
  }, []);

  useEffect(() => { api.current?.samples(points); }, [points]);
  // Leaving the section puts the walls back.
  const made = useRef<HTMLElement>(null);
  useEffect(() => { const el = made.current; if (!el || !points) return; const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) setPoints(false); }, { rootMargin: '-15% 0px' }); io.observe(el); return () => io.disconnect(); }, [points]);
  useEffect(() => { if (copied === 'idle') return; const t = setTimeout(() => setCopied('idle'), 4000); return () => clearTimeout(t); }, [copied]);
  const toggleMotion = () => { const next = !reduced; setReduced(next); try { localStorage.setItem('motion', next ? 'off' : 'on'); } catch { /* private window: the choice lasts for this visit */ } };

  const current = open && byId(open.id), index = current ? all.indexOf(current) : 0;
  return (
    <div className="site" data-still={reduced}>
      <a className="skip" href="#work">Skip to the work</a>
      <StreetStage api={api} reduced={reduced} paused={Boolean(open)} onFrame={onFrame} />

      <header className="nav">
        <a className="nav-name" href="#top">Rewa Mehta</a>
        <nav aria-label="Main">
          <a href="#work">Work</a><a href="#about">About</a><a href="#contact">Contact</a>
          <a className="nav-cv" href={asset('Rewa_Mehta_Resume.pdf')} download>Résumé</a>
        </nav>
      </header>

      <nav className="rail" aria-label="Lit windows" ref={rail} data-show="false">
        {walk.map(s => <a key={s.id} href={'#' + s.id}><span>{byId(s.id)?.title}</span></a>)}
      </nav>

      <main>
        <section className="hero" id="top" data-stop>
          <h1>Someone is still up.</h1>
          <ul className="spots" ref={spotList} data-show="true" aria-label="Projects on this street">
            {walk.map((s, i) => (
              <li key={s.id}>
                <button ref={el => { spots.current[i] = el; }} onClick={() => goTo(s.id)} onPointerEnter={e => { if (e.pointerType === 'mouse') api.current?.light(ROOM[s.id]); }} onPointerLeave={() => api.current?.light(null)} onFocus={() => api.current?.light(ROOM[s.id])} onBlur={() => api.current?.light(null)}>
                  {byId(s.id)?.title}
                </button>
              </li>
            ))}
          </ul>
          <div className="hero-foot">
            <p><strong>I’m Rewa Mehta, a research-led product designer for healthcare and AI products.</strong> Every lit window on this street is one of my projects, and the person it’s for.</p>
            <div className="row">
              <a className="btn btn-primary" href="#work">Walk the street <ArrowDown size={16} aria-hidden="true" /></a>
              <a className="btn btn-quiet" href={asset('Rewa_Mehta_Resume.pdf')} download>Résumé <DownloadSimple size={16} aria-hidden="true" /></a>
            </div>
          </div>
        </section>

        <div id="work">
          {walk.map(s => {
            const p = byId(s.id)!;
            return (
              <section className="window" id={s.id} key={s.id} data-stop aria-labelledby={s.id + '-title'}>
                <div className="window-pin">
                  <div className="window-text">
                    <p className="window-who"><time>{s.time}</time>{s.who}</p>
                    <h2 id={s.id + '-title'}>{p.title}</h2>
                    <p className="window-hook">{p.hook}</p>
                    <p className="window-meta">{p.category.split(' / ')[0]}. {p.team.startsWith('Team') ? p.team.split(' (')[0] : 'Solo project'}, {p.year}.</p>
                    <div className="row">
                      <button className="btn btn-primary" onClick={() => openCase(s.id)}>{s.tryIt}</button>
                      <button className="btn btn-quiet" onClick={() => openCase(s.id, true)} aria-label={`Read the ${p.title} case study`}>Read the case study</button>
                    </div>
                  </div>
                </div>
              </section>
            );
          })}
        </div>

        <section className="window about" id="about" data-stop aria-labelledby="about-title">
          <div className="window-pin">
            <div className="window-text">
              <p className="window-who"><time>5:50 AM</time>On the roof, with the cat</p>
              <h2 id="about-title">I was trained to look before I touch.</h2>
              <p className="window-hook">My first degree was in science: observe without assuming, test before believing. Now I point that at people, so complicated systems feel calm.</p>
              <p className="about-now">At Akoode I design a CRM for property dealers and an AI-guided app for postpartum pelvic floor rehab. Away from screens I illustrate, sketch and take photographs.</p>
              <dl className="path">{path.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
              <a className="btn btn-primary" href={asset('Rewa_Mehta_Resume.pdf')} download>Download résumé <DownloadSimple size={16} aria-hidden="true" /></a>
            </div>
          </div>
        </section>

        <section className="index" aria-labelledby="index-title">
          <div className="index-head"><h2 id="index-title">Everything, in daylight</h2><p>The six from the street and two pieces of visual work, if you’d rather have a list.</p></div>
          <ul>
            {all.map(p => (
              <li key={p.id}><button onClick={() => openCase(p.id, true)}>
                {p.image && <img src={p.image} alt="" loading="lazy" />}
                <span className="index-title">{p.title}</span><span className="index-hook">{p.hook}</span>
                <span className="index-meta">{p.discipline}<br />{p.team.startsWith('Team') ? p.team.split(' (')[0] : 'Solo'}</span>
              </button></li>
            ))}
          </ul>
        </section>

        <section className="window made" id="made" ref={made} data-stop aria-labelledby="made-title">
          <div className="window-pin">
            <div className="window-text">
              <h2 id="made-title">The street is made of code.</h2>
              <p className="window-hook">No 3D files, no photographs, no image generator. Every wall, book and tea glass is drawn by a program, built with Claude.</p>
              <ul className="made-list">
                <li><strong>{stats.points.toLocaleString('en-US')} points of light.</strong> A small path tracer, written for this site, worked out how lamps, sky and sunrise reach each one.</li>
                <li><strong>Three versions thrown away.</strong> A koi pond, a cat’s room and a beach all worked. None of them said anything about the work.</li>
                <li><strong>AI built the street, not the thinking.</strong> The research and design decisions in the projects came first, from me and my teams.</li>
              </ul>
              <button className="btn btn-primary" aria-pressed={points} onClick={() => setPoints(!points)}>{points ? 'Put the walls back' : 'Show the points of light'}</button>
            </div>
          </div>
        </section>

        <section className="hero contact" id="contact" data-stop aria-labelledby="contact-title">
          <h2 id="contact-title">Morning. Let’s talk.</h2>
          <div className="hero-foot">
            <p><strong>I’m open to product design roles.</strong> If your users are tired, worried or in a hurry, I’d like to hear about them.</p>
            <div className="contact-ways">
              <a className="contact-mail" href={'mailto:' + email}>{email}</a>
              <div className="row">
                <button className="btn btn-quiet" onClick={async () => { try { await navigator.clipboard.writeText(email); setCopied('yes'); } catch { setCopied('no'); } }}>{copied === 'yes' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}<span role="status">{copied === 'yes' ? 'Copied' : copied === 'no' ? 'Copy failed, select it instead' : 'Copy email'}</span></button>
                <a className="btn btn-quiet" href="https://www.linkedin.com/in/revamehta/" target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight size={16} aria-hidden="true" /></a>
                <a className="btn btn-quiet" href="https://www.behance.net/revamehta1" target="_blank" rel="noreferrer">Behance <ArrowUpRight size={16} aria-hidden="true" /></a>
              </div>
            </div>
          </div>
        </section>
      </main>
      <footer className="foot"><span>© {new Date().getFullYear()} Rewa Mehta, New Delhi</span><button onClick={toggleMotion} aria-pressed={!reduced}>Motion: {reduced ? 'off' : 'on'}</button><a href="#top">Back to midnight</a></footer>

      {current && open && (
        <CaseStudyBoundary close={closeCase}><Suspense fallback={null}>
          <Case project={current} read={open.read} previous={all[(index + all.length - 1) % all.length]} next={all[(index + 1) % all.length]} go={id => openCase(id)} close={closeCase} />
        </Suspense></CaseStudyBoundary>
      )}
    </div>
  );
}
