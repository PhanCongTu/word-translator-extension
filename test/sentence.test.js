const { test } = require('node:test');
const assert = require('node:assert/strict');
const { extractSentence, pickWord } = require('../sentence.js');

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
