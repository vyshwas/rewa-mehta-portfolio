import { useEffect, useRef, useState, type RefObject } from 'react';
import type { StreetApi } from '../street/engine';
import { asset } from '../data';

/** Which stop of the walk the page is at. Holds while a section is pinned, travels between sections. */
function walkPosition(stops: HTMLElement[]) {
  const y = scrollY, vh = innerHeight;
  for (let i = 0; i < stops.length; i++) {
    const top = stops[i].getBoundingClientRect().top + y, end = Math.max(top, top + stops[i].offsetHeight - vh);
    if (y < top) {
      if (i === 0) return 0;
      const before = stops[i - 1], from = Math.max(before.getBoundingClientRect().top + y, before.getBoundingClientRect().bottom + y - vh);
      return i - 1 + (y - from) / Math.max(1, top - from);
    }
    if (y <= end) return i;
  }
  return stops.length - 1;
}

type Props = { api: RefObject<StreetApi | null>; reduced: boolean; paused: boolean; onFrame: (api: StreetApi, walk: number) => void };

export default function StreetStage({ api, reduced, paused, onFrame }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), frame = useRef(onFrame), calm = useRef(reduced);
  const [state, setState] = useState<'loading' | 'live' | 'still'>('loading');
  frame.current = onFrame; calm.current = reduced;

  useEffect(() => {
    let gone = false, walk = 0, off = () => {};
    const stops = [...document.querySelectorAll<HTMLElement>('[data-stop]')];
    import('../street/engine').then(({ startStreet }) => {
      if (gone || !canvas.current) return;
      try {
        const street = startStreet(canvas.current, { base: import.meta.env.BASE_URL, reduced: calm.current, onReady: () => setState('live'), onFrame: () => frame.current(street, walk) });
        api.current = street;
        // With reduced motion the camera cuts between rooms instead of flying.
        const sync = () => { walk = walkPosition(stops); street.walk(calm.current ? Math.round(walk) : walk); };
        sync(); addEventListener('scroll', sync, { passive: true }); addEventListener('resize', sync);
        off = () => { removeEventListener('scroll', sync); removeEventListener('resize', sync); street.dispose(); api.current = null; };
      } catch (error) { console.warn('No WebGL, showing a still picture instead.', error); setState('still'); }
    }).catch(error => { console.warn('The street could not load, showing a still picture instead.', error); setState('still'); });
    return () => { gone = true; off(); };
  }, [api]);

  useEffect(() => { api.current?.pause(paused); }, [api, paused, state]);
  useEffect(() => { api.current?.reduce(reduced); }, [api, reduced, state]);

  return (
    <div className="stage" data-state={state} aria-hidden="true">
      <img className="stage-still" src={asset('street/night.webp')} alt="" />
      <canvas ref={canvas} />
    </div>
  );
}
