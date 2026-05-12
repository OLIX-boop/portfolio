import { useState } from 'react';
import type { FormEvent } from 'react';
import { CONTACT_FORM_ENDPOINT } from '../config';

type Status = 'idle' | 'sending' | 'sent' | 'error';

const STACK = [
  'Lua', 'ox_lib', 'JavaScript', 'TypeScript',
  'React', 'Vue', 'PHP', 'MySQL / MariaDB',
  'Apache', 'Figma', 'Netlify', 'Three.js',
];

const ACHIEVEMENTS = [
  'YOLO',
  'Pull Shark',
  'Quickdraw',
  'GitHub Pro · Developer Program',
];

interface Props {
  open: boolean;
  onClose: () => void;
}

// Pannello laterale con bio, stack, achievements e form contatti.
// Il form invia in POST all'endpoint configurato in src/config.ts; senza
// configurazione il submit mostra un hint e non fa richiesta di rete.
export default function AboutPanel({ open, onClose }: Props) {
  const [status, setStatus] = useState<Status>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!CONTACT_FORM_ENDPOINT) {
      setStatus('error');
      setErrorMessage('Endpoint non configurato — vedi src/config.ts');
      return;
    }
    setStatus('sending');
    setErrorMessage('');
    try {
      const res = await fetch(CONTACT_FORM_ENDPOINT, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        setStatus('sent');
        form.reset();
        window.setTimeout(() => setStatus('idle'), 4500);
      } else {
        setStatus('error');
        setErrorMessage(`HTTP ${res.status}`);
      }
    } catch (err) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'Errore di rete');
    }
  };

  return (
    <>
      <div
        className={`about-backdrop ${open ? 'visible' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`about-panel ${open ? 'open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-hidden={!open}
        aria-label="About OLIX-boop"
      >
        <button
          type="button"
          className="about-close"
          onClick={onClose}
          aria-label="Chiudi"
        >
          ×
        </button>

        <header className="about-header">
          <span className="about-eyebrow">OLIX · BOOP · 2026</span>
          <h2>Full Stack Developer</h2>
          <p className="about-loc">Italia · disponibile per nuove sfide</p>
        </header>

        <section className="about-section">
          <h3>About</h3>
          <p>
            Sviluppo principalmente per <strong>FiveM</strong> con Lua e{' '}
            <strong>ox_lib</strong> — menu, GPS, ascensori, sistemi di
            gameplay. Sul versante web costruisco frontend in React/Vue e
            backend in PHP su MariaDB.
          </p>
          <p>
            Progetto più recente: <strong>OLIX REEF</strong>, e-commerce in
            produzione su <em>olixtests.online</em>.
          </p>
        </section>

        <section className="about-section">
          <h3>Stack</h3>
          <div className="about-tags">
            {STACK.map((t) => (
              <span key={t} className="about-tag">{t}</span>
            ))}
          </div>
        </section>

        <section className="about-section">
          <h3>Achievements</h3>
          <ul className="about-list">
            {ACHIEVEMENTS.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </section>

        <section className="about-section">
          <h3>Contattami</h3>
          <form className="contact-form" onSubmit={handleSubmit}>
            <label>
              <span>Email</span>
              <input
                type="email"
                name="email"
                required
                placeholder="tu@dominio.com"
                autoComplete="email"
              />
            </label>
            <label>
              <span>Messaggio</span>
              <textarea
                name="message"
                rows={4}
                required
                placeholder="Di che progetto vorresti parlare?"
              />
            </label>

            <button
              type="submit"
              className={`contact-submit status-${status}`}
              disabled={status === 'sending'}
            >
              {status === 'idle' && 'Invia messaggio →'}
              {status === 'sending' && 'Invio…'}
              {status === 'sent' && '✓ Inviato — ti rispondo presto'}
              {status === 'error' && '✗ Errore'}
            </button>

            {status === 'error' && errorMessage && (
              <span className="contact-error">{errorMessage}</span>
            )}
            {!CONTACT_FORM_ENDPOINT && (
              <span className="contact-hint">
                ⓘ Form in demo mode — configura{' '}
                <code>CONTACT_FORM_ENDPOINT</code> in{' '}
                <code>src/config.ts</code> per attivarlo.
              </span>
            )}
          </form>
        </section>
      </aside>
    </>
  );
}
