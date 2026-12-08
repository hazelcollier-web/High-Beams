// Server-side helpers: the listening AI (Gemini, hears the audio) and the coach (Claude, writes the plan).
import { EXERCISES, EXERCISE_IDS } from './exercises.js';

export const LISTEN_PROMPT = `You are an experienced voice teacher listening to a singer's practice recording (a clip of a longer take).
Return ONLY JSON:
{
  "words": [ { "w": "word", "t": seconds_from_clip_start } ],      // every sung word you can make out, in order
  "heard": [ { "t": seconds, "end": seconds, "issue": "one of: strain, breathy, nasal, pressed, thin, cracked, pitchy, rushed, dragged, unclear diction, other", "desc": "what you hear, plain words, under 20 words" } ],
  "overall": "two sentences: the overall tone quality and the single biggest habit"
}
Only report things you can actually hear. Be specific about where. If a stretch sounds good, don't invent problems.`;

export async function listen(wavBase64, { fetcher = fetch } = {}) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const res = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ inline_data: { mime_type: 'audio/wav', data: wavBase64 } }, { text: LISTEN_PROMPT }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
    }),
  });
  if (!res.ok) throw new Error(`Listening AI ${res.status}: ${(await res.text().catch(() => '')).slice(0, 160)}`);
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '{}';
  const j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  return {
    words: (j.words || []).filter((x) => x && x.w != null && Number.isFinite(+x.t)).map((x) => ({ w: String(x.w).slice(0, 30), t: +x.t })),
    heard: (j.heard || []).filter((x) => x && Number.isFinite(+x.t)).map((x) => ({ t: +x.t, end: Number.isFinite(+x.end) ? +x.end : +x.t + 1, issue: String(x.issue || 'other').slice(0, 30), desc: String(x.desc || '').slice(0, 200) })),
    overall: String(j.overall || '').slice(0, 400),
  };
}

const library = () => EXERCISES.map((e) => `- ${e.id}: ${e.name}. Helps: ${e.helps.join(', ')}. How: ${e.how} [evidence: ${e.evidence}]`).join('\n');

export function coachPrompt({ song, summary, issues, heard, words, overall }) {
  return `You are a careful, encouraging voice coach. A singer uploaded a practice take${song ? ` of "${song}"` : ''}. You have (1) measurements from audio analysis, (2) notes from an AI that listened to it, and (3) the words sung with timestamps. Write their feedback.

Rules:
- Pick the 3 most important things to work on (fewer if the take is good). Group repeats of the same problem.
- Every item must point to real moments: times (seconds), the note, and the word sung there (use the word list; if none, leave word empty). Never invent times, notes or words.
- Say what's happening in plain words, and the LIKELY cause ("likely", not certain). No medical claims. If something sounds like it hurts, say to rest and see a voice doctor.
- Exercises: use ONLY exercise ids from the library below. For each, write 2-4 short steps tailored to that exact note and word (e.g., "Straw slide from A4 up to E5", "Sing 'high' as 'hih' on E5"). Don't add exercises that aren't in the library.
- Also give 1-2 real strengths, from the data.
- Measurements are signals, not certainty; where the measurements and the listener disagree, trust what both agree on and say less.

Return ONLY JSON:
{
  "headline": "2-3 lowercase words, warm and honest (e.g. 'almost there.', 'getting closer.')",
  "sub": "one short line, e.g. '3 things to work on this week'",
  "focus": [ { "title": "short, lowercase, e.g. 'strain on \\"high\\"'", "type": "strain|pitch|breathy|crack|breath|nasal|tone|timing|other", "times": [seconds], "note": "E5", "word": "high", "what": "one sentence", "why": "one sentence, likely cause", "exercises": [ { "id": "library id", "steps": ["...", "..."] } ] } ],
  "strengths": ["..."],
  "thisWeek": "one or two sentences: how to practice this week (minutes per day, order)"
}

EXERCISE LIBRARY:
${library()}

MEASUREMENTS:
${JSON.stringify(summary)}
${issues.map((x) => `${x.time}s ${x.type} on ${x.note}: ${x.detail} (severity ${x.severity})`).join('\n') || '(nothing flagged)'}

LISTENER (AI) NOTES:
${overall || '(no listener)'}
${(heard || []).map((h) => `${h.t}-${h.end}s ${h.issue}: ${h.desc}`).join('\n') || ''}

WORDS SUNG (seconds):
${(words || []).map((w) => `${w.t.toFixed(1)} ${w.w}`).join(' | ') || '(not available)'}`;
}

export function cleanCoach(raw) {
  const focus = (raw.focus || []).slice(0, 4).map((f) => ({
    title: String(f.title || '').slice(0, 80),
    type: String(f.type || 'other').slice(0, 20),
    times: (f.times || []).map(Number).filter(Number.isFinite).slice(0, 8),
    note: String(f.note || '').slice(0, 6),
    word: String(f.word || '').slice(0, 30),
    what: String(f.what || '').slice(0, 300),
    why: String(f.why || '').slice(0, 300),
    exercises: (f.exercises || []).filter((e) => EXERCISE_IDS.has(e.id)).slice(0, 3).map((e) => ({ id: e.id, steps: (e.steps || []).map(String).slice(0, 5) })),
  })).filter((f) => f.title);
  return {
    headline: String(raw.headline || 'here’s your take.').slice(0, 40),
    sub: String(raw.sub || '').slice(0, 80),
    focus,
    strengths: (raw.strengths || []).map(String).slice(0, 3),
    thisWeek: String(raw.thisWeek || '').slice(0, 400),
  };
}

export async function coach(input, { fetcher = fetch } = {}) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('No Claude key yet: add ANTHROPIC_API_KEY in Vercel.');
  const res = await fetcher('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 4000, messages: [{ role: 'user', content: coachPrompt(input) }] }),
  });
  if (!res.ok) throw new Error(`Coach ${res.status}: ${(await res.text().catch(() => '')).slice(0, 160)}`);
  const data = await res.json();
  const text = (data.content || []).map((c) => c.text || '').join('');
  return cleanCoach(JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)));
}
