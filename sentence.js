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
// Double-click on Windows selects the trailing space; edge punctuation is dropped too.
function pickWord(raw) {
  const [, lead, word] = /^([^\p{L}\p{N}\p{M}]*)(.*?)[^\p{L}\p{N}\p{M}]*$/su.exec(raw);
  if (!word || word.length > MAX_WORD || /\s/.test(word)) return null;
  return { word, offset: lead.length };
}

if (typeof module !== 'undefined') module.exports = { extractSentence, pickWord };
