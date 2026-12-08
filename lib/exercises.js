// The only exercises the coach is allowed to assign. Each says what it helps with, how to do it,
// how strong the evidence is, and where it comes from. The coach tailors the steps to your exact
// note and word, but it can't invent a new exercise.
//
// evidence: 'research'  = studied in published voice research
//           'practice'  = long-standing, widely taught practice; little direct research on its own

const TITZE_STRAW = { label: 'Titze, "Straw Phonation," Journal of Singing (2010)', url: 'https://www.vocology.utah.edu/_resources/documents/intro_a_video_straw_phonation_titze.pdf' };
const TITZE_SOVT = { label: 'Titze, "Major Benefits of Semi-Occluded Vocal Tract Exercises," Journal of Singing (2018)', url: 'https://vocology.utah.edu/_resources/documents/major_benefits_of_sovtes_titze.pdf' };
const TITZE_TRILLS = { label: 'Titze, "Lip and Tongue Trills: What Do They Do for Us?" Journal of Singing (1996)', url: 'https://iro.uiowa.edu/esploro/outputs/journalArticle/Voice-Research-Lip-and-Tongue-Trills--What/9984719736102771' };
const CCM_SOVT = { label: 'SOVT exercises with contemporary commercial (pop) singers, Voice and Speech Review (2020)', url: 'https://informahealthcare.com/doi/full/10.1080/23268263.2020.1781373' };
const MAXFIELD = { label: 'Maxfield et al., "Intraoral pressures produced by thirteen semi-occluded vocal tract gestures" (2015)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4970513' };
const RCT = { label: 'Kapsner-Smith, Hunter, Kirkham, Cox & Titze, randomized trial of two SOVT protocols, JSLHR (2015)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4610291' };
const NIX = { label: 'Nix, "Vowel Modification Revisited," NCVS (2004)', url: 'https://ncvs.org/archive/pas/2004/abstracts/nix1.htm' };
const UNSW = { label: 'UNSW Voice Acoustics, "Vocal resonance tuning and vowel changes"', url: 'https://www.phys.unsw.edu.au/jw/soprane.html' };
const BOZEMAN = { label: 'Bozeman, "The Role of the First Formant in Training the Male Singing Voice," Journal of Singing (2010)', url: 'https://faculty.lawrence.edu/bozemank/wp-content/uploads/sites/10/2014/03/Bozeman_JOS-2010_JanFeb-.pdf' };
const TITZE_FIVE = { label: 'Titze, "The Five Best Vocal Warm-Up Exercises," Journal of Singing (2001)', url: 'https://iro.uiowa.edu/esploro/outputs/journalArticle/Voice-Research-The-Five-Best-Vocal/9984719854102771' };
const MDV = { label: 'Influence of messa di voce speed on vocal stability of trained singers, PLOS ONE (2025)', url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12151380/' };

export const EXERCISES = [
  {
    id: 'straw-slide',
    name: 'Straw slides',
    helps: ['strain', 'register break', 'crack', 'pressed tone'],
    how: 'Sing through a thin stirring straw, sliding from a comfortable low note up to the target note and back down. Keep it quiet and easy; the air should flow steadily through the straw. 2–5 minutes.',
    evidence: 'research',
    sources: [TITZE_STRAW, TITZE_SOVT, RCT],
  },
  {
    id: 'straw-phrase',
    name: 'Sing the phrase through a straw',
    helps: ['strain', 'pressed tone', 'pitch on a hard phrase'],
    how: 'Sing the exact melody of the tricky phrase through a thin straw, then immediately sing it on the words, trying to keep the same easy feeling.',
    evidence: 'research',
    sources: [TITZE_STRAW, CCM_SOVT],
  },
  {
    id: 'lip-trill',
    name: 'Lip trills',
    helps: ['strain', 'breath flow', 'register break', 'warm-up'],
    how: 'Loosely blow air through closed lips so they flutter (like a motorboat) while you sing. Slide up and down, then sing the tricky phrase on the trill. If your lips won\'t keep fluttering, press lightly on your cheeks.',
    evidence: 'research',
    sources: [TITZE_TRILLS, CCM_SOVT, MAXFIELD],
  },
  {
    id: 'hum-ng',
    name: 'Hum or "ng" glides',
    helps: ['strain', 'nasality balance', 'resonance', 'register break'],
    how: 'Hum, or sing on "ng" (the end of "sing"), gliding gently up to the target note. Keep the jaw loose and the sound light. Then open from "ng" straight into the word.',
    evidence: 'research',
    sources: [TITZE_SOVT, MAXFIELD],
  },
  {
    id: 'oo-oh',
    name: '"oo" and "oh" first',
    helps: ['strain', 'tone', 'register break'],
    how: 'Sing the tricky note or phrase on a rounded "oo" or "oh" vowel first (lips slightly forward), then on the real word, keeping the same space.',
    evidence: 'research',
    sources: [TITZE_STRAW, BOZEMAN],
  },
  {
    id: 'vowel-mod',
    name: 'Open the vowel on high notes',
    helps: ['strain', 'thin or pinched high notes', 'tone'],
    how: 'On high notes, shade the vowel slightly: "ee" toward "ih," "ay" toward "eh," "ah" toward "uh," "oo" toward "oo-ih." Sing the word with the shaded vowel, then fade back toward the normal vowel only as far as it stays easy.',
    evidence: 'research',
    sources: [NIX, UNSW, BOZEMAN],
  },
  {
    id: 'half-volume',
    name: 'Half-volume ladder',
    helps: ['strain', 'pushing', 'pressed tone'],
    how: 'Sing the high phrase at about half your normal volume three times, then 70%, then full — only moving up while it still feels easy. Strain often comes from adding volume as pitch rises.',
    evidence: 'practice',
    sources: [TITZE_SOVT],
  },
  {
    id: 'messa-di-voce',
    name: 'Volume swells (messa di voce)',
    helps: ['breath control', 'stability on held notes', 'tone consistency'],
    how: 'On one comfortable note, start soft, grow gradually louder, then gradually softer, all on one breath, keeping the pitch perfectly steady. Start with "oo," then move to the vowel of your word.',
    evidence: 'research',
    sources: [TITZE_FIVE, MDV],
  },
  {
    id: 'sirens',
    name: 'Sirens',
    helps: ['register break', 'crack', 'range'],
    how: 'Slide smoothly from low to high and back on "oo" or "ng," like a quiet siren, without stopping or pushing through the break. Aim for no bump where your voice switches.',
    evidence: 'practice',
    sources: [TITZE_STRAW],
  },
  {
    id: 'pitch-match',
    name: 'Slow pitch matching',
    helps: ['sharp', 'flat', 'pitch accuracy'],
    how: 'Play the target note (piano app or tuner), sing it on "oo," check the tuner, then sing the word on that note slowly. Then sing the interval leading into it (the note before → this note) five times.',
    evidence: 'practice',
    sources: [],
  },
  {
    id: 'breath-plan',
    name: 'Breath planning',
    helps: ['running out of breath', 'weak phrase endings', 'breathiness'],
    how: 'Mark where you will breathe in the lyrics, and take a low, quiet breath there before you need it. Sing the long phrase on a lip trill first, then on the words, aiming to finish with air to spare.',
    evidence: 'practice',
    sources: [TITZE_TRILLS],
  },
  {
    id: 'staccato-onsets',
    name: 'Clean starts (light staccato)',
    helps: ['breathiness', 'breathy onsets', 'weak tone'],
    how: 'Sing short, light, bouncy notes ("ee-ee-ee") on a comfortable pitch, aiming for each note to start clear — not with a puff of air and not with a hard click.',
    evidence: 'research',
    sources: [TITZE_FIVE],
  },
];

export const EXERCISE_IDS = new Set(EXERCISES.map((e) => e.id));
export const byId = (id) => EXERCISES.find((e) => e.id === id);
