// Measures a singing recording. Runs in the browser (and in tests) on raw samples.
// Everything here is a standard, measurable signal — pitch, loudness, periodicity, spectrum —
// turned into plain findings with timestamps. It does not guess about things it can't measure.
import { PitchDetector } from 'pitchy';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const midiOf = (hz) => 69 + 12 * Math.log2(hz / 440);
export const noteName = (midi) => `${NOTE_NAMES[((Math.round(midi) % 12) + 12) % 12]}${Math.floor(Math.round(midi) / 12) - 1}`;
const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const std = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))))]; };

// Downmix + resample to 16 kHz (enough for singing analysis, and fast).
export function toMono16k(channels, sampleRate) {
  const n = channels[0].length;
  const mono = new Float32Array(n);
  for (const ch of channels) for (let i = 0; i < n; i++) mono[i] += ch[i] / channels.length;
  if (sampleRate === 16000) return mono;
  const ratio = sampleRate / 16000;
  const out = new Float32Array(Math.floor(n / ratio));
  for (let i = 0; i < out.length; i++) {
    const x = i * ratio, j = Math.floor(x), f = x - j;
    out[i] = (mono[j] || 0) * (1 - f) + (mono[j + 1] || 0) * f;
  }
  return out;
}

// Simple real FFT magnitude (radix-2) for band-energy measures.
function fftMag(frame) {
  const n = frame.length, re = Float64Array.from(frame), im = new Float64Array(n);
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
      }
    }
  }
  const mag = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) mag[i] = Math.hypot(re[i], im[i]);
  return mag;
}

// Frame-by-frame measurements: pitch, how periodic (clear) the sound is, loudness, and spectral balance.
export function measureFrames(samples, sr = 16000) {
  const size = 1024, hop = 256; // 64 ms window, 16 ms hop
  const detector = PitchDetector.forFloat32Array(size);
  const hann = Float32Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)));
  const frames = [];
  for (let start = 0; start + size <= samples.length; start += hop) {
    const frame = samples.subarray(start, start + size);
    let e = 0; for (let i = 0; i < size; i++) e += frame[i] * frame[i];
    const rms = Math.sqrt(e / size);
    const db = 20 * Math.log10(rms + 1e-9);
    const [hz, clarity] = detector.findPitch(frame, sr);
    const voiced = clarity > 0.8 && hz > 70 && hz < 1500 && db > -50;
    let ring = null, tilt = null;
    if (voiced && frames.length % 2 === 0) {
      const w = new Float32Array(size); for (let i = 0; i < size; i++) w[i] = frame[i] * hann[i];
      const mag = fftMag(w), bin = sr / size;
      let low = 0, ringE = 0, high = 0;
      for (let k = 1; k < mag.length; k++) { const f = k * bin, p = mag[k] ** 2; if (f < 2000) low += p; else if (f < 4000) ringE += p; if (f >= 4000) high += p; }
      ring = 10 * Math.log10((ringE + 1e-12) / (low + 1e-12)); // "singer's ring" band vs. lower band
      tilt = 10 * Math.log10((high + 1e-12) / (low + 1e-12));
    }
    frames.push({ t: (start + size / 2) / sr, hz: voiced ? hz : 0, clarity, db, voiced, ring, tilt });
  }
  return frames;
}

// Group voiced frames into sung notes (steady pitch for at least ~120 ms).
export function findNotes(frames) {
  // Smooth pitch over ~160 ms (about one vibrato cycle) so vibrato doesn't split a note,
  // then start a new note when the smoothed pitch moves 0.4+ semitones away for ~50 ms.
  const m = frames.map((f) => (f.voiced ? midiOf(f.hz) : null));
  const sm = m.map((v, i) => { if (v == null) return null; const w = m.slice(Math.max(0, i - 5), i + 5).filter((x) => x != null); return mean(w); });
  const notes = [];
  let cur = null, away = 0;
  const close = (upto) => { if (cur) { const fr = upto != null ? cur.frames.slice(0, upto) : cur.frames; const ix = upto != null ? cur.idx.slice(0, upto) : cur.idx; if (fr.length >= 8) notes.push({ frames: fr, idx: ix }); } cur = null; away = 0; };
  frames.forEach((f, i) => {
    if (sm[i] == null) { close(); return; }
    if (!cur) { cur = { ref: sm[i], frames: [f], idx: [i] }; return; }
    if (cur.frames.length < 6) cur.ref = mean(cur.idx.map((k) => sm[k]));
    if (Math.abs(sm[i] - cur.ref) > 0.4) away++; else away = 0;
    cur.frames.push(f); cur.idx.push(i);
    if (away >= 3) {
      const keep = cur.frames.length - away, moved = cur.frames.slice(keep), movedIdx = cur.idx.slice(keep);
      close(keep);
      cur = { ref: mean(movedIdx.map((k) => sm[k])), frames: moved, idx: movedIdx };
    }
  });
  close();
  return notes.map((n) => {
    const midis = n.frames.map((f) => midiOf(f.hz));
    const mid = median(midis);
    const target = Math.round(mid);
    const steady = n.frames.slice(Math.floor(n.frames.length * 0.25), Math.ceil(n.frames.length * 0.85)); // skip the slide-in and release
    const cents = steady.map((f) => (midiOf(f.hz) - target) * 100);
    // Wobble = slow, irregular drift. Measured on the smoothed pitch so normal vibrato doesn't count.
    const smSteady = n.idx.slice(Math.floor(n.idx.length * 0.25), Math.ceil(n.idx.length * 0.85)).map((k) => (sm[k] - target) * 100);
    const rings = n.frames.map((f) => f.ring).filter((x) => x != null);
    const tilts = n.frames.map((f) => f.tilt).filter((x) => x != null);
    return {
      start: n.frames[0].t, end: n.frames[n.frames.length - 1].t,
      midi: mid, target, note: noteName(target),
      centsOff: median(cents), wobble: std(smSteady), vibrato: std(cents),
      db: median(n.frames.map((f) => f.db)), clarity: median(n.frames.map((f) => f.clarity)),
      ring: rings.length ? median(rings) : null, tilt: tilts.length ? median(tilts) : null,
    };
  });
}

// Most likely key (Krumhansl–Schmuckler profiles, weighted by how long each note is held).
const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
export function findKey(notes) {
  const w = new Array(12).fill(0);
  notes.forEach((n) => { w[((n.target % 12) + 12) % 12] += n.end - n.start; });
  let best = null;
  const corr = (a, b) => { const ma = mean(a), mb = mean(b); let s = 0, sa = 0, sb = 0; for (let i = 0; i < 12; i++) { s += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; } return s / Math.sqrt(sa * sb || 1); };
  for (let k = 0; k < 12; k++) for (const [mode, prof] of [['major', MAJ], ['minor', MIN]]) {
    const rot = prof.map((_, i) => prof[(i - k + 12) % 12]);
    const r = corr(w, rot);
    if (!best || r > best.r) best = { tonic: k, mode, r, name: `${NOTE_NAMES[k]} ${mode}` };
  }
  const scale = best.mode === 'major' ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10];
  best.inKey = (midi) => scale.includes(((Math.round(midi) - best.tonic) % 12 + 12) % 12);
  return best;
}

// Phrases: sung stretches separated by gaps of a quarter second or more.
export function findPhrases(frames) {
  const phrases = []; let cur = null, gap = 0;
  for (const f of frames) {
    if (f.voiced || (cur && f.db > -45 && gap < 4)) {
      if (!cur) cur = { start: f.t, end: f.t, frames: [] };
      cur.end = f.t; cur.frames.push(f); gap = f.voiced ? 0 : gap + 1;
    } else if (cur) { gap++; if (gap > 15) { if (cur.end - cur.start > 1) phrases.push(cur); cur = null; gap = 0; } }
  }
  if (cur && cur.end - cur.start > 1) phrases.push(cur);
  return phrases.map((p) => ({ start: p.start, end: p.end, length: p.end - p.start, frames: p.frames }));
}

// Turn measurements into findings. Each finding is something we can point to in the recording.
export function findIssues(frames, notes) {
  const issues = [];
  if (!notes.length) return { issues, summary: null };
  const key = findKey(notes);
  const midis = notes.map((n) => n.midi);
  const low = pct(midis, 5), high = pct(midis, 95);
  const highCut = pct(midis, 80);
  const dbMed = median(notes.map((n) => n.db));
  const clarMed = median(notes.map((n) => n.clarity));
  const ringMed = median(notes.map((n) => n.ring).filter((x) => x != null));
  const add = (type, n, detail, severity) => issues.push({ type, time: +n.start.toFixed(2), end: +n.end.toFixed(2), note: n.note, midi: n.target, detail, severity: +severity.toFixed(2) });

  for (const n of notes) {
    const long = n.end - n.start >= 0.3;
    // Pitch: held notes off the nearest semitone by a noticeable amount
    if (long && Math.abs(n.centsOff) >= 25) add(n.centsOff > 0 ? 'sharp' : 'flat', n, `${Math.abs(Math.round(n.centsOff))} cents ${n.centsOff > 0 ? 'sharp' : 'flat'}`, Math.min(1, Math.abs(n.centsOff) / 50));
    // Out of the song's key (often a wrong note rather than slightly off)
    if (long && !key.inKey(n.target) && key.r > 0.6) add('wrong note', n, `${n.note} is outside ${key.name}`, 0.6);
    // Wobble on held notes
    if (n.end - n.start >= 0.6 && n.wobble > 18) add('unsteady pitch', n, `pitch drifts about ${Math.round(n.wobble)} cents while holding`, Math.min(1, n.wobble / 40));
    // Strain signs on high notes: louder than usual + less clear tone, or a harsh, edgy spectrum
    if (n.midi >= highCut) {
      const louder = n.db - dbMed, lessClear = clarMed - n.clarity, edgy = n.tilt != null && n.ring != null && n.ring - ringMed > 4;
      const score = (louder > 3 ? (louder - 3) / 6 : 0) + (lessClear > 0.03 ? lessClear * 8 : 0) + (edgy ? 0.3 : 0);
      if (score >= 0.5) add('strain', n, [louder > 3 && `${Math.round(louder)} dB louder than your usual`, lessClear > 0.03 && 'less clear tone', edgy && 'harsh, edgy brightness'].filter(Boolean).join(', '), Math.min(1, score));
    }
    // Breathy: noticeably less periodic (more air noise) than your usual, at normal loudness
    if (long && n.clarity < clarMed - 0.06 && n.midi < highCut) add('breathy', n, 'more air noise than your usual tone', Math.min(1, (clarMed - n.clarity) * 6));
  }

  // Cracks / breaks: a sudden pitch jump of 4+ semitones inside a sung stretch
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1], b = frames[i];
    if (a.voiced && b.voiced) {
      const jump = Math.abs(midiOf(b.hz) - midiOf(a.hz));
      if (jump >= 4 && jump < 11.5) { // ignore clean octave errors from the detector
        const n = { start: b.t, end: b.t + 0.1, note: noteName(midiOf(b.hz)), target: Math.round(midiOf(b.hz)) };
        if (!issues.some((x) => x.type === 'crack' && Math.abs(x.time - b.t) < 1)) add('crack', n, `voice jumped ${Math.round(jump)} semitones suddenly`, 0.8);
      }
    }
  }

  // Phrase endings that run out of air: pitch sags and loudness drops off in the last part of long phrases
  for (const p of findPhrases(frames)) {
    if (p.length < 3) continue;
    const tail = p.frames.filter((f) => f.voiced && f.t > p.end - 0.6);
    const body = p.frames.filter((f) => f.voiced && f.t <= p.end - 0.6);
    if (tail.length < 5 || body.length < 10) continue;
    const drop = median(body.map((f) => f.db)) - median(tail.map((f) => f.db));
    const clearDrop = median(body.map((f) => f.clarity)) - median(tail.map((f) => f.clarity));
    if (drop > 8 && clearDrop > 0.04) {
      const n = { start: p.end - 0.6, end: p.end, note: noteName(midiOf(median(tail.map((f) => f.hz)))), target: Math.round(midiOf(median(tail.map((f) => f.hz)))) };
      add('running out of breath', n, `end of a ${p.length.toFixed(1)}-second phrase fades and gets airy`, Math.min(1, drop / 16));
    }
  }

  // Where strain starts: the lowest note that shows strain
  const strainNotes = issues.filter((x) => x.type === 'strain').map((x) => x.midi).sort((a, b) => a - b);
  const strainLine = strainNotes.length ? strainNotes[0] : null;

  const held = notes.filter((n) => n.end - n.start >= 0.3);
  return {
    issues: issues.sort((a, b) => a.time - b.time),
    summary: {
      key: key.r > 0.6 ? key.name : null,
      range: [noteName(low), noteName(high)],
      strainLine: strainLine != null ? noteName(strainLine) : null,
      avgCentsOff: held.length ? Math.round(mean(held.map((n) => Math.abs(n.centsOff)))) : null,
      inTunePct: held.length ? Math.round((100 * held.filter((n) => Math.abs(n.centsOff) < 25).length) / held.length) : null,
      clarity: +clarMed.toFixed(3),
      notes: notes.length,
    },
  };
}

export function analyze(samples16k) {
  const frames = measureFrames(samples16k);
  const notes = findNotes(frames);
  const { issues, summary } = findIssues(frames, notes);
  const duration = samples16k.length / 16000;
  // A light pitch line for the chart (every ~50 ms)
  const line = frames.filter((_, i) => i % 3 === 0).map((f) => [+f.t.toFixed(2), f.voiced ? +midiOf(f.hz).toFixed(2) : null]);
  return { duration, issues, summary, line, notes: notes.map((n) => ({ start: +n.start.toFixed(2), end: +n.end.toFixed(2), target: n.target })) };
}
