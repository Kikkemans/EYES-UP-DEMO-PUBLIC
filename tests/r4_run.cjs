#!/usr/bin/env node
/* Eyes Up · Feasibility R4 · the 37 recordings through Eyes Up Cloud, scored like R3.

   Usage (from the repo folder):
     node tests/r4_run.cjs --worker https://eyes-up-listen.<you>.workers.dev --audio "<folder with the 37 recordings>"
     node tests/r4_run.cjs --worker https://… --text      only the language model: the clean text of the answer key (no audio)
     node tests/r4_run.cjs --mock                          self-test of this script, no Worker, no network
   Options: --key <answer key json>  (default tests/r3/Antwoordsleutel_37_bestellingen.json)
            --out <folder>           (default "Testing/2. Feasibility/Ronde 4")
            --only 1,5,10            (only these orders)

   Recordings: one file per order, the order number in the file name ("01.m4a", "Bestelling 1.wav", "opname_1.webm"…).
   File names without the order number ("Villa Park 10.m4a")? Add --match: every recording is written out first and
   then matched to the answer-key order it sounds most like (same word-overlap method as score-audio-R3.js).
   Longer than 55 s: cut into 55 s pieces with ffmpeg (needed on this computer), because the Worker takes max 60 s per request.
   The receipt is made exactly like the app does it (same menu list, same AI → receipt step, same allergy safety net).
   Scoring = R3 (score.js): items, missed, too many, choices, allergies, false allergies, fully correct orders.
   Output: two NEW files per run (time in the name, nothing is ever overwritten): .md report + .json with everything. */
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const WORKER = arg('worker', null), AUDIO = arg('audio', null), TEXT = !!arg('text', false), MOCK = !!arg('mock', false);
const KEYF = arg('key', path.join(__dirname, 'r3', 'Antwoordsleutel_37_bestellingen.json'));
const OUT = arg('out', path.join(ROOT, 'Testing', '2. Feasibility', 'Ronde 4'));
const MATCH = !!arg('match', false);
const ONLY = arg('only', null) ? String(arg('only')).split(',').map(Number) : null;
const R3 = { items_ok: 81, items_exp: 114, label: 'R3 (37 recordings, live in the restaurant): 81/114 items = 71%' };
const OPEN_Q = { 10: 'test 10: Peroni (in the key? the guest may have said it, the answer key is not sure)', 13: 'test 13: curry (curry mussels or a curry dish: the key is not sure)' };
if (!MOCK && !WORKER) { console.error('Give --worker <url> (or --mock for a self-test). See the comment at the top.'); process.exit(1); }
if (!MOCK && !TEXT && !AUDIO) { console.error('Give --audio <folder> or --text.'); process.exit(1); }

/* ---------- the app's own code: core + menu list + AI→receipt + allergy net ---------- */
const HTML = fs.readFileSync(path.join(ROOT, 'eyes-up-handheld.html'), 'utf8');
const EU = require('./r3/load-core')(path.join(ROOT, 'eyes-up-handheld.html'));
const cut = (a, b) => { const i = HTML.indexOf(a), j = HTML.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found in the app: ' + a); return HTML.slice(i, j); };
const appSrc = cut('let MENU_JSON=null;', '/* read the conversation again') + cut('function applyCloud(', '/* R4 allergy safety net') + cut('const ALG_NET=', '/* browser speech');
const ctx = { EU, MENU: EU.MENU, OPT: EU.OPT, BYID: EU.BYID, A_LABEL: EU.A_LABEL, ui: { ticked: new Set(), rejected: new Set() }, state: { shift: { caught: { allergy: 0 } } }, logEv() {}, toast() {}, console };
vm.createContext(ctx); vm.runInContext(appSrc + '\nthis.menuJSON=menuJSON;this.applyCloud=applyCloud;this.allergyNet=allergyNet;', ctx);
const ALLERGENS = Object.keys(EU.A_LABEL);

/* ---------- Worker calls ---------- */
async function post(p, body, type) {
  const t0 = Date.now();
  const r = await fetch(WORKER.replace(/\/$/, '') + p, { method: 'POST', headers: { 'Content-Type': type }, body });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(p + ' ' + r.status + ' ' + (j.error || ''));
  return [j, Date.now() - t0];
}
const MIME = { '.wav': 'audio/wav', '.webm': 'audio/webm', '.m4a': 'audio/mp4', '.mp4': 'audio/mp4', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.aac': 'audio/aac' };
function pieces(file) {   // ≤55 s pieces as 16 kHz mono wav (ffmpeg), or the file itself when ffmpeg is missing
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'r4-'));
  try { cp.execFileSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-ac', '1', '-ar', '16000', '-f', 'segment', '-segment_time', '55', path.join(tmp, 'p%03d.wav')]); }
  catch (e) { return [[fs.readFileSync(file), MIME[path.extname(file).toLowerCase()] || 'audio/mp4']]; }
  const out = fs.readdirSync(tmp).sort().map(f => [fs.readFileSync(path.join(tmp, f)), 'audio/wav']);
  fs.rmSync(tmp, { recursive: true, force: true }); return out;
}
function findAudio(n) {
  const files = fs.readdirSync(AUDIO).filter(f => MIME[path.extname(f).toLowerCase()]);
  return files.map(f => path.join(AUDIO, f)).find(f => { const m = path.basename(f).match(/\d+/g); return m && m.map(Number).includes(n) && Number(m[m.length - 1]) === n || (m && m.length === 1 && Number(m[0]) === n); });
}

const words = s => new Set(String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2));
function overlap(a, b) { const A = words(a), B = words(b); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.max(A.size, B.size); }
async function hear(f) { let ms = 0; const parts = []; for (const [buf, type] of pieces(f)) { const [j, t] = await post('/transcribe', buf, type); parts.push(j.text || ''); ms += t; } return [parts.join(' ').trim(), ms]; }
async function matchAll(KEY) {   // write out every recording, then pair recordings and orders, best match first
  const files = fs.readdirSync(AUDIO).filter(f => MIME[path.extname(f).toLowerCase()]).sort();
  const heard = [];
  for (const f of files) { try { const [text, ms] = await hear(path.join(AUDIO, f)); heard.push({ file: f, text, ms }); process.stdout.write('heard ' + f + '\n'); } catch (e) { heard.push({ file: f, text: '', ms: 0, error: String(e.message || e) }); process.stdout.write('ERROR ' + f + ' ' + e.message + '\n'); } }
  const pairs = [];
  for (const h of heard) for (const k of KEY) pairs.push([overlap(h.text, k.turns.map(x => x[1]).join(' ')), h, k]);
  pairs.sort((a, b) => b[0] - a[0]);
  const byN = {}, usedF = new Set();
  for (const [sc, h, k] of pairs) { if (sc < 0.08 || byN[k.n] || usedF.has(h.file)) continue; byN[k.n] = Object.assign({ match: Math.round(sc * 100) / 100 }, h); usedF.add(h.file); }
  return { byN, unmatched: heard.filter(h => !usedF.has(h.file)) };
}

/* ---------- scoring, as score.js (R3) ---------- */
function scoreOne(k, t) {
  const exp = {}; for (const b of k.bon) exp[b[1]] = (exp[b[1]] || 0) + b[0];
  const got = {}; for (const l of t.lines) got[l.mid] = (got[l.mid] || 0) + l.qty;
  let ok = 0, miss = 0, extra = 0;
  for (const id of Object.keys(exp)) { const g = got[id] || 0; ok += Math.min(g, exp[id]); miss += Math.max(0, exp[id] - g); }
  for (const id of Object.keys(got)) extra += Math.max(0, got[id] - (exp[id] || 0));
  let mod = 0, modok = 0; for (const b of k.bon) { if (!b[2]) continue; mod++; if (t.lines.filter(l => l.mid === b[1]).some(l => (EU.labelText(l) || '').toLowerCase().includes(b[2]))) modok++; }
  const tok = new Set((t.notes || []).map(n => String(n.a).toLowerCase()).concat(...t.lines.map(l => (l.alg || []).map(x => x.toLowerCase()))));
  for (const l of t.lines) { const lt = (EU.labelText(l) || '').toLowerCase(); if (/\bvegan\b/.test(lt)) tok.add('vegan'); if (/vegetarian/.test(lt)) tok.add('vegetarian'); }
  const ea = k.alg || []; const algok = ea.filter(a => tok.has(a)).length; const falseA = [...tok].filter(a => !ea.includes(a) && ALLERGENS.includes(a));
  const e = k.bon.reduce((a, b) => a + b[0], 0);
  return { exp: e, ok, miss, extra, mod, modok, alg: ea.length, algok, falseA, perfect: !miss && !extra && modok === mod && algok === ea.length && !falseA.length };
}

(async () => {
  const KEY = JSON.parse(fs.readFileSync(KEYF, 'utf8')).filter(k => !ONLY || ONLY.includes(k.n));
  const mode = MOCK ? 'mock' : TEXT ? 'text' : 'audio';
  const rows = [];
  const M0 = mode === 'audio' && MATCH ? await matchAll(KEY) : null;
  for (const k of KEY) {
    const row = { n: k.n, mode, error: null };
    try {
      let text;
      if (M0) {
        const h = M0.byN[k.n]; if (!h) throw new Error('no recording matched this order');
        if (h.error) throw new Error(h.error);
        row.file = h.file; row.match = h.match; row.ms_transcribe = h.ms; text = h.text;
      } else if (mode === 'audio') {
        const f = findAudio(k.n); if (!f) throw new Error('no recording found for order ' + k.n);
        row.file = path.basename(f); row.ms_transcribe = 0; const parts = [];
        for (const [buf, type] of pieces(f)) { const [j, ms] = await post('/transcribe', buf, type); parts.push(j.text || ''); row.ms_transcribe += ms; }
        text = parts.join(' ').trim();
      } else text = k.turns.map(x => x[1].replace(/\[|\]/g, '')).join(' ');
      row.raw = text;
      let items, ms = 0;
      if (mode === 'mock') items = k.bon.map(b => ({ item_id: b[1], aantal: b[0], keuzes: [], uitzonderingen: b[2] ? [b[2]] : [], 'allergieën': [], spreker: 'gast', zekerheid: 0.9 }));
      else[{ items }, ms] = await post('/parse', JSON.stringify({ transcript: text, menu: ctx.menuJSON(), allergens: ALLERGENS }), 'application/json').then(([j, m]) => [j, m]);
      row.ms_parse = ms; row.ai = items;
      const t = { id: 'R4-' + k.n, lines: [], notes: [], turns: [] };
      ctx.applyCloud(t, items || []); row.net = ctx.allergyNet(t, text);
      row.receipt = t.lines.map(l => l.qty + '× ' + EU.BYID[l.mid].n + (EU.labelText(l) ? ' (' + EU.labelText(l) + ')' : '') + (l.low ? ' [check]' : '')).concat(t.notes.map(n => 'ALLERGY ' + n.a + (n.net ? ' (safety net)' : '')));
      row.score = scoreOne(k, t);
    } catch (e) { row.error = String(e.message || e); row.score = scoreOne(k, { lines: [], notes: [] }); }
    rows.push(row);
    process.stdout.write(`#${k.n} ${row.error ? 'ERROR ' + row.error : row.score.ok + '/' + row.score.exp + (row.score.perfect ? ' ✓' : '')}\n`);
  }
  const main = rows.filter(r => !OPEN_Q[r.n]), open = rows.filter(r => OPEN_Q[r.n]);
  const sum = rs => rs.reduce((T, r) => { const s = r.score; T.exp += s.exp; T.ok += s.ok; T.miss += s.miss; T.extra += s.extra; T.mod += s.mod; T.modok += s.modok; T.alg += s.alg; T.algok += s.algok; T.falseA += s.falseA.length; T.perfect += s.perfect ? 1 : 0; T.n++; return T; }, { n: 0, exp: 0, ok: 0, miss: 0, extra: 0, mod: 0, modok: 0, alg: 0, algok: 0, falseA: 0, perfect: 0 });
  const A = sum(rows), M = sum(main), pct = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : '–';
  const ms = rows.filter(r => r.ms_parse != null); const avg = k => ms.length ? Math.round(ms.reduce((s, r) => s + (r[k] || 0), 0) / ms.length) : null;

  fs.mkdirSync(OUT, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  let base = path.join(OUT, `R4_cloud_${mode}_${stamp}`); for (let i = 2; fs.existsSync(base + '.md') || fs.existsSync(base + '.json'); i++) base = path.join(OUT, `R4_cloud_${mode}_${stamp}_${i}`);
  const md = [`# Feasibility R4 · Eyes Up Cloud · ${mode}`, '', `Run: ${new Date().toISOString()} · Worker: ${MOCK ? 'none (mock)' : WORKER} · orders: ${rows.length}`, mode === 'text' ? '\n> Text mode: the clean text of the answer key, so this only tests the language model, not hearing.' : '', mode === 'mock' ? '\n> MOCK: self-test of the script with the answer key as AI answer. These numbers say nothing about the cloud.' : '', '',
    '| | R3 | R4 (all) | R4 (without test 10 + 13) |', '|---|---|---|---|',
    `| Items right | ${R3.items_ok}/${R3.items_exp} (71%) | ${A.ok}/${A.exp} (${pct(A.ok, A.exp)}) | ${M.ok}/${M.exp} (${pct(M.ok, M.exp)}) |`,
    `| Missed | | ${A.miss} | ${M.miss} |`, `| Too many | | ${A.extra} | ${M.extra} |`,
    `| Choices right | | ${A.modok}/${A.mod} | ${M.modok}/${M.mod} |`, `| Allergies caught | | ${A.algok}/${A.alg} | ${M.algok}/${M.alg} |`, `| False allergies | | ${A.falseA} | ${M.falseA} |`,
    `| Fully correct orders | | ${A.perfect}/${A.n} | ${M.perfect}/${M.n} |`, '',
    `Average time per order: transcribe ${avg('ms_transcribe') ?? '–'} ms · read (AI) ${avg('ms_parse') ?? '–'} ms`, '', `R3 reference: ${R3.label}.`, '',
    '## Open questions in the answer key (reported apart)', ...open.map(r => `- ${OPEN_Q[r.n]} → R4 got: ${r.receipt ? r.receipt.join(' | ') : r.error}`), '',
    ...(M0 ? ['## Matching (--match)', 'Recordings were paired with orders by word overlap with the answer key. Unmatched recordings: ' + (M0.unmatched.map(h => h.file + (h.text ? ' (heard: ' + h.text.slice(0, 120) + ')' : '')).join('; ') || 'none') + '.', ''] : []),
    '## Per order', ...rows.map(r => `### #${r.n}${r.file ? ' · ' + r.file : ''}${r.match != null ? ' (match ' + r.match + ')' : ''}${r.score.perfect ? ' ✓' : ''}\n- score: ${r.score.ok}/${r.score.exp} · missed ${r.score.miss} · too many ${r.score.extra} · choices ${r.score.modok}/${r.score.mod} · allergies ${r.score.algok}/${r.score.alg}${r.score.falseA.length ? ' · FALSE ' + r.score.falseA : ''}${r.error ? '\n- ERROR: ' + r.error : ''}\n- heard: ${r.raw || '–'}\n- receipt: ${(r.receipt || []).join(' | ')}\n- key: ${KEY.find(k => k.n === r.n).bon.map(b => b[0] + '× ' + b[3]).join(' | ')}`)].join('\n');
  fs.writeFileSync(base + '.md', md, { flag: 'wx' });
  fs.writeFileSync(base + '.json', JSON.stringify({ mode, worker: MOCK ? null : WORKER, time: new Date().toISOString(), r3: R3, all: A, without_open_questions: M, open_questions: OPEN_Q, rows }, null, 2), { flag: 'wx' });
  console.log(`\nItems ${A.ok}/${A.exp} (${pct(A.ok, A.exp)}) · without 10+13: ${M.ok}/${M.exp} (${pct(M.ok, M.exp)}) · fully correct ${A.perfect}/${A.n} · R3 was 81/114 (71%)\nWritten: ${base}.md + .json`);
})().catch(e => { console.error(e); process.exit(1); });
