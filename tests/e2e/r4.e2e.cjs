/* R4 demo, end to end on an iPhone Pro screen, with a fake Eyes Up Cloud (no key, no network).
   Run: (cd repo && python3 -m http.server 8767) then  node tests/e2e/r4.e2e.cjs [http://localhost:8767] */
const { chromium, devices } = require('playwright');
const assert = require('assert');
const BASE = process.argv[2] || 'http://localhost:8767';
const CLOUD = 'https://eyes-up-listen.example.workers.dev';
let ok = 0; const pass = m => { ok++; console.log('ok  ' + m); };

(async () => {
  const b = await chromium.launch();
  /* ---------- desktop: phone frame is the real iPhone Pro size ---------- */
  { const p = await b.newPage({ viewport: { width: 1440, height: 1000 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + '/eyes-up-handheld.html'); await p.waitForTimeout(1000);
    const box = await p.evaluate(() => { const e = document.querySelector('.phone'), s = getComputedStyle(e); return [e.offsetWidth - 2 * parseFloat(s.borderLeftWidth), e.offsetHeight - 2 * parseFloat(s.borderTopWidth)]; });
    assert.deepEqual(box, [402, 874]); pass('phone screen is 402 × 874 (iPhone 16 Pro)');
    const txt = await p.evaluate(() => document.body.innerText);
    assert.ok(!/clocked in|walk-in|Clock in/i.test(txt)); pass('no clock-in / reservation info (Expo)');
    assert.equal(await p.locator('#sttKey').count(), 0); pass('no API key field');
    assert.deepEqual(errs, []); await p.close(); }

  /* ---------- phone ---------- */
  const ctx = await b.newContext({ ...devices['iPhone 15 Pro'] });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const calls = []; let cloudDown = false;
  await ctx.route(CLOUD + '/**', async r => {
    const path = new URL(r.request().url()).pathname; calls.push(path);
    if (cloudDown) return r.abort('connectionrefused');
    if (path === '/transcribe') return r.fulfill({ json: { text: 'Two Peroni and the nachos. I have a peanut allergy, so no nuts please.', words: [] }, headers: { 'Access-Control-Allow-Origin': '*' } });
    const body = JSON.parse(r.request().postData());
    assert.ok(body.menu.length > 50 && body.menu.some(m => m.id === 'peroni')); assert.ok(body.transcript.length >= 1);
    return r.fulfill({ json: { items: [{ item_id: 'peroni', aantal: 2, keuzes: [], uitzonderingen: [], 'allergieën': [], spreker: 'gast', zekerheid: 0.95 },
      { item_id: 'nachos', aantal: 1, keuzes: [], uitzonderingen: [], 'allergieën': [], spreker: 'gast', zekerheid: 0.4 }] }, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await p.goto(BASE + '/eyes-up-handheld.html?cloud=' + encodeURIComponent(CLOUD)); await p.waitForTimeout(800);
  await p.evaluate(() => { const H = window.__eyesUp; H.r2.login('Kik'); H.r2.open('21'); });
  assert.equal(await p.evaluate(() => window.__eyesUp.state().engine), 'cloud'); pass('Eyes Up Cloud is the default engine');

  /* full cloud route: audio → /transcribe → /parse → receipt */
  await p.evaluate(() => { window.__eyesUp.V.mode = 'cloud'; const a = new Float32Array(16000 * 2); for (let i = 0; i < a.length; i++) a[i] = Math.sin(i / 9) * 0.2; window.__eyesUp.submitSegment(a, 0.1, null); });
  await p.waitForFunction(() => { const t = window.__eyesUp.state().tables['21']; return t && t.lines.some(l => l.mid === 'nachos'); }, null, { timeout: 8000 });
  assert.deepEqual(calls.slice(0, 2), ['/transcribe', '/parse']); pass('audio goes /transcribe → /parse');
  const t = await p.evaluate(() => { const t = window.__eyesUp.state().tables['21']; return { lines: t.lines.map(l => [l.mid, l.qty, !!l.low, l.src]), notes: t.notes.map(n => n.a) }; });
  assert.deepEqual(t.lines.map(x => x.slice(0, 2)), [['peroni', 2], ['nachos', 1]]); pass('AI items on the receipt');
  assert.ok(t.lines.find(x => x[0] === 'nachos')[2]); pass('low certainty is marked');
  assert.ok(t.notes.includes('peanuts') || t.notes.includes('nuts'), JSON.stringify(t.notes)); pass('allergy safety net adds the allergy the AI missed: ' + t.notes.join(','));
  await p.click('[data-tab=receipt]'); await p.waitForTimeout(200);
  assert.equal(await p.locator('#rcScroll .line.low').count(), 1); pass('orange "check" line');
  assert.equal(await p.locator('#rcScroll .tick.ok').count(), 2); pass('✓/✗ per heard item');
  /* test log */
  const log = await p.evaluate(() => window.__eyesUp.V.tlog.at(-1));
  assert.equal(log.src, 'cloud'); assert.ok(log.ai && log.receipt && log.raw && log.ms_parse != null); pass('test log: source, raw text, AI JSON, receipt, time');

  /* hold a receipt line → edit sheet */
  const line = p.locator('#rcScroll .line .ln-name').first(); const bb = await line.boundingBox();
  await p.mouse.move(bb.x + 10, bb.y + 5); await p.mouse.down(); await p.waitForTimeout(650); await p.mouse.up(); await p.waitForTimeout(200);
  assert.equal(await p.evaluate(() => window.__eyesUp.ui.sheet && window.__eyesUp.ui.sheet.kind), 'edit'); pass('hold on a receipt line opens Edit');
  await p.evaluate(() => { window.__eyesUp.ui.sheet = null; window.__eyesUp.render(); });

  /* manual order: no check-mode switch, no ✓/✗ */
  await p.evaluate(() => { const H = window.__eyesUp; H.r2.open('22'); const t = H.state().tables['22']; t.lines.push(H.EU.newLine(H.EU.BYID.cola, 1, 'manual')); H.render(); });
  await p.click('[data-tab=receipt]'); await p.waitForTimeout(150);
  assert.equal(await p.locator('#rcScroll .tick').count(), 0); assert.equal(await p.locator('#rcScroll [data-act=check-mode]').count(), 0); pass('manual order: no ✓/✗ and no item-by-item switch');

  /* cloud down → automatic fallback with a message */
  cloudDown = true; await p.evaluate(() => { window.__eyesUp.r2.open('23'); window.__eyesUp.V.mode = 'cloud'; });
  await p.evaluate(() => { const a = new Float32Array(16000); window.__eyesUp.submitSegment(a.map((_, i) => Math.sin(i / 7) * .2), 0.1, null); });
  await p.waitForFunction(() => /No connection to Eyes Up Cloud/.test(document.body.innerText), null, { timeout: 8000 });
  assert.ok(await p.evaluate(() => !!window.__eyesUp.V.cloudDown)); pass('no cloud → fallback + message');

  assert.deepEqual(errs, []); pass('no page errors');
  console.log(ok + ' R4 e2e checks passed'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
