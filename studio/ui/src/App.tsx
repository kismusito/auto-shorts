import { useCallback, useEffect, useState } from 'react';
import type { Plan, Style } from '../../../src/Short';
import { Chat } from './Chat';
import { Stage } from './Stage';

export type Step = { name: string; summary: string; agentId?: string }; // agentId: the subagent that ran it
export type Member = { id: string; name: string; description: string; done?: boolean };
export type Entry = { role: 'user' | 'agent'; text: string; steps?: Step[]; team?: Member[]; error?: string; stopped?: boolean };
export type Metric = { id: number; name: string; value: string | number | null; unit?: string; status: 'good' | 'warn' | 'fail' | 'na'; fix?: string };
export type Retention = { score: number; sections: Record<string, number | null>; metrics: Metric[]; curve: { t: number; risk: number }[]; duration: number };
export type Project = { name: string; format: 'daily' | 'explainer'; episode: number };
export type Analysis = { clips: { id: string; source: string; file: string; duration: number }[] };
export type Scout = { id: string; what?: string; quality?: number; skip?: string | null }[];
export type ProjectInfo = { slug: string; title: string; clips: number; hasPlan: boolean; hasVideo: boolean };
export type Detail = {
  slug: string; project: Project | null; plan: Plan | null; analysis: Analysis | null; retention: Retention | null; scout: Scout | null;
  clips: string[]; hasVideo: boolean; chat: Entry[]; running: boolean;
};
export type RenderState = { line: string; done?: boolean; ok?: boolean } | null;

export const api = async (path: string, body?: unknown) => {
  const res = await fetch(`/api/${path}`, body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? res.statusText);
  return data;
};

const useHash = () => {
  const [hash, setHash] = useState(location.hash.slice(1));
  useEffect(() => {
    const onChange = () => setHash(location.hash.slice(1));
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);
  return hash;
};

export const App = () => {
  const slug = useHash();
  const [projects, setProjects] = useState<ProjectInfo[]>([]);
  const [styles, setStyles] = useState<Record<string, Style>>();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [rev, setRev] = useState(0); // bumps on every live plan update (drives the preview pulse)
  const [render, setRender] = useState<RenderState>(null);
  const [newName, setNewName] = useState('');
  const [format, setFormat] = useState('daily');
  const [error, setError] = useState('');

  const loadProjects = useCallback(() => api('projects').then(setProjects).catch((e) => setError(e.message)), []);
  const loadDetail = useCallback(() => {
    if (slug) api(`projects/${slug}`).then(setDetail).catch((e) => setError(e.message));
    loadProjects();
  }, [slug, loadProjects]);

  useEffect(() => {
    api('styles').then(setStyles).catch(() => {});
  }, []);

  useEffect(() => {
    setDetail(null);
    setRender(null);
    setError('');
    loadDetail();
    if (!slug) return;
    const es = new EventSource(`/api/projects/${slug}/events`);
    const on = (name: string, fn: (data: any) => void) => es.addEventListener(name, (e) => fn(JSON.parse((e as MessageEvent).data)));
    // Patch the agent bubble of the running turn (the last chat entry)
    const patchTurn = (fn: (turn: Entry) => Entry) =>
      setDetail((d) => (d && d.chat.at(-1)?.role === 'agent' ? { ...d, chat: [...d.chat.slice(0, -1), fn(d.chat.at(-1)!)] } : d));
    on('plan', (plan) => {
      setDetail((d) => d && { ...d, plan });
      setRev((r) => r + 1);
    });
    for (const key of ['retention', 'scout', 'analysis'] as const) on(key, (data) => setDetail((d) => d && { ...d, [key]: data }));
    on('styles', setStyles);
    on('render', (data) => {
      setRender((r) => ({ ...r, line: '', ...data }));
      if (data.done) loadDetail();
    });
    on('agent', (ev) => {
      if (ev.kind === 'status') setDetail((d) => d && { ...d, running: ev.running });
      if (ev.kind === 'text') patchTurn((t) => ({ ...t, text: ev.text }));
      if (ev.kind === 'tool') patchTurn((t) => ({ ...t, steps: [...(t.steps ?? []), { name: ev.name, summary: ev.summary, agentId: ev.agentId }] }));
      if (ev.kind === 'agent') patchTurn((t) => ({ ...t, team: [...(t.team ?? []), { id: ev.id, name: ev.name, description: ev.description }] }));
      if (ev.kind === 'agentDone') patchTurn((t) => ({ ...t, team: t.team?.map((m) => (m.id === ev.id ? { ...m, done: true } : m)) }));
      if (ev.kind === 'done' || ev.kind === 'error') loadDetail(); // the saved turn is the source of truth
    });
    return () => es.close();
  }, [slug, loadDetail]);

  const sendChat = async (message: string) => {
    setError('');
    setDetail((d) => d && { ...d, running: true, chat: [...d.chat, { role: 'user', text: message }, { role: 'agent', text: '', steps: [], team: [] }] });
    try {
      await api(`projects/${slug}/chat`, { message });
    } catch (e) {
      setError((e as Error).message);
      loadDetail();
    }
  };

  const createProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const created = await api('projects', { name: newName, format });
      setNewName('');
      location.hash = created.slug;
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="app">
      <nav className="sidebar" aria-label="Proyectos">
        <h1>Auto Shorts</h1>
        <ul>
          {projects.map((p) => (
            <li key={p.slug}>
              <a href={`#${p.slug}`} className={p.slug === slug ? 'active' : ''} aria-current={p.slug === slug ? 'page' : undefined}>
                <span className={`dot ${p.hasVideo ? 'exported' : p.hasPlan ? 'planned' : ''}`} title={p.hasVideo ? 'Exportado' : p.hasPlan ? 'Con plan' : 'Vacío'} />
                <span className="grow">
                  <strong>{p.title}</strong>
                  <small>{p.clips} {p.clips === 1 ? 'clip' : 'clips'} · {p.hasVideo ? 'exportado' : p.hasPlan ? 'en edición' : 'vacío'}</small>
                </span>
              </a>
            </li>
          ))}
        </ul>
        <form onSubmit={createProject} className="new-project">
          <label htmlFor="new-project">Nuevo proyecto</label>
          <select aria-label="Formato" value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="daily">Día a día</option>
            <option value="explainer">Yo hablando</option>
          </select>
          <div className="row">
            <input id="new-project" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nombre" />
            <button type="submit" disabled={!newName.trim()}>Crear</button>
          </div>
        </form>
      </nav>

      {detail && detail.slug === slug ? (
        <>
          <Stage detail={detail} styles={styles} rev={rev} render={render} onUploaded={loadDetail} onSend={sendChat}
            onExport={() => { setRender({ line: 'Iniciando…' }); api(`projects/${slug}/render`, {}).catch((e) => setRender({ line: e.message, done: true, ok: false })); }} />
          <Chat chat={detail.chat} running={detail.running} onSend={sendChat} onStop={() => api(`projects/${slug}/stop`, {})} />
        </>
      ) : (
        <main className="stage empty">{slug ? 'Cargando…' : 'Elige un proyecto o crea uno nuevo.'}</main>
      )}
      {error && <p className="toast" role="alert">{error}</p>}
    </div>
  );
};
