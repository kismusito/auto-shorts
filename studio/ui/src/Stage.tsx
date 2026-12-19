import { Player, type PlayerRef } from '@remotion/player';
import { useMemo, useRef, useState } from 'react';
import { FPS, Short, planFrames, type Plan, type Style } from '../../../src/Short';
import type { Detail, RenderState } from './App';

type Props = {
  detail: Detail; styles?: Record<string, Style>; rev: number; render: RenderState;
  onUploaded: () => void; onCreate: (message: string) => void; onExport: () => void;
};

const uploadOne = (slug: string, file: File, onProgress: (fraction: number) => void) =>
  new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest(); // fetch has no upload progress
    xhr.open('POST', `/api/projects/${slug}/clips?name=${encodeURIComponent(file.name)}`);
    xhr.upload.onprogress = (e) => onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`${file.name}: ${JSON.parse(xhr.responseText).error ?? xhr.status}`)));
    xhr.onerror = () => reject(new Error(`${file.name}: error de red`));
    xhr.send(file);
  });

const Upload = ({ detail, onUploaded, onCreate }: Pick<Props, 'detail' | 'onUploaded' | 'onCreate'>) => {
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const [note, setNote] = useState('');
  const picker = useRef<HTMLInputElement>(null);

  const upload = async (files: File[]) => {
    setError('');
    try {
      for (const [i, file] of files.entries()) {
        await uploadOne(detail.slug, file, (f) => setProgress(`Subiendo ${i + 1}/${files.length} — ${Math.round(f * 100)}%`));
        onUploaded();
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setProgress('');
  };

  return (
    <main className="stage">
      <div
        className={`dropzone ${over ? 'over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); upload([...e.dataTransfer.files]); }}
      >
        <p>Arrastra aquí los clips del día, en orden</p>
        <button type="button" onClick={() => picker.current?.click()} disabled={!!progress}>Elegir archivos</button>
        <input ref={picker} type="file" accept=".mp4,.mov,.m4v,.webm" multiple hidden aria-label="Elegir clips"
          onChange={(e) => { upload([...(e.target.files ?? [])]); e.target.value = ''; }} />
        <small>mp4, mov, m4v o webm · se ordenan por nombre</small>
        {progress && <p role="status">{progress}</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
      {detail.clips.length > 0 && (
        <>
          <ol className="clips">{detail.clips.map((c) => <li key={c}>{c}</li>)}</ol>
          <label htmlFor="style-note">Estilo / enfoque (opcional)</label>
          <input id="style-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej.: motivacional, rápido, sobre mi rutina de gym" disabled={detail.running} />
          <button type="button" className="primary" disabled={detail.running || !!progress}
            onClick={() => onCreate(`Crea la primera versión del short con los clips del inbox.${note.trim() ? ` Estilo / enfoque: ${note.trim()}` : ''}`)}>
            {detail.running ? 'El agente está creando el video…' : 'Crear video'}
          </button>
        </>
      )}
    </main>
  );
};

export const Stage = ({ detail, styles, rev, render, onUploaded, onCreate, onExport }: Props) => {
  const player = useRef<PlayerRef>(null);
  const { plan, slug } = detail;
  const props = useMemo<Plan | null>(
    () => plan && {
      ...plan,
      assetBase: `/media/${slug}/`,
      styles,
      // new voice take -> new URL, so the browser reloads the audio
      voice: plan.voice && { ...plan.voice, file: `${plan.voice.file}?v=${plan.voice.duration}-${plan.voice.words.length}` },
    },
    [plan, slug, styles],
  );
  if (!plan || !props) return <Upload detail={detail} onUploaded={onUploaded} onCreate={onCreate} />;

  const total = plan.segments.reduce((sum, s) => sum + (s.to - s.from), 0);
  let cursor = 0;
  const rendering = render && !render.done;

  return (
    <main className="stage">
      <div className="player">
        <Player ref={player} component={Short} inputProps={props} durationInFrames={planFrames(plan)} fps={FPS}
          compositionWidth={1080} compositionHeight={1920} controls loop acknowledgeRemotionLicense style={{ width: '100%', height: '100%' }} />
        <div className="pulse" key={rev} />
      </div>

      <div className="timeline" role="group" aria-label="Segmentos">
        {plan.segments.map((seg, i) => {
          const start = cursor;
          const length = seg.to - seg.from;
          cursor += length;
          return (
            <button key={i} type="button" style={{ flexGrow: length }} title={`Ir al segundo ${start.toFixed(1)}`}
              onClick={() => player.current?.seekTo(Math.round(start * FPS))}>
              <strong>{seg.label ?? seg.clip.replace(/^clips\/|\.mp4$/g, '')}</strong>
              <small>{length.toFixed(1)} s</small>
            </button>
          );
        })}
      </div>

      <section className="meta">
        <p><span className="badge">{plan.style}</span> <strong>{plan.title}</strong> <small>{total.toFixed(1)} s · {plan.segments.length} cortes{plan.voice ? '' : ' · sin voz'}</small></p>
        {plan.narration && <p className="narration">{plan.narration}</p>}
        <div className="row">
          <button type="button" className="primary" onClick={onExport} disabled={!!rendering}>{rendering ? 'Exportando…' : 'Exportar MP4'}</button>
          {rendering && <small role="status">{render.line}</small>}
          {render?.done && !render.ok && <small className="error" role="alert">Falló la exportación. {render.line}</small>}
          {detail.hasVideo && !rendering && <a href={`/media/${slug}/out/short.mp4`} download={`${slug}.mp4`}>Descargar MP4</a>}
        </div>
      </section>
    </main>
  );
};
