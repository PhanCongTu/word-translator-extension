// Pure text helpers. Loaded as a content script (top-level functions become globals
// of the extension's isolated world) and required by node tests via module.exports.

const MAX_SENTENCE = 1000;
const MAX_WORD = 64;

// Sentence end: a run of . ! ? (plus closing quotes/brackets) followed by whitespace or
// end of text, or a newline. Requiring whitespace keeps "3.5" and "example.com" whole.
// Abbreviations ("Mr. Smith") still split: out of scope.
const BOUNDARY = /[.!?]+["'”’)\]]*(?=\s|$)|\n/g;

function extractSentence(text, start, end) {
  let from = 0;
  let to = text.length;
  for (const m of text.matchAll(BOUNDARY)) {
    const mEnd = m.index + m[0].length;
    if (mEnd <= start) from = mEnd;
    else if (m.index >= end) {
      to = m[0] === '\n' ? m.index : mEnd;
      break;
    }
  }
  while (from < start && /\s/.test(text[from])) from++;
  while (to > end && /\s/.test(text[to - 1])) to--;
  if (to - from > MAX_SENTENCE) {
    // Window of MAX_SENTENCE chars centred on the word, clamped to the sentence.
    const pad = Math.max(0, Math.floor((MAX_SENTENCE - (end - start)) / 2));
    const b = Math.min(to, Math.max(from, start - pad) + MAX_SENTENCE);
    from = Math.max(from, b - MAX_SENTENCE);
    to = b;
  }
  return text.slice(from, to).replace(/\s+/g, ' ').trim();
}

// Raw selection -> {word, offset of word in raw} or null when it is not one word.
// Edge spaces and punctuation are dropped.
function pickWord(raw) {
  const [, lead, word] = /^([^\p{L}\p{N}\p{M}]*)(.*?)[^\p{L}\p{N}\p{M}]*$/su.exec(raw);
  if (!word || word.length > MAX_WORD || /\s/.test(word)) return null;
  return { word, offset: lead.length };
}

const SEGMENTER = new Intl.Segmenter(undefined, { granularity: 'word' });

// Word covering text[offset] -> {word, start} or null.
function wordAt(text, offset) {
  const seg = SEGMENTER.segment(text).containing(offset);
  const picked = seg?.isWordLike ? pickWord(seg.segment) : null;
  return picked && { word: picked.word, start: seg.index + picked.offset };
}

// All of text in order as { text, picked }; picked is wordAt's result, null between words.
function splitWords(text) {
  return Array.from(SEGMENTER.segment(text), ({ segment, index }) => ({ text: segment, picked: wordAt(text, index) }));
}

const POS = {
  noun: 'n', verb: 'v', adjective: 'adj', adverb: 'adv', pronoun: 'pron', preposition: 'prep',
  conjunction: 'conj', determiner: 'det', interjection: 'interj', numeral: 'num',
};

// Backend partOfSpeech -> "(n)", "(v)"...; '' for "other" or anything unknown.
function posLabel(pos) {
  const short = POS[pos];
  return short ? `(${short})` : '';
}

// Left edges for boxes { want, width } (sorted by want) so that none overlap, each as close to its
// wanted left edge as possible, all inside [min, max]. Touching boxes move as one group.
function spreadRow(boxes, min, max, gap) {
  const groups = [];
  for (const { want, width } of boxes) {
    let g = { sum: want, offsets: [0], width };
    for (;;) {
      g.left = Math.max(min, Math.min(g.sum / g.offsets.length, max - g.width));
      const prev = groups.at(-1);
      if (!prev || prev.left + prev.width + gap <= g.left) break;
      groups.pop();
      const shift = prev.width + gap;
      g = {
        sum: prev.sum + g.sum - shift * g.offsets.length,
        offsets: [...prev.offsets, ...g.offsets.map((o) => o + shift)],
        width: shift + g.width,
      };
    }
    groups.push(g);
  }
  return groups.flatMap((g) => g.offsets.map((o) => g.left + o));
}

if (typeof module !== 'undefined') module.exports = { extractSentence, pickWord, wordAt, splitWords, posLabel, spreadRow };
