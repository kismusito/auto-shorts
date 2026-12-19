import { useEffect, useRef, useState } from 'react';
import type { Entry, Step } from './App';

// Friendly label for a tool step; falls back to the raw summary.
const label = ({ name, summary }: Step) => {
  const file = summary.split('/').pop();
  if (summary.includes('scripts/prepare.mjs')) return 'Preparando clips…';
  if (summary.includes('scripts/voice.mjs')) return 'Generando voz…';
  if (summary.includes('scripts/render.mjs')) return 'Exportando video…';
  if (name === 'Bash' && /^ff(mpeg|probe)\b/.test(summary)) return 'Revisando el video…';
  if (name === 'Read') return `Leyendo ${summary.replace(/^projects\/[^/]+\//, '')}`;
  if (name === 'Edit' || name === 'Write') return `Editando ${file}`;
  if (name === 'Glob' || name === 'Grep') return `Buscando ${summary}`;
  if (name === 'Agent' || name === 'Task') return `Subagente: ${summary}`;
  if (name === 'Skill') return `Usando skill ${summary}`;
  return summary || name;
};

export const Chat = ({ chat, running, onSend, onStop }: { chat: Entry[]; running: boolean; onSend: (message: string) => void; onStop: () => void }) => {
  const [draft, setDraft] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ block: 'end' }), [chat]);

  const submit = () => {
    if (!draft.trim() || running) return;
    onSend(draft.trim());
    setDraft('');
  };

  return (
    <aside className="chat" aria-label="Chat con el agente">
      <div className="messages" aria-live="polite">
        {chat.length === 0 && <p className="hint">Aquí verás lo que hace el agente. Cuando haya un video, dile qué cambiar.</p>}
        {chat.map((m, i) => {
          const live = running && i === chat.length - 1;
          return (
            <div key={i} className={`bubble ${m.role}`}>
              {m.steps && m.steps.length > 0 && (
                <ol className="steps">
                  {m.steps.map((s, k) => <li key={k} className={live && k === m.steps!.length - 1 ? 'current' : ''}>{label(s)}</li>)}
                </ol>
              )}
              {m.text && <p>{m.text}</p>}
              {m.error && <p className="error">{m.error}</p>}
              {m.stopped && <p className="muted">Detenido.</p>}
              {live && <p className="working"><span /><span /><span /> Trabajando…</p>}
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <form className="composer" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <label htmlFor="chat-input" className="sr-only">Mensaje para el agente</label>
        <textarea
          id="chat-input" rows={3} value={draft} disabled={running}
          placeholder={running ? 'El agente está trabajando…' : 'Ej.: hazlo más energético, cambia el título…'}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
        />
        {running ? <button type="button" className="danger" onClick={onStop}>Detener</button> : <button type="submit" disabled={!draft.trim()}>Enviar</button>}
      </form>
    </aside>
  );
};
