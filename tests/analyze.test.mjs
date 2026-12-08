import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, noteName } from '../lib/analyze.js';

// Synthetic "voice": harmonics with light noise. notes: [midi, seconds, centsOff, amp]
function synth(notes, sr = 16000) {
  const total = notes.reduce((s, n) => s + n[1], 0);
  const out = new Float32Array(Math.floor(total * sr));
  let i0 = 0, phase = 0;
  for (const [midi, secs, cents = 0, amp = 0.3, noise = 0.01] of notes) {
    const hz = midi == null ? 0 : 440 * 2 ** ((midi + cents / 100 - 69) / 12);
    const n = Math.floor(secs * sr);
    for (let i = 0; i < n; i++) {
      let v = 0;
      if (hz) { phase += (2 * Math.PI * hz) / sr; for (let h = 1; h <= 6; h++) v += Math.sin(h * phase) / h; v *= amp; }
      v += (Math.random() * 2 - 1) * noise;
      out[i0 + i] = v;
    }
    i0 += n;
  }
  return out;
}

test('finds notes, key-ish summary and a sharp note', () => {
  const s = synth([[60, 0.8], [62, 0.8], [64, 0.8, 40], [65, 0.8], [67, 0.8], [null, 0.4], [64, 0.8], [62, 0.8], [60, 1]]);
  const r = analyze(s);
  assert.ok(r.summary.notes >= 7, `notes ${r.summary.notes}`);
  const sharp = r.issues.find((x) => x.type === 'sharp');
  assert.ok(sharp, JSON.stringify(r.issues));
  assert.equal(sharp.note, 'E4');
  assert.equal(r.summary.range[0], 'C4');
});

test('flags strain on loud, noisy high notes', () => {
  const s = synth([[57, 1], [59, 1], [60, 1], [62, 1], [64, 1], [57, 1], [59, 1], [60, 1], [69, 1, 0, 0.9, 0.25], [71, 1, 0, 0.9, 0.25]]);
  const r = analyze(s);
  const strain = r.issues.filter((x) => x.type === 'strain');
  assert.ok(strain.length >= 1, JSON.stringify(r.issues.map((x) => x.type)));
  assert.ok(['A4', 'B4'].includes(strain[0].note));
});

test('note names', () => { assert.equal(noteName(76), 'E5'); assert.equal(noteName(60), 'C4'); });
