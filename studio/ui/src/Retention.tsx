import { useState } from 'react';
import { api, type Retention } from './App';

const SECTIONS: Record<string, string> = { hook: 'Gancho', pacing: 'Ritmo', voice: 'Voz', text: 'Texto', ending: 'Final' };
const STATUS: Record<string, string> = { warn: 'mejorable', fail: 'falla' };
// Short Spanish name + fix per metric id of scripts/retention.mjs; unknown ids fall back to the raw text
const METRICS: Record<number, [string, string]> = {
  1: ['Primera palabra', 'Empieza a hablar antes de 0.5 s'],
  2: ['Texto del gancho', 'Agrega o acorta el texto del gancho'],
  3: ['Fin de la frase gancho', 'Acorta la primera frase'],
  4: ['Tipo de gancho', 'Usa una pregunta, un número o “tú”'],
  5: ['Primer corte', 'Acorta el primer plano'],
  6: ['Cortes en los primeros 3 s', 'Ajusta los cortes del arranque'],
  7: ['Plano mediano', 'Ajusta la duración de los planos'],
  8: ['Plano más largo', 'Recorta o divide el plano más largo'],
  9: ['Tramo sin cambios', 'Agrega un corte o una etiqueta ahí'],
  10: ['Variación del ritmo', 'Alterna planos rápidos y pausados'],
  11: ['Palabras por segundo', 'Ajusta la narración a la duración'],
  12: ['Silencio del narrador', 'Llena el silencio o márcalo como ambiente'],
  13: ['Subtítulos', 'Revisa los subtítulos'],
  14: ['Zona segura del texto', 'Acorta el gancho o mueve los subtítulos'],
  15: ['Duración y final de la voz', 'Ajusta la duración o el final de la voz'],
  16: ['Final', 'Cierra conectando con el gancho, sin despedida'],
  17: ['Etiquetas de avance', 'Agrega etiquetas de hora o lugar'],
  18: ['Clips distintos', 'Usa más clips distintos'],
  19: ['Lenguaje de venta', 'Quita el lenguaje de venta'],
  20: ['Tiempo de lectura', 'Deja la tarjeta más tiempo o acórtala'],
  21: ['Letras por segundo', 'Deja la tarjeta más tiempo o acórtala'],
  22: ['Tarjetas de texto', 'Usa de 3 a 6 tarjetas con tus palabras'],
  23: ['Texto sobre el gancho', 'Empieza la primera tarjeta después del gancho'],
};
const tone = (score: number) => (score >= 80 ? 'good' : score >= 60 ? 'warn' : 'fail');

export const RetentionPanel = ({ slug, retention, onSeek }: { slug: string; retention: Retention | null; onSeek: (seconds: number) => void }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // The result also arrives as a `retention` event from the file watcher
  const measure = () => {
    setBusy(true);
    setError('');
    api(`projects/${slug}/retention`, {}).catch((e) => setError(e.message)).finally(() => setBusy(false));
  };
  const issues = retention?.metrics.filter((m) => m.status === 'warn' || m.status === 'fail') ?? [];
  const R = 26;
  const C = 2 * Math.PI * R;

  return (
    <section className="retention" aria-label="Retención">
      <div className="row">
        {retention ? (
          <svg className={`ring ${tone(retention.score)}`} viewBox="0 0 64 64" role="img" aria-label={`Retención ${retention.score} de 100`}>
            <circle cx="32" cy="32" r={R} />
            <circle cx="32" cy="32" r={R} strokeDasharray={`${(retention.score / 100) * C} ${C}`} transform="rotate(-90 32 32)" />
            <text x="32" y="38" textAnchor="middle">{retention.score}</text>
          </svg>
        ) : <p className="muted grow">Retención: sin medir</p>}
        {retention && (
          <dl className="sections grow">
            {Object.entries(retention.sections).map(([key, value]) => (
              <div key={key}><dt>{SECTIONS[key] ?? key}</dt><dd className={value === null ? '' : tone(value)}>{value ?? '–'}</dd></div>
            ))}
          </dl>
        )}
        <button type="button" onClick={measure} disabled={busy}>{busy ? 'Midiendo…' : 'Medir'}</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {retention && retention.curve.length > 1 && (
        <button type="button" className="curve" title="Riesgo de abandono: haz clic para ir a ese momento" aria-label="Curva de riesgo de abandono; clic para ir a ese momento"
          onClick={(e) => { const box = e.currentTarget.getBoundingClientRect(); onSeek(((e.clientX - box.left) / box.width) * retention.duration); }}>
          <svg viewBox={`0 0 ${retention.duration} 1`} preserveAspectRatio="none" aria-hidden="true">
            <path d={`M0,1 ${retention.curve.map((p) => `L${p.t},${1 - p.risk}`).join(' ')} L${retention.duration},1 Z`} />
          </svg>
        </button>
      )}
      {issues.length > 0 && (
        <ul className="issues">
          {issues.map((m) => (
            <li key={m.id} title={m.fix}>
              <span className={`chip ${m.status}`}>{STATUS[m.status]}</span>
              <p><strong>{METRICS[m.id]?.[0] ?? m.name}</strong> <small>{String(m.value ?? '')}{m.unit ? ` ${m.unit}` : ''}</small><br />{METRICS[m.id]?.[1] ?? m.fix}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
