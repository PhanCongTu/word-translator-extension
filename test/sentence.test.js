const { test } = require('node:test');
const assert = require('node:assert/strict');
const { extractSentence, pickWord, wordAt, splitWords, posLabel, spreadRow } = require('../sentence.js');

// Calls extractSentence for the first occurrence of `word` in `text`.
function around(text, word, from = 0) {
  const start = text.indexOf(word, from);
  assert.ok(start >= 0, `"${word}" not in text`);
  return extractSentence(text, start, start + word.length);
}

test('(a) word in first sentence -> first sentence', () => {
  assert.equal(around('He sat on the bank of the river. It was calm.', 'bank'), 'He sat on the bank of the river.');
});

test('(b) word in second sentence -> second sentence only', () => {
  assert.equal(around('He sat on the bank of the river. It was calm.', 'calm'), 'It was calm.');
});

test('(c) no punctuation -> whole trimmed text', () => {
  assert.equal(around('   go to the bank today  ', 'bank'), 'go to the bank today');
});

test('(d) ! and ? boundaries', () => {
  assert.equal(around('Wait! Is it ok? Yes.', 'ok'), 'Is it ok?');
});

test('(e) 3000-char sentence -> <= 1000 chars and still contains the word', () => {
  const text = 'a '.repeat(700) + 'bank ' + 'b '.repeat(800) + '.';
  assert.ok(text.length > 3000);
  const s = around(text, 'bank');
  assert.ok(s.length <= 1000, `length ${s.length}`);
  assert.ok(s.includes('bank'));
});

test('long sentence with the word near its start or end stays inside the sentence', () => {
  const head = 'bank ' + 'x '.repeat(1500) + 'end.';
  const s1 = around(head, 'bank');
  assert.ok(s1.startsWith('bank') && s1.length <= 1000);
  const tail = 'Prev. ' + 'x '.repeat(1500) + 'bank.';
  const s2 = around(tail, 'bank');
  assert.ok(s2.endsWith('bank.') && s2.length <= 1000 && !s2.includes('Prev'));
});

test('word at very start and very end of the text', () => {
  assert.equal(around('Bank closed. Go home.', 'Bank'), 'Bank closed.');
  assert.equal(around('Go home. Go to the bank', 'bank'), 'Go to the bank');
});

test('newline is a boundary', () => {
  assert.equal(around('Title\nHe sat on the bank\nNext line', 'bank'), 'He sat on the bank');
});

test('decimal numbers and dotted names do not split the sentence', () => {
  assert.equal(around('It costs 3.5 dollars at the bank. Ok.', 'bank'), 'It costs 3.5 dollars at the bank.');
  assert.equal(around('Read example.com about the bank. Bye.', 'bank'), 'Read example.com about the bank.');
});

test('ellipsis and closing quotes', () => {
  assert.equal(around('Wait... the bank is closed. Go.', 'bank'), 'the bank is closed.');
  assert.equal(around('She said "Go to the bank." Then she left.', 'bank'), 'She said "Go to the bank."');
});

test('inner whitespace runs collapse to one space', () => {
  assert.equal(around('He  sat\t on   the bank.', 'bank'), 'He sat on the bank.');
});

test('pickWord trims spaces and edge punctuation, returns offset into the raw selection', () => {
  assert.deepEqual(pickWord('bank'), { word: 'bank', offset: 0 });
  assert.deepEqual(pickWord('bank '), { word: 'bank', offset: 0 });
  assert.deepEqual(pickWord('Bank,'), { word: 'Bank', offset: 0 });
  assert.deepEqual(pickWord(' "Bank."'), { word: 'Bank', offset: 2 });
  assert.deepEqual(pickWord("don't"), { word: "don't", offset: 0 });
  assert.deepEqual(pickWord('well-known'), { word: 'well-known', offset: 0 });
  assert.deepEqual(pickWord('École'), { word: 'École', offset: 0 });
  assert.deepEqual(pickWord('猫'), { word: '猫', offset: 0 });
});

test('pickWord rejects empty, whitespace, punctuation-only, multi-word and > 64 chars', () => {
  assert.equal(pickWord(''), null);
  assert.equal(pickWord('  \n '), null);
  assert.equal(pickWord('...'), null);
  assert.equal(pickWord('two words'), null);
  assert.equal(pickWord('a'.repeat(65)), null);
  assert.deepEqual(pickWord('a'.repeat(64)), { word: 'a'.repeat(64), offset: 0 });
});

test('wordAt finds the word covering an offset', () => {
  const text = "Hi, don't go to the École.";
  assert.deepEqual(wordAt(text, 0), { word: 'Hi', start: 0 });
  assert.deepEqual(wordAt(text, 6), { word: "don't", start: 4 });
  assert.deepEqual(wordAt(text, 22), { word: 'École', start: 20 });
});

test('wordAt is null on spaces, punctuation and out-of-range offsets', () => {
  for (const offset of [-1, 2, 3, 7, 99]) assert.equal(wordAt('Hi, you', offset), null);
});

test('splitWords keeps all the text and gives the position of each word', () => {
  const text = ' Read "more", now';
  const parts = splitWords(text);
  assert.equal(parts.map((p) => p.text).join(''), text);
  assert.deepEqual(parts.filter((p) => p.picked).map((p) => p.picked), [
    { word: 'Read', start: 1 }, { word: 'more', start: 7 }, { word: 'now', start: 14 },
  ]);
});

test('posLabel abbreviates known parts of speech only', () => {
  assert.equal(posLabel('noun'), '(n)');
  assert.equal(posLabel('verb'), '(v)');
  assert.equal(posLabel('adjective'), '(adj)');
  assert.equal(posLabel('other'), '');
  assert.equal(posLabel(undefined), '');
});

test('spreadRow keeps boxes that fit and spreads overlapping ones evenly', () => {
  const box = (want, width = 100) => ({ want, width });
  assert.deepEqual(spreadRow([box(50), box(300)], 0, 1000, 4), [50, 300]);
  assert.deepEqual(spreadRow([box(200), box(260)], 0, 1000, 4), [178, 282]); // each moves by 22
  assert.deepEqual(spreadRow([box(10), box(20), box(500)], 8, 1000, 4), [8, 112, 500]); // left edge
  assert.deepEqual(spreadRow([box(850), box(950)], 0, 1000, 4), [796, 900]); // right edge
  assert.deepEqual(spreadRow([box(100), box(210), box(215)], 0, 1000, 4), [71, 175, 279]); // pushes the first one too
});
