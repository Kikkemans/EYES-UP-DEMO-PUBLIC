/* R2 guided test, end to end on an iPhone-size screen.
   Run: (cd repo && python3 -m http.server 8767) then  node tests/e2e/r2.e2e.cjs [http://localhost:8767] */
const { chromium, devices } = require('playwright');
const assert = require('assert');
const BASE = process.argv[2] || 'http://localhost:8767';
const LINES = { 1: ['Can I have a cappuccino with oat milk?'], 2: ['We would like two Peroni please', 'and the nachos to share'],
  3: ['I will have the bavette steak', 'medium rare please', 'and fries on the side'], 4: ['A glass of Chardonnay', 'oh no make that a Pinot Grigio', 'and a bottle of sparkling water'],
  5: ['I have a nut allergy', 'I would like the tuna tartare', 'sorry the tuna tartare is sold out today', 'OK the gyoza then'] };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 15 Pro'] });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(BASE + '/eyes-up-handheld.html?test=r2'); await p.waitForSelector('#r2 .card');
  assert.match(await p.textContent('#r2'), /Je bent kelner\. Kik is de gast\./);
  assert.match(await p.textContent('#r2'), /Duszczynska/);
  await p.click('[data-r2=start]'); assert.match(await p.textContent('#r2e'), /Vink toestemming/);
  await p.check('#r2c'); await p.fill('#r2n', 'Testkelner'); await p.fill('#r2v', 'Cafe Test'); await p.fill('#r2y', '3'); await p.click('[data-r2=start]');
  for (let n = 1; n <= 5; n++) {
    await p.waitForSelector('[data-r2=go]'); if (n === 5) assert.match(await p.textContent('#r2'), /tuna tartare is vandaag op/);
    await p.click('[data-r2=go]'); await p.waitForTimeout(200);
    const tbl = await p.evaluate(() => window.__eyesUp.state().cur);
    for (const s of LINES[n]) await p.evaluate(([id, s]) => window.__eyesUp.handleVoiceTurn(id, s, 'en', null, Date.now(), null, 2), [tbl, s]);
    await p.click('[data-tab=receipt]'); await p.waitForTimeout(150);
    if (n === 2) await p.locator('#rcScroll .tick.no').first().click();   // a wrong ✗ first, then fixed with ✓
    for (let g = 0; g < 12 && await p.locator('#rcScroll .tick.ok:not(.on)').count(); g++) await p.locator('#rcScroll .tick.ok:not(.on)').first().click();
    await p.click('[data-act=confirm]'); await p.waitForSelector('[data-r2=next],[data-r2=q]', { timeout: 4000 });
    const o = await p.evaluate(() => window.EU_R2._state().orders.at(-1));
    console.log(`order ${n}: ${o.ms} ms · ✓${o.ticks} ✗${o.crosses} · errors ${JSON.stringify(o.errors)}`);
    assert.deepEqual(o.errors, [], 'order ' + n + ' matches its card');
    if (n === 2) assert.equal(o.crosses, 1);
    await p.click(n < 5 ? '[data-r2=next]' : '[data-r2=q]');
  }
  await p.click('[data-r2=finish]'); assert.match(await p.textContent('#r2e'), /Beantwoord alle 10/);
  for (let i = 0; i < 10; i++) await p.click(`[data-r2=sus][data-q="${i}"][data-v="${i % 2 ? 2 : 4}"]`);
  await p.click('[data-r2=use][data-v="4"]'); await p.fill('#r2b', 'Groter lettertype'); await p.click('[data-r2=want][data-v=pilot]'); await p.click('[data-r2=finish]');
  const sum = await p.textContent('#r2t'); console.log(sum);
  assert.match(sum, /SUS 75/); assert.match(sum, /Wil: pilot/);
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('eu-r2-results')));
  assert.equal(saved.length, 1); assert.equal(saved[0].orders.length, 5);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-r2=json]')]); assert.match(dl.suggestedFilename(), /eyes-up-r2-P/);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  const k = await ctx.newPage(); await k.goto(BASE + '/eyes-up-handheld.html?test=r2&rol=kik'); await k.waitForSelector('.kk .c');
  assert.equal(await k.locator('.kk .c').count(), 5);
  const n0 = await ctx.newPage(); await n0.goto(BASE + '/eyes-up-handheld.html'); await n0.waitForTimeout(800); assert.equal(await n0.locator('#r2').count(), 0);
  assert.deepEqual(errs, []); console.log('R2 e2e: all passed'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
