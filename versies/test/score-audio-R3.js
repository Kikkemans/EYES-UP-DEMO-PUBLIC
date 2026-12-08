#!/usr/bin/env node
/* Eyes Up R3 · score a handheld version on the 37 real recordings.
   Usage:
     node score-audio-R3.js <handheld.html> <Antwoordsleutel_37_bestellingen.json> [Testlog.txt] [--verbose]
   - With a test log ("Copy test log" output): uses what the microphone REALLY heard per recording
     (the old speaker guesses W:/G: in the log are thrown away), so it tests hearing errors + who-said-what.
   - Without a test log: uses the clean text of the answer key, without speaker labels (like score.js "auto").
   Scoring is the same as start/engine/score.js: items, missed, extra, options (mods), allergies, perfect. */
const fs = require('fs'), path = require('path');
const loadCore = require('./load-core');
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const verbose = process.argv.includes('--verbose');
const EU = loadCore(path.resolve(args[0]));
const KEY = JSON.parse(fs.readFileSync(args[1], 'utf8'));
const logFile = args[2] || null;

/* ---------- read a test log ---------- */
function readLog(f) {
  const txt = fs.readFileSync(f, 'utf8'); const recs = [];
  for (const block of txt.split(/^=== /m).slice(1)) {
    const m = block.match(/^Recording (\d+) \(table (\d+)\)/); if (!m) continue;
    const heard = (block.split(/^Heard:\s*$/m)[1] || '').split(/^Receipt:/m)[0];
    const segs = heard.split('\n').map(l => l.trim()).filter(Boolean).map(l => l.replace(/^[WG]:\s*/, ''));
    recs.push({ rec: +m[1], segs });
  }
  return recs;
}
/* the log numbering can be one off from the key (recording 6 is empty): match each log recording to the key entry it sounds most like */
const words = s => new Set(String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2));
function overlap(a, b) { const A = words(a), B = words(b); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.max(A.size, B.size); }

const cases = [];
if (logFile) {
  const used = new Set();
  for (const r of readLog(logFile)) {
    const heard = r.segs.join(' ');
    let best = null, bs = -1;
    for (const k of KEY) { if (used.has(k.n)) continue; const s = overlap(heard, k.turns.map(x => x[1]).join(' ')) - Math.abs(k.n - r.rec) * 0.01; if (s > bs) { bs = s; best = k; } }
    if (!best || bs < 0.08) continue; used.add(best.n);
    cases.push({ k: best, segs: r.segs, rec: r.rec });
  }
} else for (const k of KEY) cases.push({ k, segs: k.turns.map(x => x[1].replace(/\[|\]/g, '')), rec: k.n });

const T = { exp: 0, ok: 0, miss: 0, extra: 0, mod: 0, modok: 0, alg: 0, algok: 0, algfalse: 0, perfect: 0, chk: 0 };
const rows = [];
for (const { k, segs, rec } of cases) {
  const t = EU.newTable(String(100 + k.n)); let tm = 1e12;
  for (const s of segs) { const o = { time: tm += 3500, src: 'voice' }; if (EU.processSegment) EU.processSegment(t, s, o); else EU.processTurn(t, s, o); }
  T.chk += (t.checks || []).length;
  const got = {}; for (const l of t.lines) got[l.mid] = (got[l.mid] || 0) + l.qty;
  const exp = {}; for (const b of k.bon) exp[b[1]] = (exp[b[1]] || 0) + b[0];
  let ok = 0, miss = 0, extra = 0;
  for (const id of new Set([...Object.keys(got), ...Object.keys(exp)])) { const e = exp[id] || 0, g = got[id] || 0; ok += Math.min(e, g); miss += Math.max(0, e - g); extra += Math.max(0, g - e); }
  let mod = 0, modok = 0; for (const b of k.bon) { if (!b[2]) continue; mod++; if (t.lines.filter(l => l.mid === b[1]).some(l => (EU.labelText(l) || '').toLowerCase().includes(b[2]))) modok++; }
  const tokset = new Set((t.notes || []).map(n => String(n.a).toLowerCase()).concat(...t.lines.map(l => (l.alg || []).map(x => x.toLowerCase()))));
  for (const l of t.lines) { const lt = (EU.labelText(l) || '').toLowerCase(); if (/\bvegan\b/.test(lt)) tokset.add('vegan'); if (/vegetarian/.test(lt)) tokset.add('vegetarian'); }
  const ea = k.alg || []; let algok = 0; for (const a of ea) if (tokset.has(a)) algok++;
  const falseA = [...tokset].filter(a => !ea.includes(a) && !['vegan', 'vegetarian'].includes(a));
  const e = k.bon.reduce((a, b) => a + b[0], 0);
  T.exp += e; T.ok += ok; T.miss += miss; T.extra += extra; T.mod += mod; T.modok += modok; T.alg += ea.length; T.algok += algok; T.algfalse += falseA.length;
  const perfect = !miss && !extra && modok === mod && algok === ea.length && !falseA.length; if (perfect) T.perfect++;
  if (!perfect || verbose) rows.push(`#${k.n}${logFile ? ' (log ' + rec + ')' : ''} ok ${ok}/${e} miss ${miss} extra ${extra} mods ${modok}/${mod} alg ${algok}/${ea.length}${falseA.length ? ' FALSE-ALG ' + falseA : ''}\n   got: ` + t.lines.map(l => l.qty + '× ' + EU.BYID[l.mid].n + (EU.labelText(l) ? ' (' + EU.labelText(l) + ')' : '')).join(' | ') + ((t.checks || []).length ? '\n   check: ' + t.checks.map(c => EU.BYID[c.line.mid].n).join(' | ') : '') + '\n   exp: ' + k.bon.map(b => b[0] + '× ' + b[3]).join(' | '));
}
if (verbose || process.argv.includes('--fails')) console.log(rows.join('\n'));
console.log(`${path.basename(args[0])} · ${logFile ? 'heard text: ' + path.basename(logFile) : 'clean text, no speaker labels'} · items ${T.ok}/${T.exp} (${(100 * T.ok / T.exp).toFixed(1)}%) · missed ${T.miss} · extra ${T.extra} · options ${T.modok}/${T.mod} · allergies ${T.algok}/${T.alg} · false allergies ${T.algfalse} · perfect ${T.perfect}/${cases.length} · yellow checks ${T.chk}`);
