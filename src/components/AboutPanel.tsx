import { useState } from 'react';
import type { FormEvent } from 'react';
import { CONTACT_FORM_ENDPOINT } from '../config';

type Status = 'idle' | 'sending' | 'sent' | 'error';

const STACK = [
  'TypeScript', 'Python', 'C++', 'React / React Native',
  'Next.js', 'Node.js', 'Cloudflare Workers', 'D1 / SQLite',
  'FastAPI', 'Three.js', 'ESP32 / Arduino', 'Docker',
  'Linux / Proxmox', 'Lua',
];

const AREAS = [
  'Production software for real businesses',
  'Developer tooling and LLM-powered automation',
  'Web, mobile apps and serverless backends',
  'Firmware, sensors and home automation',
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
      setErrorMessage('Endpoint not configured — see src/config.ts');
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
      setErrorMessage(err instanceof Error ? err.message : 'Network error');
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
          aria-label="Close"
        >
          ×
        </button>

        <header className="about-header">
          <span className="about-eyebrow">OLIX · BOOP · 2026</span>
          <h2>Full Stack Developer</h2>
          <p className="about-loc">Italy · open to new challenges</p>
          <a
            className="about-github"
            href="https://github.com/OLIX-boop"
            target="_blank"
            rel="noopener noreferrer"
          >
            github.com/OLIX-boop →
          </a>
        </header>

        <section className="about-section">
          <h3>About</h3>
          <p>
            I study <strong>Computer Engineering</strong> at Politecnico di
            Milano and build software that actually gets used: a bakery's
            self-checkout and loyalty cards, a CLI published on npm, and
            LLM-powered automation running on my home server.
          </p>
          <p>
            I work across the whole stack: frontends in <strong>React</strong>{' '}
            and <strong>TypeScript</strong>, backends on Cloudflare Workers and
            Node, Python for automation, C++ on ESP32 and microcontrollers. I
            started out writing Lua scripts for FiveM.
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
          <h3>What I do</h3>
          <ul className="about-list">
            {AREAS.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </section>

        <section className="about-section">
          <h3>Get in touch</h3>
          <form className="contact-form" onSubmit={handleSubmit}>
            <label>
              <span>Email</span>
              <input
                type="email"
                name="email"
                required
                placeholder="you@domain.com"
                autoComplete="email"
              />
            </label>
            <label>
              <span>Message</span>
              <textarea
                name="message"
                rows={4}
                required
                placeholder="What project would you like to talk about?"
              />
            </label>

            <button
              type="submit"
              className={`contact-submit status-${status}`}
              disabled={status === 'sending'}
            >
              {status === 'idle' && 'Send message →'}
              {status === 'sending' && 'Sending…'}
              {status === 'sent' && '✓ Sent — I’ll get back to you soon'}
              {status === 'error' && '✗ Error'}
            </button>

            {status === 'error' && errorMessage && (
              <span className="contact-error">{errorMessage}</span>
            )}
            {!CONTACT_FORM_ENDPOINT && (
              <span className="contact-hint">
                ⓘ Form in demo mode — set{' '}
                <code>CONTACT_FORM_ENDPOINT</code> in{' '}
                <code>src/config.ts</code> to enable it.
              </span>
            )}
          </form>
        </section>
      </aside>
    </>
  );
}
