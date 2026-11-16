import { useCallback, useEffect, useState } from 'react';
import Scene from './components/Scene';
import CustomCursor from './components/CustomCursor';
import AudioToggle from './components/AudioToggle';
import ProjectCard from './components/ProjectCard';
import ProjectIndex from './components/ProjectIndex';
import AboutPanel from './components/AboutPanel';
import { projectById, projects } from './data/projects';
import type { MoonStatus } from './moon/MoonScene';

const KONAMI = [
  'ArrowUp', 'ArrowUp',
  'ArrowDown', 'ArrowDown',
  'ArrowLeft', 'ArrowRight',
  'ArrowLeft', 'ArrowRight',
  'b', 'a',
];

const hashProject = () => projectById(window.location.hash.slice(1))?.id ?? null;

export default function App() {
  // progetto la cui scheda è aperta (l'astronauta è sulla sua piazzola)
  const [activeId, setActiveId] = useState<string | null>(null);
  // richiesta di viaggio: `n` cambia a ogni click, anche sullo stesso progetto
  const [travel, setTravel] = useState<{ id: string; n: number } | null>(() => {
    const id = hashProject();
    return id ? { id, n: 0 } : null;
  });
  const [status, setStatus] = useState<MoonStatus>({ nearest: null, hops: 0 });
  // la scena segnala il primo stato appena modello e luna sono pronti
  const [ready, setReady] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [indexOpen, setIndexOpen] = useState(false);
  const [altScheme, setAltScheme] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const active = projectById(activeId);
  const nearest = projectById(status.nearest);

  const travelTo = useCallback((id: string) => {
    setTravel((t) => ({ id, n: (t?.n ?? 0) + 1 }));
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // se qualcuno cambia l'hash a mano (o usa un link interno) si viaggia lì
  useEffect(() => {
    const onHash = () => {
      const id = hashProject();
      if (id) travelTo(id);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [travelTo]);

  // link condivisibile: l'hash dell'URL segue il progetto aperto
  useEffect(() => {
    if (!activeId && !window.location.hash) return;
    const url = activeId
      ? `#${activeId}`
      : window.location.pathname + window.location.search;
    window.history.replaceState(null, '', url);
  }, [activeId]);

  useEffect(() => {
    let buffer: string[] = [];
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (aboutOpen) setAboutOpen(false);
        else if (indexOpen) setIndexOpen(false);
        else if (activeId) setActiveId(null);
        return;
      }
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (e.key === 'Enter' && active && el?.tagName !== 'BUTTON' && el?.tagName !== 'A') {
        window.open(active.links[0].url, '_blank', 'noopener,noreferrer');
        return;
      }
      if (e.key.toLowerCase() === 'm' && !aboutOpen) {
        setIndexOpen((o) => !o);
        return;
      }
      buffer.push(e.key);
      if (buffer.length > KONAMI.length) buffer.shift();
      if (buffer.length === KONAMI.length && buffer.every((k, i) => k === KONAMI[i])) {
        setAltScheme((s) => !s);
        buffer = [];
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, activeId, aboutOpen, indexOpen]);

  useEffect(() => {
    document.body.classList.toggle('scheme-alt', altScheme);
  }, [altScheme]);

  useEffect(() => {
    document.body.classList.toggle('card-open', activeId !== null);
  }, [activeId]);

  useEffect(() => {
    document.body.classList.toggle('about-open', aboutOpen);
  }, [aboutOpen]);

  return (
    <div className="app">
      <CustomCursor />
      <Scene
        travel={travel}
        activeId={activeId}
        locked={aboutOpen}
        reducedMotion={reducedMotion}
        altScheme={altScheme}
        onArrive={setActiveId}
        onStatus={(s) => {
          setStatus(s);
          setReady(true);
        }}
      />

      <div className={`moon-loading ${ready ? 'done' : ''}`} aria-hidden={ready}>
        <span className="spinner" />
        Landing on the moon…
      </div>

      <header className="header">
        <span className="brand">PORTFOLIO · 2026</span>
        <h1 className="name">OLIX-boop</h1>
        <span className="role">Full Stack Developer · Computer Engineering @ PoliMi</span>
        <div className="header-actions">
          <button
            type="button"
            className="about-trigger"
            onClick={() => setIndexOpen((o) => !o)}
          >
            Projects · {String(projects.length - 1).padStart(2, '0')}
          </button>
          <button type="button" className="about-trigger" onClick={() => setAboutOpen(true)}>
            About · Contact →
          </button>
        </div>
      </header>

      {nearest && !active && (
        <button type="button" className="ticker" onClick={() => travelTo(nearest.id)}>
          <span className="label">NEAREST</span>
          <span className="current">{nearest.label}</span>
          <span className="index">
            {status.hops === 0
              ? 'you are here · open →'
              : `${status.hops} ${status.hops === 1 ? 'hop' : 'hops'} · go →`}
          </span>
        </button>
      )}

      <div className="hint">
        <span className="icon" />
        <span className="hint-desktop">
          WASD: hop · Click: go there · Drag: rotate · Wheel: zoom
        </span>
        <span className="hint-touch">Tap anywhere to hop there · Drag to rotate</span>
      </div>

      <footer className="footer">
        <span className="location">
          <span className="dot" />
          AVAILABLE FOR WORK
        </span>
        <span>TypeScript · Python · C++ · React</span>
      </footer>

      <AudioToggle />

      <ProjectIndex
        open={indexOpen}
        activeId={activeId}
        onClose={() => setIndexOpen(false)}
        onPick={(id) => {
          travelTo(id);
          setIndexOpen(false);
        }}
      />
      <ProjectCard project={active} onClose={() => setActiveId(null)} />
      <AboutPanel open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}
