/* Eyes Up Cloud (R4) · Cloudflare Worker
   POST /transcribe  audio (wav / webm / m4a / ogg / mp3) → Cloudflare Workers AI Whisper large v3 turbo, menu names as prompt
                     → { text, language, duration, words:[{word,start,end}] }
   POST /parse       { transcript:[{spreker,tekst}] | "text", menu:[{id,name,…}], allergens:[…] }
                     → { items:[{item_id, aantal, keuzes[], uitzonderingen[], allergieën[], spreker, zekerheid}] }
   Everything runs on Cloudflare Workers AI (binding "AI" in wrangler.toml): no API key, no other service.
   Audio is never stored. The only log line: path, time, length. */
import { MENU_NAMES } from './menu-names.js';

const MAX_AUDIO_S = 60;              // seconds per request
const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
const RATE_PER_MIN = 60;             // requests per minute (per Worker instance)
const AUDIO_TYPES = { 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav', 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/m4a': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'm4a', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3' };

let win = { start: 0, n: 0 };
export function _resetRate() { win = { start: 0, n: 0 }; }
function rateOK(now) { if (now - win.start >= 60000) win = { start: now, n: 0 }; win.n++; return win.n <= RATE_PER_MIN; }

function originOK(origin, env) {
  if (!origin) return false;
  const list = String(env.ALLOWED_ORIGINS || 'https://kikkemans.github.io,http://localhost,http://127.0.0.1').split(',').map(s => s.trim()).filter(Boolean);
  return list.some(a => origin === a || ((a === 'http://localhost' || a === 'http://127.0.0.1') && (origin === a || origin.startsWith(a + ':'))));
}
function cors(origin, env) {
  const h = { 'Vary': 'Origin' };
  if (originOK(origin, env)) Object.assign(h, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' });
  return h;
}
const json = (obj, status, h) => new Response(JSON.stringify(obj), { status: status || 200, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, h) });

/* length of a WAV file in seconds (the handheld sends 16 kHz mono WAV); other formats: estimated from size */
export function audioSeconds(buf, type) {
  const b = new Uint8Array(buf);
  if (type === 'wav' && b.length > 44 && String.fromCharCode(...b.slice(0, 4)) === 'RIFF') {
    const dv = new DataView(buf);
    let off = 12, rate = 16000, ch = 1, bits = 16, data = b.length - 44;
    while (off + 8 <= b.length) {
      const id = String.fromCharCode(...b.slice(off, off + 4)), size = dv.getUint32(off + 4, true);
      if (id === 'fmt ') { ch = dv.getUint16(off + 10, true); rate = dv.getUint32(off + 12, true); bits = dv.getUint16(off + 22, true); }
      if (id === 'data') { data = Math.min(size, b.length - off - 8); break; }
      off += 8 + size + (size % 2);
    }
    return data / (rate * ch * (bits / 8));
  }
  return b.length / 16000;   // compressed speech is well under 16 kB/s: a safe upper estimate
}

export function menuPrompt(names) {
  let s = 'Restaurant order at the table. Menu: ';
  for (const n of names) { if ((s + n).length > 850) break; s += n + ', '; }
  return s.replace(/, $/, '.');
}

async function transcribe(req, env) {
  const type = AUDIO_TYPES[(req.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase()];
  if (!type) return [415, { error: 'send audio as wav, webm or m4a' }];
  const buf = await req.arrayBuffer();
  if (!buf.byteLength) return [400, { error: 'no audio' }];
  if (buf.byteLength > MAX_AUDIO_BYTES) return [413, { error: 'audio too large' }];
  const secs = audioSeconds(buf, type);
  if (secs > MAX_AUDIO_S) return [413, { error: 'max ' + MAX_AUDIO_S + ' s of audio per request' }];
  const lang = new URL(req.url).searchParams.get('lang');
  const input = { audio: toBase64(buf), task: 'transcribe', vad_filter: true, initial_prompt: menuPrompt(MENU_NAMES) };
  if (lang && /^[a-z]{2}$/.test(lang)) input.language = lang;
  let j;
  try { j = await env.AI.run(env.STT_MODEL || '@cf/openai/whisper-large-v3-turbo', input); }
  catch (e) { return [502, { error: 'speech service failed' }]; }
  const info = (j && j.transcription_info) || {};
  const words = [];
  for (const sg of (j && j.segments) || []) for (const w of sg.words || []) words.push({ word: w.word, start: w.start, end: w.end });
  return [200, { text: (j && j.text || '').trim(), language: info.language || null, duration: info.duration != null ? info.duration : secs, words }, secs];
}

export function toBase64(buf) {
  const b = new Uint8Array(buf); let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}

export const SYSTEM_PROMPT = `Je zet een gesprek aan tafel in een restaurant om in bon-items. Antwoord ALLEEN met JSON:
{"items":[{"item_id":"…","aantal":1,"keuzes":["groep=keuze"],"uitzonderingen":["…"],"allergieën":["…"],"spreker":"gast|kelner","zekerheid":0.0}]}
Regels:
1. Alleen items uit de meegegeven menu-lijst (veld id). Iets dat niet op het menu staat: niet opnemen.
2. Wat de GAST bestelt telt. Als de kelner de bestelling herhaalt (read-back: "dus dat is…", "so that's…"), voeg je NIETS dubbel toe: de herhaling verbetert alleen aantallen of keuzes.
3. "nul", "zero", "0" is nooit een aantal. "Coke Zero" is het item Coca-Cola Zero.
4. Een vraag ("hebben jullie…?", "is the curry spicy?"), iets dat uitverkocht is, of twijfel ("misschien…", "or maybe…") is GEEN bestelling, tenzij de gast daarna duidelijk kiest.
5. Een wijziging ("oh nee, toch…", "actually make that…") vervangt het eerdere item.
6. keuzes: alleen uit het veld choices van dat item, als "groep=id" (bijv. "cook=mrare", "milk=oat").
7. uitzonderingen: alleen wat over het item zelf gaat (zonder ui, saus apart, extra heet). Nooit beleefdheid ("please", "dank je").
8. allergieën: alleen uit de meegegeven allergeen-lijst, als de gast een allergie of dieet noemt.
9. zekerheid tussen 0 en 1. Twijfel je over item of aantal: zekerheid onder 0.6.
10. Geef de VOLLEDIGE bon van het hele gesprek terug, niet alleen het laatste stuk.`;

export function cleanItems(raw, menu, allergens) {
  const ids = new Set((menu || []).map(m => m.id));
  const algs = new Set(allergens || []);
  const out = [];
  for (const x of (raw && Array.isArray(raw.items) ? raw.items : [])) {
    if (!x || !ids.has(x.item_id)) continue;
    const n = Math.round(Number(x.aantal));
    if (!(n >= 1 && n <= 50)) continue;
    const arr = v => Array.isArray(v) ? v.map(String).filter(Boolean).slice(0, 8) : [];
    const z = Number(x.zekerheid);
    out.push({ item_id: x.item_id, aantal: n, keuzes: arr(x.keuzes), uitzonderingen: arr(x.uitzonderingen), 'allergieën': arr(x['allergieën'] || x.allergenen).filter(a => !algs.size || algs.has(a)), spreker: x.spreker === 'kelner' ? 'kelner' : 'gast', zekerheid: isFinite(z) ? Math.max(0, Math.min(1, z)) : 0.5 });
  }
  return out;
}

async function parse(req, env) {
  let body; try { body = await req.json(); } catch (e) { return [400, { error: 'send JSON' }]; }
  const menu = Array.isArray(body.menu) ? body.menu.slice(0, 400) : [];
  if (!menu.length) return [400, { error: 'menu missing' }];
  const tr = typeof body.transcript === 'string' ? body.transcript : (Array.isArray(body.transcript) ? body.transcript.slice(-40).map(t => (t.spreker ? t.spreker + ': ' : '') + String(t.tekst || '')).join('\n') : '');
  if (!tr.trim()) return [200, { items: [] }];
  if (tr.length > 12000) return [413, { error: 'transcript too long' }];
  const user = 'MENU (JSON):\n' + JSON.stringify(menu) + '\n\nALLERGENEN: ' + JSON.stringify(body.allergens || []) + '\n\nGESPREK (spreker is een gok van de app):\n' + tr;
  let j;
  try { j = await env.AI.run(env.PARSE_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast', { temperature: 0, max_tokens: 2048, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content: user }] }); }
  catch (e) { return [502, { error: 'language model failed' }]; }
  const out = j && j.response;
  let raw = null;
  if (out && typeof out === 'object') raw = out;
  else { try { const t = String(out || ''); raw = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) { return [502, { error: 'no JSON from the language model' }]; } }
  return [200, { items: cleanItems(raw, menu, body.allergens) }];
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin');
    const h = cors(origin, env);
    const path = new URL(req.url).pathname;
    if (req.method === 'OPTIONS') return new Response(null, { status: originOK(origin, env) ? 204 : 403, headers: h });
    if (req.method !== 'POST' || !['/transcribe', '/parse'].includes(path)) return json({ error: 'not found' }, 404, h);
    if (origin && !originOK(origin, env)) return json({ error: 'origin not allowed' }, 403, h);
    if (!env.AI) return json({ error: 'Workers AI binding "AI" is missing (see wrangler.toml)' }, 500, h);
    if (!rateOK(Date.now())) return json({ error: 'too many requests, try again in a minute' }, 429, Object.assign({ 'Retry-After': '60' }, h));
    const t0 = Date.now();
    let res;
    try { res = path === '/transcribe' ? await transcribe(req, env) : await parse(req, env); }
    catch (e) { res = [502, { error: 'upstream failed' }]; }
    console.log(JSON.stringify({ path, ms: Date.now() - t0, audio_s: res[2] != null ? Math.round(res[2] * 10) / 10 : undefined, status: res[0] }));
    return json(res[1], res[0], h);
  }
};
