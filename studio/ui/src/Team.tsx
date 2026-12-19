import type { Member, Step } from './App';

const NAMES: Record<string, string> = { 'clip-scout': 'Explorador de clips', 'audio-analyst': 'Audio', copywriter: 'Textos', 'retention-critic': 'Crítico de retención' };

// Friendly label for a tool step; falls back to the raw summary.
export const stepLabel = ({ name, summary }: Step) => {
  const file = summary.split('/').pop();
  if (summary.includes('scripts/prepare.mjs')) return 'Preparando clips…';
  if (summary.includes('scripts/voice.mjs')) return 'Generando voz…';
  if (summary.includes('scripts/retention.mjs')) return 'Midiendo retención…';
  if (summary.includes('scripts/render.mjs')) return 'Exportando…';
  if (name === 'Bash' && /^ff(mpeg|probe)\b/.test(summary)) return 'Revisando el video…';
  if (name === 'Read') return `Leyendo ${summary.replace(/^projects\/[^/]+\//, '')}`;
  if (name === 'Edit' || name === 'Write') return `Editando ${file}`;
  if (name === 'Glob' || name === 'Grep') return `Buscando ${summary}`;
  if (name === 'Skill') return `Usando skill ${summary}`;
  return summary || name;
};

// One row per kind of subagent ("Explorador de clips ×3") with its state; its own steps stay collapsed.
export const Team = ({ team, steps }: { team: Member[]; steps: Step[] }) => {
  const names = [...new Set(team.map((m) => m.name))];
  return (
    <ul className="team" aria-label="Equipo">
      {names.map((name) => {
        const members = team.filter((m) => m.name === name);
        const ids = new Set(members.map((m) => m.id));
        const own = steps.filter((s) => s.agentId && ids.has(s.agentId));
        const done = members.every((m) => m.done);
        return (
          <li key={name}>
            <details>
              <summary>
                <span className={`state ${done ? 'done' : 'working'}`} aria-hidden="true" />
                {NAMES[name] ?? name}{members.length > 1 && ` ×${members.length}`}
                <small> {done ? 'listo' : 'trabajando…'}</small>
              </summary>
              <ol className="steps">{own.map((s, k) => <li key={k}>{stepLabel(s)}</li>)}</ol>
            </details>
          </li>
        );
      })}
    </ul>
  );
};
