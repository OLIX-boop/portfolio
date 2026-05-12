import type { PortfolioLink } from '../data/links';

interface Props {
  link: PortfolioLink | null;
  onClose: () => void;
}

// Scheda progetto a tutto schermo, visibile durante la modalità "warp".
// Quando `link` è null il componente è montato ma invisibile (per le
// transizioni CSS di fade-out al ritorno verso la home).
export default function WarpView({ link, onClose }: Props) {
  const open = link !== null;

  const handleOpen = () => {
    if (!link) return;
    window.open(link.url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className={`warp-view ${open ? 'open' : ''}`} aria-hidden={!open}>
      {link && (
        <article className="warp-card" key={link.id}>
          <span className="warp-eyebrow" style={{ color: link.color }}>
            ◇ PROJECT · {link.id.toUpperCase()}
          </span>
          <h2 className="warp-title">{link.label}</h2>
          <p className="warp-tagline">{link.description}</p>

          <p className="warp-description">{link.longDescription}</p>

          <div className="warp-tags">
            {link.tech.map((t) => (
              <span
                key={t}
                className="warp-tag"
                style={{ borderColor: link.color, color: link.color }}
              >
                {t}
              </span>
            ))}
          </div>

          <div className="warp-actions">
            <button
              type="button"
              className="warp-back"
              onClick={onClose}
              aria-label="Torna alla home"
            >
              ← Indietro
            </button>
            <button
              type="button"
              className="warp-open"
              onClick={handleOpen}
              style={{ background: link.color, borderColor: link.color }}
            >
              Apri progetto →
            </button>
          </div>
        </article>
      )}
    </div>
  );
}
