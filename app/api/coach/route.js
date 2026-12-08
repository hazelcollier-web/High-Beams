import { NextResponse } from 'next/server';
import { coach } from '../../../lib/coach';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function POST(req) {
  try {
    const body = await req.json();
    const issues = (body.issues || []).sort((a, b) => b.severity - a.severity).slice(0, 40).sort((a, b) => a.time - b.time);
    return NextResponse.json(await coach({ ...body, issues }));
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
