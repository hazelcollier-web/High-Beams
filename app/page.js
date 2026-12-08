'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { analyze, toMono16k, noteName } from '../lib/analyze';
import { byId } from '../lib/exercises';

const CLIP = 75; // seconds per clip sent to the listening AI (keeps each upload small)

function wavBytes(samples, sr = 16000) {
  const buf = new ArrayBuffer(44 + samples.length * 2), v = new DataView(buf);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true);
  v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 0x7fff, true);
  return new Blob([buf], { type: 'audio/wav' });
}
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const wordAt = (words, t) => { let best = null; for (const w of words || []) if (Math.abs(w.t - t) < 1.2 && (!best || Math.abs(w.t - t) < Math.abs(best.t - t))) best = w; return best?.w || ''; };

export default function Home() {
  const [theme, setTheme] = useState('midnight');
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState('');
  const [song, setSong] = useState('');
  const [stage, setStage] = useState(''); // '', 'decode', 'measure', 'listen', 'coach', 'done'
  const [err, setErr] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [over, setOver] = useState(false);
  const player = useRef(null);
  const pick = useRef(null);

  useEffect(() => {
    const t = localStorage.getItem('nts-theme'); if (t) setTheme(t);
    try { setHistory(JSON.parse(localStorage.getItem('nts-history') || '[]')); } catch {}
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('nts-theme', theme); }, [theme]);

  function choose(f) {
    if (!f) return;
    setFile(f); setResult(null); setErr('');
    if (url) URL.revokeObjectURL(url);
    setUrl(URL.createObjectURL(f));
  }

  async function run() {
    setErr(''); setResult(null);
    try {
      setStage('decode');
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const audio = await ctx.decodeAudioData(await file.arrayBuffer());
      const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i));
      const mono = toMono16k(channels, audio.sampleRate);
      ctx.close?.();

      setStage('measure');
      await new Promise((r) => setTimeout(r, 30));
      const a = analyze(mono);
      if (!a.summary) throw new Error('No singing found in that recording. Try one where your voice is clear and close to the mic.');

      setStage('listen');
      const words = [], heard = [], overall = [];
      let listened = false;
      for (let start = 0; start < a.duration; start += CLIP) {
        const clip = mono.subarray(Math.floor(start * 16000), Math.floor(Math.min(a.duration, start + CLIP) * 16000));
        const r = await fetch(`/api/listen?offset=${start}`, { method: 'POST', body: wavBytes(clip) });
        const d = await r.json().catch(() => ({}));
        if (d.skipped) break;
        if (!r.ok) throw new Error(d.error || 'The listening step failed');
        listened = true; words.push(...d.words); heard.push(...d.heard); if (d.overall) overall.push(d.overall);
      }

      setStage('coach');
      const r = await fetch('/api/coach', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ song, summary: a.summary, issues: a.issues, heard, words, overall: overall.join(' ') }) });
      const plan = await r.json();
      if (!r.ok) throw new Error(plan.error || 'The coach step failed');

      const res = { ...a, words, heard, listened, plan, song, at: new Date().toISOString() };
      setResult(res); setStage('done');
      const entry = { at: res.at, song, strainLine: a.summary.strainLine, inTunePct: a.summary.inTunePct, range: a.summary.range, top: plan.focus.map((f) => f.title).slice(0, 3) };
      const h = [entry, ...history].slice(0, 30); setHistory(h); localStorage.setItem('nts-history', JSON.stringify(h));
    } catch (e) { setErr(e.message || String(e)); setStage(''); }
  }

  const seek = (t) => { if (player.current) { player.current.currentTime = Math.max(0, t - 1); player.current.play?.(); player.current.scrollIntoView({ behavior: 'smooth', block: 'center' }); } };
  const isVideo = file && /^video\//.test(file.type);
  const busy = stage && stage !== 'done';
  const steps = [['decode', 'reading your recording'], ['measure', 'measuring pitch, tone and breath'], ['listen', 'listening for tone (AI)'], ['coach', 'writing your plan']];
  const idx = steps.findIndex(([k]) => k === stage);

  return (
    <main className="shell">
      <div className="top">
        <span>NOTE TO SELF</span>
        <span className="theme">
          <button className={theme === 'midnight' ? 'on' : ''} onClick={() => setTheme('midnight')}>MIDNIGHT</button>
          <button className={theme === 'ink' ? 'on' : ''} onClick={() => setTheme('ink')}>INK</button>
        </span>
      </div>

      {!result && (
        <>
          <p className="hero">sing it.<br /><em>then fix it.</em></p>
          <p className="sub">upload a video or voice memo of you singing. you'll get the exact spots to work on, and exercises for that note and word.</p>
          <div className={`drop${over ? ' over' : ''}`} onClick={() => pick.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); choose(e.dataTransfer.files?.[0]); }}>
            <p style={{ fontSize: 15, color: 'var(--text)' }}>{file ? file.name : 'drop a recording here'}</p>
            <p className="note">{file ? 'tap to choose a different one' : 'or tap to choose · video or audio · best with just your voice (or quiet backing)'}</p>
            <input ref={pick} type="file" accept="video/*,audio/*" hidden onChange={(e) => choose(e.target.files?.[0])} />
          </div>
          {file && (
            <div className="field">
              <input type="text" value={song} onChange={(e) => setSong(e.target.value)} placeholder="song name (optional)" />
              <button className="btn" onClick={run} disabled={busy}>{busy ? 'working…' : 'listen'}</button>
            </div>
          )}
          {busy && (
            <ul className="steps">
              {steps.map(([k, label], i) => <li key={k} className={i < idx ? 'done' : i === idx ? 'now' : ''}>{label}</li>)}
            </ul>
          )}
          {err && <p className="err">{err}</p>}
          {!!history.length && !busy && <History history={history} />}
        </>
      )}

      {result && (
        <Results result={result} url={url} isVideo={isVideo} player={player} seek={seek}
          onNew={() => { setResult(null); setStage(''); setFile(null); setSong(''); }} history={history} />
      )}
    </main>
  );
}

function Results({ result, url, isVideo, player, seek, onNew, history }) {
  const { plan, summary } = result;
  const [first, ...rest] = plan.headline.split(' ');
  return (
    <>
      <div className="top" style={{ marginTop: 28 }}>
        <span>{result.song ? result.song.toUpperCase() : 'TAKE'}</span>
        <span>{new Date(result.at).toLocaleString('en-US', { month: 'short', day: '2-digit', hour: 'numeric', minute: '2-digit' }).toUpperCase()}</span>
      </div>
      <p className="hero">{first}<br /><em>{rest.join(' ')}</em></p>
      <p className="sub">{plan.sub}</p>

      {isVideo ? <video ref={player} className="player" src={url} controls playsInline /> : <audio ref={player} src={url} controls style={{ width: '100%' }} />}
      <Chart result={result} seek={seek} />

      <hr className="rule" />
      {plan.focus.map((f, i) => (
        <div className="focus" key={i}>
          <div className="big">{f.note || '—'}</div>
          <div>
            <p className="f-title">{f.title}</p>
            <p className="f-times">{f.times.map((t) => <button key={t} onClick={() => seek(t)}>{mmss(t)}{wordAt(result.words, t) ? ` · "${wordAt(result.words, t)}"` : ''}</button>)}</p>
            <p className="f-body">{f.what}</p>
            {f.why && <p className="f-body" style={{ color: 'var(--mute)' }}>likely why: {f.why.replace(/^(likely|probably)[,:]?\s+/i, '')}</p>}
            {f.exercises.map((e) => <Exercise key={e.id} e={e} />)}
          </div>
        </div>
      ))}
      {!plan.focus.length && <p className="sub">nothing major stood out in this take.</p>}

      {!!plan.strengths.length && (<><hr className="rule" /><p className="eyebrow">WHAT'S WORKING</p><ul className="list">{plan.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></>)}
      {plan.thisWeek && (<><hr className="rule" /><p className="eyebrow">THIS WEEK</p><p className="f-body" style={{ marginTop: 10 }}>{plan.thisWeek}</p></>)}

      <hr className="rule" />
      <p className="eyebrow">MEASURED</p>
      <div className="cols" style={{ marginTop: 14 }}>
        <div className="stat"><p className="k">RANGE</p><p className="v">{summary.range.join(' – ')}</p></div>
        <div className="stat"><p className="k">STRAIN STARTS</p><p className="v" style={{ color: summary.strainLine ? 'var(--gold)' : undefined }}>{summary.strainLine || 'none found'}</p></div>
        <div className="stat"><p className="k">HELD NOTES IN TUNE</p><p className="v">{summary.inTunePct ?? '—'}%</p></div>
        <div className="stat"><p className="k">KEY</p><p className="v">{summary.key || '—'}</p></div>
      </div>
      <p className="note" style={{ marginTop: 18 }}>
        Pitch, steadiness, loudness and air noise are measured from the recording. {result.listened ? 'Tone notes (strain, nasal, breathy) also come from an AI that listened to it, which can be wrong.' : 'The listening AI is off, so tone notes come from measurements only.'} This isn't a substitute for a voice teacher, and if singing hurts or you stay hoarse, rest and see a voice doctor.
      </p>
      <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
        <button className="btn" onClick={onNew}>new take</button>
      </div>
      {history.length > 1 && <History history={history} />}
    </>
  );
}

function Exercise({ e }) {
  const lib = byId(e.id);
  if (!lib) return null;
  return (
    <div className="ex">
      <div className="ex-head"><span className="ex-name">{lib.name}</span><span className={`tag ${lib.evidence}`}>{lib.evidence === 'research' ? 'RESEARCH-BACKED' : 'COMMON PRACTICE'}</span></div>
      {!!e.steps.length && <ol>{e.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>}
      <details>
        <summary>how it works · sources</summary>
        <p>{lib.how}</p>
        {lib.sources.length ? <ul style={{ paddingLeft: 16, margin: 0 }}>{lib.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label}</a></li>)}</ul> : <p>No single study; a standard teaching method.</p>}
      </details>
    </div>
  );
}

function Chart({ result, seek }) {
  const { line, duration, notes } = result;
  const flagged = useMemo(() => result.plan.focus.flatMap((f) => f.times), [result]);
  const ms = line.map(([, m]) => m).filter((m) => m != null);
  if (!ms.length) return null;
  const lo = Math.floor(Math.min(...ms)) - 2, hi = Math.ceil(Math.max(...ms)) + 2;
  const W = 760, H = 120, x = (t) => (t / duration) * W, y = (m) => H - ((m - lo) / (hi - lo)) * H;
  let d = '', pen = false;
  for (const [t, m] of line) { if (m == null) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${x(t).toFixed(1)} ${y(m).toFixed(1)} `; pen = true; }
  const nearest = (t) => { let best = null; for (const [tt, m] of line) if (m != null && (!best || Math.abs(tt - t) < Math.abs(best[0] - t))) best = [tt, m]; return best; };
  return (
    <>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Your pitch over the song, with the spots to work on"
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * duration); }}>
        {notes.map((n, i) => <line key={i} x1={x(n.start)} x2={x(n.end)} y1={y(n.target)} y2={y(n.target)} stroke="var(--faint)" strokeWidth="2" />)}
        <path d={d} fill="none" stroke="var(--pitch)" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
        {flagged.map((t, i) => { const p = nearest(t); return p && <circle key={i} cx={x(p[0])} cy={y(p[1])} r="4" fill="var(--gold)" />; })}
      </svg>
      <div className="chart-meta"><span>{noteName(lo + 2)}–{noteName(hi - 2)}</span><span>tap the line to jump there</span><span>{mmss(duration)}</span></div>
    </>
  );
}

function History({ history }) {
  return (
    <>
      <hr className="rule" />
      <p className="eyebrow">PAST TAKES</p>
      <table className="hist"><tbody>
        {history.slice(0, 10).map((h, i) => (
          <tr key={i}><td>{h.song || 'take'} · {h.top?.[0] || ''}</td><td>strain from {h.strainLine || '—'} · {h.inTunePct ?? '—'}% in tune · {new Date(h.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</td></tr>
        ))}
      </tbody></table>
    </>
  );
}
