import { useEffect, useRef, useState } from 'react';
import { ArrowDown } from '@phosphor-icons/react';
import { BeachScene, type Box } from './beach/scene';
import { FlatBeachScene } from './beach/flat';
import { email } from '../data';
import { useMotion } from '../motion';

const QUOTE = ['observe first,', 'then design'];
const STEP = 1 / 60;

/**
 * Which look the beach is drawn in. Change this one word to switch the live site:
 *   'flat' = layered flat shapes with fading colour
 *   'dots' = a field of tiny dots
 * To compare without editing, add ?look=dots or ?look=flat to the page address.
 */
const LOOK: 'flat' | 'dots' = 'flat';
function pickLook(): 'flat' | 'dots' {
  try { const q = new URLSearchParams(window.location.search).get('look'); if (q === 'flat' || q === 'dots') return q; } catch { /* no URL access */ }
  return LOOK;
}

// Types the quote once, then leaves a blinking cursor. Static under reduced motion.
function Quote() {
  const full = QUOTE.join('\n');
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(full.length); return; }
    let i = 0;
    const id = window.setInterval(() => { i += 1; setN(i); if (i >= full.length) window.clearInterval(id); }, 55);
    return () => window.clearInterval(id);
  }, [full]);
  const shown = full.slice(0, n).split('\n');
  return (
    <blockquote className="pond-quote mono" data-koi-avoid aria-label={QUOTE.join(' ')}>
      <span aria-hidden="true">
        {shown.map((line, i) => <span key={i}>{line}{i < shown.length - 1 && <br />}</span>)}
        <i className="pond-cursor" />
      </span>
    </blockquote>
  );
}

// A beach at sunset seen straight on (flat colour layers or tiny dots): the sea, the sun, crabs, sandpipers and gulls.
// The crabs run from the pointer. Pauses offscreen and stands still when Motion is off.
export default function BeachHero() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const { enabled: motionOn } = useMotion();

  useEffect(() => {
    const canvas = canvasRef.current, section = sectionRef.current;
    if (!canvas || !section) return;
    let scene: BeachScene;
    try { scene = pickLook() === 'flat' ? new FlatBeachScene(canvas) : new BeachScene(canvas); } catch { return; }
    let raf = 0, last = 0, acc = 0, frames = 0, visible = true, resizeTimer = 0, lastW = 0, lastH = 0;

    const measure = () => {
      const r = canvas.getBoundingClientRect();
      const boxes: Box[] = [];
      section.querySelectorAll<HTMLElement>('[data-koi-avoid]').forEach((el) => {
        const b = el.getBoundingClientRect();
        if (b.width > 0 && b.height > 0) boxes.push({ left: b.left - r.left, top: b.top - r.top, right: b.right - r.left, bottom: b.bottom - r.top });
      });
      scene.setAvoid(boxes);
    };
    const drawStill = () => {
      if (scene.time < 4) for (let i = 0; i < 240; i++) scene.step(STEP);
      measure(); scene.render(true);
    };
    const layout = () => {
      const r = canvas.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4e6 / (r.width * r.height))));
      scene.resize(r.width, r.height, dpr);
      lastW = r.width; lastH = r.height;
      measure();
      scene.render(true);
      if (!motionOn) drawStill();
    };
    const onResize = () => {
      const r = canvas.getBoundingClientRect();
      if (Math.abs(r.width - lastW) < 1 && Math.abs(r.height - lastH) < 1) return;
      window.clearTimeout(resizeTimer); resizeTimer = window.setTimeout(layout, 120);
    };
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now; acc += dt;
      let steps = 0;
      while (acc >= STEP && steps < 4) { scene.step(STEP); acc -= STEP; steps++; }
      if (steps === 4) acc = 0;
      if (++frames % 30 === 0) measure();
      scene.render();
      raf = requestAnimationFrame(frame);
    };
    const schedule = () => {
      cancelAnimationFrame(raf);
      if (!visible) return;
      if (!motionOn) { drawStill(); return; }
      last = performance.now(); raf = requestAnimationFrame(frame);
    };
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, p = scene.pointer;
      p.x = x; p.y = y; p.active = x >= 0 && y >= 0 && x <= r.width && y <= r.height && e.pointerType !== 'touch';
    };
    const onLeave = () => { scene.pointer.active = false; };

    const ro = new ResizeObserver(onResize); ro.observe(canvas);
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; schedule(); }); io.observe(canvas);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    document.fonts?.ready.then(() => { measure(); scene.render(true); }).catch(() => undefined);
    layout(); schedule();

    return () => {
      cancelAnimationFrame(raf); window.clearTimeout(resizeTimer); ro.disconnect(); io.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave); window.removeEventListener('blur', onLeave);
    };
  }, [motionOn]);

  return (
    <section ref={sectionRef} id="hero" className="pond-hero beach-hero" data-light="low" data-chapter="00" data-chapter-name="Intro" aria-labelledby="hero-title">
      <canvas ref={canvasRef} className="pond-canvas" role="img" aria-label="A beach at sunset: the sea, the sun, crabs, sandpipers and gulls" />

      <div className="pond-inner">
        <Quote />
        <div className="pond-copy mono" data-koi-avoid>
          <h1 id="hero-title">Hi, I&rsquo;m Rewa Mehta.</h1>
          <p>Research-led product designer for healthcare and AI-assisted products. I turn complex, high-stakes workflows into interfaces people trust.</p>
          <p>UI/UX design at <a href="#about">Akoode Technologies</a> (intern) and <a href="#about">Chitrankitt Ventures</a>. M.Des, UI/UX, <a href="#about">NIFT New Delhi</a>.</p>
          <p>Open to Q1/Q2 roles.</p>
          <p className="pond-links">
            <a href="#work">work <ArrowDown size={12} aria-hidden="true" /></a>
            <span aria-hidden="true"> / </span>
            <a href="#about">about</a>
            <span aria-hidden="true"> / </span>
            <a href={'mailto:' + email}>email</a>
          </p>
        </div>
      </div>
    </section>
  );
}
