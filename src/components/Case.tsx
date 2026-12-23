import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from '@phosphor-icons/react';
import { email, type Project } from '../data';
import { demos } from '../demos';

type Props = { project: Project; previous: Project; next: Project; read: boolean; go: (id: string) => void; close: () => void };

export default function Case({ project, previous, next, read, go, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null), story = useRef<HTMLDivElement>(null);
  const demo = demos[project.id], isTeam = project.team.toLowerCase().startsWith('team');

  useEffect(() => {
    const element = dialog.current!, back = document.activeElement as HTMLElement | null, overflow = document.documentElement.style.overflow;
    element.showModal(); document.documentElement.style.overflow = 'hidden';
    return () => { element.close(); document.documentElement.style.overflow = overflow; back?.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => { const element = dialog.current!; element.scrollTop = 0; if (read) story.current?.scrollIntoView({ block: 'start' }); }, [project.id, read]);

  return (
    <dialog className="case" ref={dialog} aria-labelledby="case-title" onCancel={event => { event.preventDefault(); close(); }}>
      <div className="case-bar">
        <span>{project.category.split(' / ')[0]}, {project.year}</span>
        <button className="btn btn-quiet" onClick={close} autoFocus>Back to the street <X size={16} aria-hidden="true" /></button>
      </div>
      <article className="case-body" key={project.id}>
        <header>
          <h2 id="case-title">{project.title}</h2>
          <p className="case-lead">{project.intro}</p>
        </header>

        {demo && (
          <section className="case-demo" aria-labelledby="demo-title">
            <div className="case-demo-head"><h3 id="demo-title">{demo.title}</h3><p>A small working version of the idea, built for this page with sample data.</p></div>
            <demo.View />
          </section>
        )}

        <div ref={story} className="case-story">
          <dl className="case-meta">
            <div><dt>My role</dt><dd>{project.role ?? 'Shared across the team. Ask me what I led.'}</dd></div>
            <div><dt>Team</dt><dd>{project.team}</dd></div>
            <div><dt>Tools</dt><dd>{project.tools.join(', ')}</dd></div>
            <div><dt>When</dt><dd>{project.duration ? project.duration + ', ' : ''}{project.year}</dd></div>
          </dl>
          <section className="case-row"><h3>The problem</h3><p>{project.challenge}</p></section>
          <section className="case-row"><h3>What {isTeam ? 'we' : 'I'} designed</h3><p>{project.response}</p></section>
          <section className="case-row"><h3>Why it matters</h3><p>{project.why}</p></section>
          {project.image && <img className="case-cover" src={project.image} alt={`${project.title}, project cover`} loading="lazy" />}
          <section className="case-row"><h3>Key decisions</h3>
            <ol className="case-decisions">{project.decisions.map(d => <li key={d.choice}><strong>{d.choice}</strong><p>{d.because}</p></li>)}</ol>
          </section>
          <section className="case-row"><h3>The evidence</h3><ul className="case-facts">{project.facts.map(f => <li key={f}>{f}</li>)}</ul></section>
        </div>

        {project.sections.map(s => (
          <section className="case-part" key={s.title}>
            <div className="case-row"><h3>{s.title}</h3><p>{s.text}</p></div>
            {s.images?.map(i => <figure key={i.src}><img src={i.src} alt={i.alt} loading="lazy" />{i.caption && <figcaption>{i.caption}</figcaption>}</figure>)}
          </section>
        ))}

        {project.next.length > 0 && <section className="case-row"><h3>What I’d test next</h3><ul className="case-facts">{project.next.map(n => <li key={n}>{n}</li>)}</ul></section>}

        <div className="case-links">
          {project.link && <a className="btn btn-primary" href={project.link} target="_blank" rel="noreferrer">Full project on Behance <ArrowUpRight size={16} aria-hidden="true" /></a>}
          <a className="btn btn-quiet" href={`mailto:${email}?subject=${encodeURIComponent('About ' + project.title)}`}>Ask me about this project</a>
        </div>
        <nav className="case-nav" aria-label="Other projects">
          <button onClick={() => go(previous.id)}><ArrowLeft size={20} aria-hidden="true" /><span><small>Previous</small>{previous.title}</span></button>
          <button onClick={() => go(next.id)}><span><small>Next</small>{next.title}</span><ArrowRight size={20} aria-hidden="true" /></button>
        </nav>
      </article>
    </dialog>
  );
}
