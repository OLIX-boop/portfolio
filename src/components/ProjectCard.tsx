import { categories } from '../data/projects';
import type { Project } from '../data/projects';

interface Props {
  project: Project | null;
  onClose: () => void;
}

// Scheda del progetto: si apre quando l'astronauta atterra sulla piazzola
// davanti a una struttura. Resta di lato, così la luna continua a vedersi.
export default function ProjectCard({ project, onClose }: Props) {
  const open = project !== null;
  const category = project ? categories.find((c) => c.id === project.category) : null;

  return (
    <aside className={`project-card ${open ? 'open' : ''}`} aria-hidden={!open}>
      {project && (
        <article key={project.id} style={{ ['--c' as string]: project.color }}>
          <button type="button" className="card-close" onClick={onClose} aria-label="Close card">
            ×
          </button>
          <span className="card-eyebrow">
            {category?.label} · {project.status}
          </span>
          <h2 className="card-title">{project.label}</h2>
          <p className="card-tagline">{project.tagline}</p>
          <p className="card-description">{project.description}</p>

          {project.highlights.length > 0 && (
            <ul className="card-highlights">
              {project.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          )}

          <div className="card-tags">
            {project.tech.map((t) => (
              <span key={t} className="card-tag">
                {t}
              </span>
            ))}
          </div>

          <div className="card-actions">
            {project.links.map((l, i) => (
              <a
                key={l.url}
                className={i === 0 ? 'card-link primary' : 'card-link'}
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {l.label} →
              </a>
            ))}
          </div>
        </article>
      )}
    </aside>
  );
}
