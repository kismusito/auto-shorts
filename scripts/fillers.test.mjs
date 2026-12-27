import assert from 'node:assert/strict';
import test from 'node:test';
import { cutDaily, cutSpeech } from './snap.mjs';

const said = (text, start, end) => ({ text, start, end });
const cut = (words, seg = {}) => cutSpeech({ format: 'explainer', segments: [{ clip: 'a', from: 0, to: 10, ...seg }] }, [{ file: 'a', duration: 10, words }]);
const texts = (shots) => shots.map((s) => s.words.map((w) => w.text).join(' '));

test('fillers leave audio and captions, without cutting inside a word', () => {
  const words = [said('Eh,', 0.2, 0.5), said('mira', 0.52, 0.9), said('mmm...', 1, 1.4), said('este', 1.45, 1.7), said('video', 1.7, 2.1), said('ehm', 2.15, 2.5)];
  const shots = cut(words, { label: 'hoy' });
  assert.deepEqual(texts(shots), ['mira', 'este video']);
  assert.deepEqual(shots.map((s) => [s.from, s.to]), [[0.52, 1], [1.45, 2.15]]);
  assert.equal(shots[0].label, 'hoy');
  assert.deepEqual(cutSpeech({ format: 'explainer', segments: shots }, [{ file: 'a', duration: 10, words }]), shots); // second run changes nothing
});

test('every non-lexical variant is a filler, context words and real words are not', () => {
  for (const f of ['eh', 'em', 'ehm', 'mm', 'mmm', 'ah', 'Eeeh', 'emmm', '¡Ahh!', 'eehmm']) assert.deepEqual(cut([said(f, 1, 1.4)]), [], f);
  for (const w of ['este', 'o', 'sea', 'pues', 'bueno', 'entonces', 'como', 'tipo', 'he', 'ha', 'a', 'e', 'm', 'email', 'ajá']) assert.equal(cut([said(w, 1, 1.4)]).length, 1, w);
});

test('held shots keep their range and captions', () => {
  const [shot, ...rest] = cut([said('eh', 0.5, 1), said('mira', 1, 2)], { nupi: true });
  assert.deepEqual([shot.from, shot.to, texts([shot])[0], rest.length], [0, 10, 'eh mira', 0]);
});

test('a talking shot inside a silent daily is cut too, and other shots are left alone', () => {
  const words = [['hola', 0.5, 0.9], ['eh', 1.0, 1.3], ['mundo', 2.6, 3]].map(([text, start, end]) => ({ text, start, end }));
  const clips = [{ file: 'clips/01.mp4', duration: 5, words, audio: { silences: [] } }];
  const plain = { clip: 'clips/01.mp4', from: 0, to: 5 };
  const plan = { texts: [], segments: [{ ...plain, speech: true }, plain] };
  const out = cutDaily(plan, clips);
  assert.deepEqual(out.map((s) => [s.from, s.to, s.words]), [[0.42, 1, undefined], [2.52, 3.15, undefined], [0, 5, undefined]]);
  assert.deepEqual(cutDaily({ ...plan, segments: out }, clips), out);
});
