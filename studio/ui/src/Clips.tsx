import { useRef, useState } from 'react';
import type { Detail } from './App';

const uploadOne = (slug: string, file: File, onProgress: (fraction: number) => void) =>
  new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest(); // fetch has no upload progress
    xhr.open('POST', `/api/projects/${slug}/clips?name=${encodeURIComponent(file.name)}`);
    xhr.upload.onprogress = (e) => onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`${file.name}: ${JSON.parse(xhr.responseText).error ?? xhr.status}`)));
    xhr.onerror = () => reject(new Error(`${file.name}: error de red`));
    xhr.send(file);
  });

// Drop zone + "Agregar clips" button; always available, also after a plan exists.
export const ClipDrop = ({ slug, compact, onUploaded }: { slug: string; compact: boolean; onUploaded: () => void }) => {
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const upload = async (files: File[]) => {
    setError('');
    try {
      for (const [i, file] of files.entries()) {
        await uploadOne(slug, file, (f) => setProgress(`Subiendo ${i + 1}/${files.length} — ${Math.round(f * 100)}%`));
        onUploaded();
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setProgress('');
  };

  return (
    <div className={`dropzone ${compact ? 'compact' : ''} ${over ? 'over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); upload([...e.dataTransfer.files]); }}>
      {!compact && <p>Arrastra aquí los clips del día, en orden</p>}
      <button type="button" onClick={() => picker.current?.click()} disabled={!!progress}>Agregar clips</button>
      <input ref={picker} type="file" accept=".mp4,.mov,.m4v,.webm" multiple hidden aria-label="Elegir clips"
        onChange={(e) => { upload([...(e.target.files ?? [])]); e.target.value = ''; }} />
      <small>{compact ? 'o arrástralos aquí' : 'mp4, mov, m4v o webm · se ordenan por nombre'}</small>
      {progress && <p role="status">{progress}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
};

// Collapsible grid: contact-sheet thumbnail, what the scout saw, quality stars and a mark on clips used in the plan.
export const ClipGrid = ({ detail, onInclude }: { detail: Detail; onInclude: () => void }) => {
  const { slug, clips, analysis, plan } = detail;
  const scout = Array.isArray(detail.scout) ? detail.scout : [];
  const used = new Set(plan?.segments.map((s) => s.clip));
  const fresh = analysis ? clips.filter((name) => !analysis.clips.some((c) => c.source === name)).length : 0;
  if (!clips.length) return null;
  return (
    <details className="clip-panel" open={!plan}>
      <summary>Clips ({clips.length}){plan && ` · ${used.size} en el video`}</summary>
      {plan && fresh > 0 && (
        <p className="row" role="status">
          <span className="grow">{fresh} {fresh === 1 ? 'clip nuevo' : 'clips nuevos'} sin usar.</span>
          <button type="button" disabled={detail.running} onClick={onInclude}>Incluir en el video</button>
        </p>
      )}
      <ul className="clip-grid">
        {clips.map((name) => {
          const clip = analysis?.clips.find((c) => c.source === name);
          const seen = clip && scout.find((s) => s.id === clip.id);
          const inPlan = !!clip && used.has(clip.file);
          const stars = Math.max(0, Math.min(5, Math.round(seen?.quality ?? 0)));
          return (
            <li key={name} className={inPlan ? 'used' : ''}>
              {clip ? <img src={`/media/${slug}/sheets/${clip.id}.jpg`} alt="" loading="lazy" /> : <div className="thumb-empty">sin analizar</div>}
              <p>
                <strong>{clip?.id ?? '–'}</strong> {seen?.what ?? name}
                {inPlan && <span className="chip good">en el video</span>}
              </p>
              <small>
                {stars > 0 && <span aria-label={`Calidad ${stars} de 5`}>{'★'.repeat(stars)}{'☆'.repeat(5 - stars)} </span>}
                {clip && `${clip.duration.toFixed(1)} s`}{seen?.skip ? ` · descartado: ${seen.skip}` : ''}
              </small>
            </li>
          );
        })}
      </ul>
    </details>
  );
};
