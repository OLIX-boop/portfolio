import { categories, projects } from '../data/projects';

interface Props {
  open: boolean;
  activeId: string | null;
  onClose: () => void;
  onPick: (id: string) => void;
}

// Indice di tutti i progetti, raggruppati per area. È la scorciatoia per
// chi non ha tempo di esplorare: un click e l'astronauta ci salta da solo.
export default function ProjectIndex({ open, activeId, onClose, onPick }: Props) {
  return (
    <nav
      className={`project-index ${open ? 'open' : ''}`}
      aria-hidden={!open}
      aria-label="Project index"
    >
      <header>
        <span>Project map</span>
        <button type="button" onClick={onClose} aria-label="Close index" tabIndex={open ? 0 : -1}>
          ×
        </button>
      </header>
      {categories
        .filter((c) => c.id !== 'profile')
        .map((c) => (
          <section key={c.id}>
            <h3>{c.label}</h3>
            <p>{c.blurb}</p>
            <ul>
              {projects
                .filter((p) => p.category === c.id)
                .map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className={activeId === p.id ? 'active' : ''}
                      style={{ ['--c' as string]: p.color }}
                      onClick={() => onPick(p.id)}
                      tabIndex={open ? 0 : -1}
                    >
                      <span className="dot" />
                      <span className="text">
                        <strong>{p.label}</strong>
                        <em>{p.tagline}</em>
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
    </nav>
  );
}
