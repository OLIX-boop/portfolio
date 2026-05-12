import { useEffect, useState } from 'react';
import Scene from './components/Scene';
import CustomCursor from './components/CustomCursor';
import AudioToggle from './components/AudioToggle';
import MiniPlanet from './components/MiniPlanet';
import WarpView from './components/WarpView';
import AboutPanel from './components/AboutPanel';
import { links } from './data/links';

const KONAMI = [
  'ArrowUp', 'ArrowUp',
  'ArrowDown', 'ArrowDown',
  'ArrowLeft', 'ArrowRight',
  'ArrowLeft', 'ArrowRight',
  'b', 'a',
];

export default function App() {
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [warpedIndex, setWarpedIndex] = useState<number | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [altScheme, setAltScheme] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const focused = links[focusedIndex] ?? links[0];
  const warpedLink = warpedIndex !== null ? links[warpedIndex] ?? null : null;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    let buffer: string[] = [];
    const onKey = (e: KeyboardEvent) => {
      // Escape: chiude warp / about
      if (e.key === 'Escape') {
        if (warpedIndex !== null) setWarpedIndex(null);
        else if (aboutOpen) setAboutOpen(false);
        return;
      }
      // Enter: in warp apre il link; altrimenti apre il focus corrente
      if (e.key === 'Enter') {
        if (warpedLink) {
          window.open(warpedLink.url, '_blank', 'noopener,noreferrer');
        } else if (!aboutOpen) {
          setWarpedIndex(focusedIndex);
        }
        return;
      }
      buffer.push(e.key);
      if (buffer.length > KONAMI.length) buffer.shift();
      if (
        buffer.length === KONAMI.length &&
        buffer.every((k, i) => k === KONAMI[i])
      ) {
        setAltScheme((s) => !s);
        buffer = [];
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focused, warpedLink, warpedIndex, aboutOpen, focusedIndex]);

  useEffect(() => {
    document.body.classList.toggle('scheme-alt', altScheme);
  }, [altScheme]);

  useEffect(() => {
    document.body.classList.toggle('warped', warpedIndex !== null);
  }, [warpedIndex]);

  useEffect(() => {
    document.body.classList.toggle('about-open', aboutOpen);
  }, [aboutOpen]);

  return (
    <div className="app">
      <CustomCursor />
      <Scene
        focusedIndex={focusedIndex}
        onFocusChange={setFocusedIndex}
        reducedMotion={reducedMotion}
        altScheme={altScheme}
        onWarpTo={setWarpedIndex}
        warpedIndex={warpedIndex}
      />

      <header className="header">
        <span className="brand">PORTFOLIO · 2026</span>
        <h1 className="name">OLIX-boop</h1>
        <span className="role">Full Stack Developer · Italia</span>
        <button
          type="button"
          className="about-trigger"
          onClick={() => setAboutOpen(true)}
        >
          Info · Contatti →
        </button>
      </header>

      <div className="ticker">
        <span className="label">FOCUS</span>
        <span className="current">{focused.label}</span>
        <span className="index">
          {String(focusedIndex + 1).padStart(2, '0')} / {String(links.length).padStart(2, '0')}
        </span>
      </div>

      <a
        href={focused.url}
        target="_blank"
        rel="noopener noreferrer"
        className="focus-card"
        key={focused.id}
        onClick={(e) => {
          // su click apre il warp invece del link diretto
          e.preventDefault();
          setWarpedIndex(focusedIndex);
        }}
      >
        {focused.description}
        <span className="arrow">→</span>
      </a>

      <div className="hint">
        <span className="icon" />
        <span>Scrolla · Trascina · 1-8 · Click · Enter</span>
      </div>

      <footer className="footer">
        <span className="location">
          <span className="dot" />
          AVAILABLE FOR WORK
        </span>
        <span>Lua · JS · React · Vue · PHP</span>
      </footer>

      <AudioToggle />
      <MiniPlanet reducedMotion={reducedMotion} />

      <WarpView link={warpedLink} onClose={() => setWarpedIndex(null)} />
      <AboutPanel open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}
