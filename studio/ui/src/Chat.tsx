import { useEffect, useRef, useState } from 'react';
import type { Entry } from './App';
import { Team, stepLabel } from './Team';

export const Chat = ({ chat, running, onSend, onStop }: { chat: Entry[]; running: boolean; onSend: (message: string) => void; onStop: () => void }) => {
  const [draft, setDraft] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [chat]); // braces: newer browsers return a promise, which React would call as cleanup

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
          const steps = m.steps?.filter((s) => !s.agentId) ?? []; // the director's own steps; subagent steps nest in <Team>
          return (
            <div key={i} className={`bubble ${m.role}`}>
              {steps.length > 0 && (
                <ol className="steps">
                  {steps.map((s, k) => <li key={k} className={live && k === steps.length - 1 ? 'current' : ''}>{stepLabel(s)}</li>)}
                </ol>
              )}
              {m.team && m.team.length > 0 && <Team team={m.team} steps={m.steps ?? []} />}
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
          placeholder={running ? 'El agente está trabajando…' : 'Ej.: hazlo más lento, cambia el gancho…'}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
        />
        {running ? <button type="button" className="danger" onClick={onStop}>Detener</button> : <button type="submit" disabled={!draft.trim()}>Enviar</button>}
      </form>
    </aside>
  );
};
