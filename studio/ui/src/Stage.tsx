import { Player, type PlayerRef } from '@remotion/player';
import { useMemo, useRef, useState } from 'react';
import { FPS, Short, planFrames, type Plan, type Style } from '../../../src/Short';
import { canvas } from '../../../src/plan';
import type { Detail, RenderState } from './App';
import { ClipDrop, ClipGrid } from './Clips';
import { RetentionPanel } from './Retention';
import { Timeline } from './Timeline';

type Props = {
  detail: Detail; styles?: Record<string, Style>; rev: number; render: RenderState;
  onUploaded: () => void; onSend: (message: string) => void; onExport: () => void;
};
const FORMATS = { daily: 'día a día', explainer: 'yo hablando', weekly: 'semanal' };

export const Stage = ({ detail, styles, rev, render, onUploaded, onSend, onExport }: Props) => {
  const player = useRef<PlayerRef>(null);
  const [note, setNote] = useState('');
  const { plan, slug, project } = detail;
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
  const talking = (plan?.format ?? project?.format) === 'explainer';
  const clips = <ClipGrid detail={detail} onInclude={() => onSend('Agregué clips nuevos al inbox; inclúyelos en el video.')} />;

  if (!plan || !props) {
    return (
      <main className="stage">
        <ClipDrop slug={slug} compact={false} onUploaded={onUploaded} />
        {detail.clips.length > 0 && (
          <>
            <label htmlFor="style-note">{talking ? '¿Qué cuentas en este video?' : '¿Qué fue lo que más te costó hoy, y lo hiciste igual?'}</label>
            <input id="style-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={talking ? 'Ej.: cómo organizo la semana' : 'Ej.: hoy fue un día lento, enfócate en la mañana'} disabled={detail.running} />
            <button type="button" className="primary" disabled={detail.running}
              onClick={() => onSend(`Crea la primera versión del short con los clips del inbox.${note.trim() ? ` ${talking ? 'De qué hablo' : 'Lo que más me costó hoy'}: ${note.trim()}` : ''}`)}>
              {detail.running ? 'El equipo está creando el video…' : 'Crear video'}
            </button>
          </>
        )}
        {clips}
      </main>
    );
  }

  const series = plan.series ?? (project && { name: '', episode: project.episode });
  const format = plan.format ?? project?.format ?? 'daily';
  const rendering = render && !render.done;
  const size = canvas(format);

  return (
    <main className="stage">
      <header className="stage-head">
        {series && <strong>{series.name ? `${series.name} · ` : ''}Día {series.episode}</strong>}
        <span className="badge">{FORMATS[format]}</span>
        <small className="grow">{(planFrames(plan) / FPS).toFixed(1)} s · {plan.segments.length} cortes{talking ? ' · tu voz' : plan.voice ? '' : ' · sin voz'}</small>
        {plan.voice?.draft && <span className="chip warn" title="Voz del sistema; con una clave de ElevenLabs se genera la voz final">voz de borrador</span>}
      </header>

      <div className="player" style={format === 'weekly' ? { aspectRatio: '16 / 9', width: '100%', height: 'auto', minHeight: 0 } : undefined}>
        <Player ref={player} component={Short} inputProps={props} durationInFrames={planFrames(plan)} fps={FPS}
          compositionWidth={size.width} compositionHeight={size.height} controls loop acknowledgeRemotionLicense style={{ width: '100%', height: '100%' }} />
        <div className="pulse" key={rev} />
      </div>

      <Timeline plan={plan} player={player} />
      <RetentionPanel slug={slug} retention={detail.retention} onSeek={(s) => player.current?.seekTo(Math.round(s * FPS))} />

      <section className="meta">
        {plan.hook?.text && <p><small>Gancho</small> <strong>{plan.hook.text}</strong></p>}
        {plan.narration && <p className="narration">{plan.narration}</p>}
        {!plan.narration && plan.texts?.length ? <p className="narration">{plan.texts.map((c) => c.text).join(' · ')}</p> : null}
        <div className="row">
          <button type="button" className="primary" onClick={onExport} disabled={!!rendering}>{rendering ? 'Exportando…' : 'Exportar MP4'}</button>
          {rendering && <small role="status">{render.line}</small>}
          {render?.done && !render.ok && <small className="error" role="alert">Falló la exportación. {render.line}</small>}
          {detail.hasVideo && !rendering && <a href={`/media/${slug}/out/short.mp4`} download={`${slug}.mp4`}>Descargar MP4</a>}
        </div>
      </section>

      <ClipDrop slug={slug} compact onUploaded={onUploaded} />
      {clips}
    </main>
  );
};
