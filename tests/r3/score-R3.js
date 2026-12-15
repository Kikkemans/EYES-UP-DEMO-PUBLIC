#!/usr/bin/env node
/* Eyes Up R3 · scores a handheld version on the text test set.
   Usage: node score-R3.js <handheld.html> [--verbose] [--json out.json]
   - Items: for every conversation, how many of the expected items (with quantity) ended up on the receipt,
     and how many wrong extras were added.
   - Perfect: a conversation counts as perfect when the receipt is exactly right, the allergies are right,
     the expected options are there and no waiter text ended up in a note.
   - Scenarios: the 12 demo scenarios of the page, run turn by turn, as a check that nothing that worked before broke. */
const fs = require('fs'), path = require('path');
const loadCore = require('./load-core');
const args = process.argv.slice(2);
const file = path.resolve(args.find(a => !a.startsWith('--')) || path.join(__dirname, '..', '..', 'eyes-up-handheld.html'));
const verbose = args.includes('--verbose');
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const EU = loadCore(file);
const set = JSON.parse(fs.readFileSync(path.join(__dirname, 'testset-R3.json'), 'utf8'));

/* what is on the receipt: draft lines that are not waiting as a yellow "check" tile */
const onReceipt = t => t.lines.filter(l => !l.chk);
function runConv(c) {
  const t = EU.newTable('T' + c.id);
  let time = Date.UTC(2026, 11, 8, 19, 0, 0);
  for (const s0 of c.segs) {
    const s = typeof s0 === 'string' ? { text: s0 } : s0;
    time += s.dt != null ? s.dt : 4000;
    const o = { src: 'voice', time, rms: s.rms == null ? null : s.rms };
    if (EU.processSegment) EU.processSegment(t, s.text, o);
    else EU.processTurn(t, s.text, o);
  }
  return t;
}
function check(c, t) {
  const got = {};
  for (const l of onReceipt(t)) got[l.mid] = (got[l.mid] || 0) + l.qty;
  const exp = c.expect.items || {};
  let need = 0, hit = 0, extra = 0;
  for (const [id, q] of Object.entries(exp)) { need += q; hit += Math.min(q, got[id] || 0); }
  for (const [id, q] of Object.entries(got)) extra += Math.max(0, q - (exp[id] || 0));
  const problems = [];
  if (hit < need || extra) problems.push('receipt ' + JSON.stringify(got) + ' expected ' + JSON.stringify(exp));
  const alg = EU.tableAllergies(t).slice().sort();
  const expAlg = (c.expect.alg || []).slice().sort();
  if (c.expect.alg && JSON.stringify(expAlg.filter(a => !alg.includes(a))) !== '[]') problems.push('allergies ' + JSON.stringify(alg) + ' expected ' + JSON.stringify(expAlg));
  if (c.expect.noNote) { const n = onReceipt(t).filter(l => l.note); if (n.length) problems.push('note filled: ' + n.map(l => '“' + l.note + '”').join(', ')); }
  for (const [id, mods] of Object.entries(c.expect.mods || {})) {
    const l = onReceipt(t).find(x => x.mid === id);
    for (const m of mods) {
      const ok = l && (m.startsWith('opt:') ? l.opts[m.slice(4).split('=')[0]] === m.split('=')[1] : l.mods.some(x => x.l === m));
      if (!ok) problems.push(id + ' misses ' + m + (l ? ' (has ' + JSON.stringify(l.opts) + ' ' + l.mods.map(x => x.l).join(', ') + ')' : ''));
    }
  }
  return { need, hit, extra, perfect: problems.length === 0, problems, got };
}

/* the page's own demo scenarios (copied from the HTML, so the check always matches the version under test) */
function scenarios() {
  const html = fs.readFileSync(file, 'utf8');
  const m = html.match(/const SCN=(\[[\s\S]*?\n\]);/);
  if (!m) return [];
  const SCN = Function('return ' + m[1])();
  return SCN.map(sc => {
    const t = EU.newTable('S');
    for (const tr of sc.turns) EU.processTurn(t, tr[2], { spk: tr[0], lang: tr[1], src: 'demo', time: Date.now() });
    return { title: sc.title, receipt: onReceipt(t).map(l => l.qty + '× ' + EU.BYID[l.mid].n + (EU.labelText(l) ? ' (' + EU.labelText(l) + ')' : '') + (l.note ? ' “' + l.note + '”' : '')).sort(), allergies: EU.tableAllergies(t).sort() };
  });
}

let need = 0, hit = 0, extra = 0, perfect = 0;
const byType = {};
const rows = [];
for (const c of set.conversations) {
  const t = runConv(c); const r = check(c, t);
  need += r.need; hit += r.hit; extra += r.extra; if (r.perfect) perfect++;
  const k = c.id[0]; byType[k] = byType[k] || { n: 0, perfect: 0 }; byType[k].n++; if (r.perfect) byType[k].perfect++;
  rows.push({ id: c.id, type: c.type, perfect: r.perfect, problems: r.problems });
  if (verbose || !r.perfect) console.log((r.perfect ? '  ok   ' : '  FAIL ') + c.id + ' · ' + c.type + (r.perfect ? '' : '\n         ' + r.problems.join('\n         ')));
}
const n = set.conversations.length;
const pct = x => (100 * x).toFixed(0) + '%';
console.log('\n' + path.basename(file));
console.log('Items right:      ' + hit + ' / ' + need + '  (' + pct(hit / need) + ')');
console.log('Wrong extras:     ' + extra);
console.log('Perfect orders:   ' + perfect + ' / ' + n + '  (' + pct(perfect / n) + ')');
console.log('Per group:        ' + Object.entries(byType).map(([k, v]) => k + ' ' + v.perfect + '/' + v.n).join(' · '));
const sc = scenarios();
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ file: path.basename(file), need, hit, extra, perfect, n, rows, scenarios: sc }, null, 1));
module.exports = { scenarios };
