/* node test/worker.test.mjs : tests the Worker with a fake Workers AI (no account, no network) */
import assert from 'node:assert/strict';
import W, { _resetRate, cleanItems, audioSeconds, menuPrompt, toBase64 } from '../src/index.js';
import { MENU_NAMES } from '../src/menu-names.js';
let calls = [];
const AI = { run: async (model, input) => { calls.push({ model, input });
  if (model.includes('whisper')) return { text: ' two peroni please', transcription_info: { language: 'en', duration: 1.2 }, segments: [{ start: 0, end: 1.2, text: 'two peroni please', words: [{ word: 'two', start: 0, end: .3 }] }] };
  return { response: { items: [
    { item_id: 'peroni', aantal: 2, keuzes: [], uitzonderingen: [], 'allergieën': [], spreker: 'gast', zekerheid: .9 },
    { item_id: 'unicorn', aantal: 1 }, { item_id: 'cola', aantal: 0 }, { item_id: 'nachos', aantal: 1, 'allergieën': ['nuts', 'kryptonite'], zekerheid: 2 }] } }; } };
const env = { AI, ALLOWED_ORIGINS: 'https://kikkemans.github.io,http://localhost,http://127.0.0.1' };
const wav = s => { const n = 16000 * s, b = new ArrayBuffer(44 + n * 2), d = new DataView(b), w = (o, t) => [...t].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 16000, true); d.setUint32(28, 32000, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); w(36, 'data'); d.setUint32(40, n * 2, true); return b; };
const req = (path, body, type, origin = 'https://kikkemans.github.io', method = 'POST') => new Request('https://w.example' + path, { method, body, headers: Object.assign({ 'Content-Type': type }, origin ? { Origin: origin } : {}) });
let ok = 0; const t = async (name, f) => { await f(); ok++; console.log('ok  ' + name); };

await t('wav length', () => assert.equal(Math.round(audioSeconds(wav(3), 'wav')), 3));
await t('menu prompt has menu names, short', () => { const p = menuPrompt(MENU_NAMES); assert.ok(p.length < 900 && MENU_NAMES.length > 50 && p.includes('Peroni')); });
await t('transcribe ok + menu prompt sent', async () => { const r = await W.fetch(req('/transcribe', wav(2), 'audio/wav'), env); assert.equal(r.status, 200); const j = await r.json(); assert.equal(j.text, 'two peroni please'); assert.equal(j.words.length, 1);
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'https://kikkemans.github.io'); const c = calls.at(-1); assert.equal(c.model, '@cf/openai/whisper-large-v3-turbo'); assert.ok(c.input.initial_prompt.includes('Menu')); assert.equal(typeof c.input.audio, 'string'); });
await t('more than 60 s audio refused', async () => { const r = await W.fetch(req('/transcribe', wav(61), 'audio/wav'), env); assert.equal(r.status, 413); });
await t('webm accepted', async () => { const r = await W.fetch(req('/transcribe', new Uint8Array(5000), 'audio/webm;codecs=opus'), env); assert.equal(r.status, 200); });
await t('wrong type refused', async () => { assert.equal((await W.fetch(req('/transcribe', 'x', 'text/plain'), env)).status, 415); });
await t('other website refused', async () => { const r = await W.fetch(req('/parse', '{}', 'application/json', 'https://evil.example'), env); assert.equal(r.status, 403); assert.equal(r.headers.get('Access-Control-Allow-Origin'), null); });
await t('localhost any port allowed (preflight)', async () => { const r = await W.fetch(req('/parse', null, 'application/json', 'http://localhost:8767', 'OPTIONS'), env); assert.equal(r.status, 204); assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'http://localhost:8767'); });
await t('parse cleans AI answer', async () => { const menu = [{ id: 'peroni', name: 'Peroni' }, { id: 'cola', name: 'Coca-Cola' }, { id: 'nachos', name: 'Nachos' }];
  const r = await W.fetch(req('/parse', JSON.stringify({ transcript: [{ spreker: 'gast', tekst: 'two peroni' }], menu, allergens: ['nuts'] }), 'application/json'), env); const j = await r.json();
  assert.deepEqual(j.items.map(i => i.item_id), ['peroni', 'nachos']); assert.deepEqual(j.items[1]['allergieën'], ['nuts']); assert.equal(j.items[1].zekerheid, 1);
  const sent = calls.at(-1).input; assert.equal(sent.response_format.type, 'json_object'); assert.ok(sent.messages[0].content.includes('read-back')); });
await t('string JSON answer also parsed', async () => { const env2 = { ALLOWED_ORIGINS: env.ALLOWED_ORIGINS, AI: { run: async () => ({ response: 'Here: {"items":[{"item_id":"peroni","aantal":1}]}' }) } };
  const r = await W.fetch(req('/parse', JSON.stringify({ transcript: 'one peroni', menu: [{ id: 'peroni' }] }), 'application/json'), env2); assert.deepEqual((await r.json()).items.map(i => i.item_id), ['peroni']); });
await t('base64 of audio', () => assert.equal(toBase64(new TextEncoder().encode('hi').buffer), 'aGk='));
await t('missing AI binding → clear error', async () => { assert.equal((await W.fetch(req('/parse', '{}', 'application/json'), {ALLOWED_ORIGINS:env.ALLOWED_ORIGINS})).status, 500); });
await t('rate limit 60/min', async () => { _resetRate(); let last; for (let i = 0; i < 61; i++) last = await W.fetch(req('/parse', JSON.stringify({ menu: [{ id: 'a' }], transcript: '' }), 'application/json'), env); assert.equal(last.status, 429); _resetRate(); });
await t('zero is never a quantity', () => assert.equal(cleanItems({ items: [{ item_id: 'cola', aantal: 0 }] }, [{ id: 'cola' }]).length, 0));
console.log(ok + ' worker tests passed');
