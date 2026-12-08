import { NextResponse } from 'next/server';
import { listen } from '../../../lib/coach';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

// Body: a short WAV clip (raw bytes). ?offset= seconds where the clip starts in the full take.
export async function POST(req) {
  try {
    if (!process.env.GEMINI_API_KEY) return NextResponse.json({ skipped: true });
    const offset = Number(new URL(req.url).searchParams.get('offset')) || 0;
    const buf = Buffer.from(await req.arrayBuffer());
    if (buf.length > 4_300_000) return NextResponse.json({ error: 'Clip too large' }, { status: 413 });
    const r = await listen(buf.toString('base64'));
    if (!r) return NextResponse.json({ skipped: true });
    return NextResponse.json({
      words: r.words.map((w) => ({ ...w, t: +(w.t + offset).toFixed(2) })),
      heard: r.heard.map((h) => ({ ...h, t: +(h.t + offset).toFixed(2), end: +(h.end + offset).toFixed(2) })),
      overall: r.overall,
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
