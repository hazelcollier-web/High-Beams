# Note to Self

Upload a video or voice memo of you singing. Note to Self finds the exact spots to work on (time, note and word) and gives exercises fitted to that note and word, chosen only from a sourced exercise library.

## How it works
1. **Measure (in your browser):** pitch, how steady held notes are, loudness, air noise (how clear the tone is) and spectral balance, frame by frame. From these it finds notes, the likely key, your range, sharp/flat notes, wrong notes, unsteady holds, strain signs on high notes, cracks and phrase endings that run out of breath. Your recording never leaves your browser for this part.
2. **Listen (optional, Google Gemini):** short audio clips (75 s each, 16 kHz mono) go to Gemini, which transcribes the words with times and notes what it hears (strain, breathy, nasal, pressed…). Without `GEMINI_API_KEY` this step is skipped.
3. **Coach (Claude):** turns the measurements + listener notes + words into your top 3 things, each pointing to real times, notes and words, with exercises picked **only** from `lib/exercises.js`. Each exercise there lists its evidence level and sources.

History (just the summary numbers, not audio) is kept in your browser.

## Setup (GitHub + Vercel)
Environment variables:
- `APP_PASSWORD`: password to sign in
- `ANTHROPIC_API_KEY`: Claude, for the coaching plan
- `GEMINI_API_KEY` (optional): from aistudio.google.com, for listening to tone and words
- `ANTHROPIC_MODEL`, `GEMINI_MODEL` (optional)

`npm test` runs the analysis tests.
