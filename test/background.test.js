const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');

// Loads background.js with stubbed chrome/fetch; returns a function that sends one message.
function worker(fetchImpl, stored = {}) {
  stored = { consent: true, ...stored };
  let listener, installed;
  let optionsOpened = 0;
  const calls = [];
  const chrome = {
    runtime: {
      onMessage: { addListener: (fn) => { listener = fn; } },
      onInstalled: { addListener: (fn) => { installed = fn; } },
      openOptionsPage: () => { optionsOpened++; },
    },
    storage: { sync: { get: async () => stored } },
  };
  const fetch = async (url, init) => { calls.push({ url, init }); return fetchImpl(); };
  vm.runInNewContext(src, { chrome, fetch, JSON, AbortSignal });
  const send = (msg) => new Promise((resolve) => {
    // JSON round-trip: like message passing, and drops the vm realm's prototypes for deepEqual.
    const keepOpen = listener(msg, {}, (r) => resolve(JSON.parse(JSON.stringify(r))));
    if (!keepOpen) resolve('not handled');
  });
  const install = async () => { await installed(); return optionsOpened; };
  return { send, calls, install };
}

const reply = (status, body) => async () => new Response(body, { status });

test('200 -> ok:true with data; posts word+sentence to default backend', async () => {
  const data = { word: 'bank', meaning: 'bờ', partOfSpeech: 'noun', otherMeanings: [], family: [], prepositions: [], cached: false };
  const w = worker(reply(200, JSON.stringify(data)));
  assert.deepEqual(await w.send({ type: 'translate', word: 'bank', sentence: 'the bank.' }), { ok: true, data });
  assert.equal(w.calls[0].url, 'https://word-translator-api.vercel.app/api/translate');
  assert.equal(w.calls[0].init.method, 'POST');
  assert.deepEqual(JSON.parse(w.calls[0].init.body), { word: 'bank', sentence: 'the bank.' });
});

test('without consent nothing is sent, and installing opens the settings page', async () => {
  const w = worker(reply(200, '{}'), { consent: false });
  assert.deepEqual(await w.send({ type: 'translate', word: 'a', sentence: 'a' }), { ok: false, error: 'Mở Extension Options để đồng ý trước khi dịch' });
  assert.equal(w.calls.length, 0);
  assert.equal(await w.install(), 1);
  assert.equal(await worker(reply(200, '{}')).install(), 0);
});

test('backendUrl from storage, trailing slash dropped', async () => {
  const w = worker(reply(200, '{}'), { backendUrl: 'http://host:9000/' });
  await w.send({ type: 'translate', word: 'a', sentence: 'a' });
  assert.equal(w.calls[0].url, 'http://host:9000/api/translate');
});

test('apiSecret from storage is sent as X-Api-Secret; no header without it', async () => {
  const w = worker(reply(200, '{}'), { apiSecret: 's3cret' });
  await w.send({ type: 'translate' });
  assert.equal(w.calls[0].init.headers['X-Api-Secret'], 's3cret');
  const none = worker(reply(200, '{}'));
  await none.send({ type: 'translate' });
  assert.ok(!('X-Api-Secret' in none.calls[0].init.headers));
});

test('backend statuses map to Vietnamese text; body.error (even non-string) is ignored', async () => {
  const cases = [
    [503, '{"error":"Gemini quota"}', 'Dịch vụ dịch đang bận, thử lại sau'],
    [502, '{"error":"bad"}', 'Kết quả dịch không hợp lệ, thử lại sau'],
    [401, '{"error":"Unauthorized"}', 'Mã bí mật bị thiếu hoặc sai'],
    [400, '{"error":"blank"}', 'Từ hoặc câu không hợp lệ'],
    [500, '<html>oops', 'Lỗi máy chủ'],
    [404, '{"error":{"nested":1}}', 'Lỗi máy chủ'],
    [503, '{"error":["x"]}', 'Dịch vụ dịch đang bận, thử lại sau'],
  ];
  for (const [status, body, error] of cases) {
    assert.deepEqual(await worker(reply(status, body)).send({ type: 'translate' }), { ok: false, error });
  }
});

test('Gemini error code picks the message; unknown code falls back to the status', async () => {
  const cases = [
    [503, 'RATE_LIMIT', 'Bạn dịch quá nhiều lần trong một phút, đợi khoảng 1 phút rồi thử lại'],
    [503, 'DAILY_QUOTA', 'Đã hết lượt dịch Gemini hôm nay, thử lại vào ngày mai'],
    [502, 'BAD_RESPONSE', 'Gemini trả về kết quả không hợp lệ, thử lại'],
    [503, 'SOMETHING_NEW', 'Dịch vụ dịch đang bận, thử lại sau'],
  ];
  for (const [status, code, error] of cases) {
    assert.deepEqual(await worker(reply(status, JSON.stringify({ error: 'x', code }))).send({ type: 'translate' }), { ok: false, error });
  }
});

test('2xx with unparseable body -> Lỗi máy chủ', async () => {
  assert.deepEqual(await worker(reply(200, 'nope')).send({ type: 'translate' }), { ok: false, error: 'Lỗi máy chủ' });
});

test('fetch gets a 20 s abort signal; timeout/abort -> distinct message', async () => {
  const w = worker(reply(200, '{}'));
  await w.send({ type: 'translate' });
  assert.ok(w.calls[0].init.signal instanceof AbortSignal);
  for (const name of ['TimeoutError', 'AbortError']) {
    const t = worker(async () => { throw Object.assign(new Error('x'), { name }); });
    assert.deepEqual(await t.send({ type: 'translate' }), { ok: false, error: 'Quá thời gian chờ, thử lại sau' });
  }
});

test('network failure -> Vietnamese connection error', async () => {
  const w = worker(async () => { throw new TypeError('Failed to fetch'); });
  assert.deepEqual(await w.send({ type: 'translate' }), { ok: false, error: 'Không kết nối được backend' });
});

test('check: 400 for the blank word means the secret passed; other failures are reported', async () => {
  const w = worker(reply(400, '{"error":"Invalid request"}'), { apiSecret: 's3cret' });
  assert.deepEqual(await w.send({ type: 'check' }), { ok: true });
  assert.equal(w.calls[0].init.headers['X-Api-Secret'], 's3cret');
  assert.deepEqual(JSON.parse(w.calls[0].init.body), { word: '', sentence: '' });
  assert.deepEqual(await worker(reply(401, '{}')).send({ type: 'check' }), { ok: false, error: 'Mã bí mật bị thiếu hoặc sai' });
  const down = worker(async () => { throw new TypeError('Failed to fetch'); });
  assert.deepEqual(await down.send({ type: 'check' }), { ok: false, error: 'Không kết nối được backend' });
});

test('other message types are not handled', async () => {
  assert.equal(await worker(reply(200, '{}')).send({ type: 'other' }), 'not handled');
});
