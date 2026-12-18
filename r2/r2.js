/* Eyes Up · Desirability R2 · "Test met Kik"
   Only active with ?test=r2 in the address. ?test=r2&rol=kik shows Kik's role-play cards (second screen / print).
   Kik fills in his own WhatsApp number below (country code, digits only, e.g. 316…). Never put it in an issue or a chat. */
const R2_WA_NR = '';

(function () {
  'use strict';
  const Q = new URLSearchParams(location.search);
  if (Q.get('test') !== 'r2') return;
  const KIK = Q.get('rol') === 'kik';
  const LS = 'eu-r2-results';

  /* ---------- the 5 role-play cards (easy → hard), only dishes from the menu ---------- */
  const CARDS = [
    { n: 1, title: { nl: 'Eén drankje', en: 'One drink' }, table: '11',
      say: { nl: ['“Mag ik een cappuccino met havermelk?”'], en: ['“Can I have a cappuccino with oat milk?”'] },
      waiter: null,
      expect: [{ mid: 'cappuccino', qty: 1, opts: { milk: 'oat' } }] },
    { n: 2, title: { nl: 'Tafel van 2', en: 'Table for two' }, table: '12',
      say: { nl: ['“Wij willen graag twee Peroni.”', '“En de nachos, om te delen.”'], en: ['“We’d like two Peroni, please.”', '“And the nachos to share.”'] },
      waiter: null,
      expect: [{ mid: 'peroni', qty: 2 }, { mid: 'nachos', qty: 1 }] },
    { n: 3, title: { nl: 'Keuzes', en: 'Choices' }, table: '13',
      say: { nl: ['“Ik neem de bavette.”', 'Kelner vraagt hoe → “Medium rare graag.”', '“En friet erbij.”'], en: ['“I’ll have the bavette steak.”', 'Waiter asks how → “Medium rare, please.”', '“And fries on the side.”'] },
      waiter: null,
      expect: [{ mid: 'bavette', qty: 1, opts: { cook: 'mrare' } }, { mid: 'fries', qty: 1 }] },
    { n: 4, title: { nl: 'Wijziging halverwege', en: 'Change of mind' }, table: '14',
      say: { nl: ['“Een glas Chardonnay…”', '“…oh nee, toch maar een Pinot Grigio.”', '“En een fles bruiswater.”'], en: ['“A glass of Chardonnay…”', '“…oh no, make that a Pinot Grigio.”', '“And a bottle of sparkling water.”'] },
      waiter: null,
      expect: [{ mid: 'pinot_grigio_g', qty: 1 }, { mid: 'water', qty: 1, opts: { water: 'sparkling' } }] },
    { n: 5, title: { nl: 'Allergie + uitverkocht', en: 'Allergy + sold out' }, table: '15',
      say: { nl: ['“Ik heb een notenallergie.”', '“Ik wil graag de tuna tartare.”', 'Kelner: die is op → “Oké, dan de gyoza.”'], en: ['“I have a nut allergy.”', '“I’d like the tuna tartare.”', 'Waiter: it’s sold out → “OK, the gyoza then.”'] },
      waiter: { nl: 'Let op: de tuna tartare is vandaag op.', en: 'Note: the tuna tartare is sold out today.' },
      expect: [{ mid: 'gyoza', qty: 1 }], alg: ['nuts'], notAllowed: ['tuna_tartare'] }
  ];

  const SUS = {
    nl: ['Ik denk dat ik deze app vaak zou willen gebruiken.', 'Ik vond de app onnodig ingewikkeld.', 'Ik vond de app makkelijk te gebruiken.', 'Ik denk dat ik hulp van iemand nodig heb om deze app te kunnen gebruiken.', 'Ik vond dat de verschillende functies goed samenwerken.', 'Ik vond dat er te veel tegenstrijdigheden in de app zaten.', 'Ik denk dat de meeste mensen heel snel leren werken met deze app.', 'Ik vond de app erg omslachtig om te gebruiken.', 'Ik voelde me erg zeker bij het gebruik van de app.', 'Ik moest veel leren voordat ik met deze app aan de slag kon.'],
    en: ['I think that I would like to use this app frequently.', 'I found the app unnecessarily complex.', 'I thought the app was easy to use.', 'I think that I would need the support of a technical person to be able to use this app.', 'I found the various functions in this app were well integrated.', 'I thought there was too much inconsistency in this app.', 'I would imagine that most people would learn to use this app very quickly.', 'I found the app very cumbersome to use.', 'I felt very confident using the app.', 'I needed to learn a lot of things before I could get going with this app.']
  };

  const TX = {
    nl: {
      title: 'Test met Kik', lang: 'English',
      intro: ['Je bent kelner. Kik is de gast.', 'Druk 1× om te luisteren, neem de bestelling op zoals altijd, check met ✓ of ✗ en verstuur.', 'We doen 5 bestellingen.', 'Er is geen goed of fout: we testen de app, niet jou.'],
      consentH: 'Toestemming', consent: ['Ik ben 18 jaar of ouder.', 'Ik doe vrijwillig mee en mag altijd stoppen, zonder reden.', 'Mijn antwoorden worden anoniem gebruikt voor een schoolonderzoek (Hotelschool The Hague).', 'Vragen of klachten: A. Duszczynska (begeleider), a.duszczynska@hotelschool.nl.'],
      agree: 'Ik ga akkoord', name: 'Voornaam', venue: 'Zaak waar je werkt', years: 'Jaren ervaring in de bediening', start: 'Start de test', need: 'Vink toestemming aan en vul de drie velden in.',
      order: 'Bestelling', of: 'van', table: 'Tafel', go: 'Start bestelling', kikSays: 'Kik is de gast en bestelt. Jij neemt op zoals altijd.', running: 'Bezig', sentOk: 'Verstuurd', next: 'Volgende bestelling', toQ: 'Naar de vragenlijst', stop: 'Stoppen',
      stopQ: 'Wil je stoppen? Dat mag altijd. Wat je tot nu toe deed wordt bewaard zonder vragenlijst.',
      qH: 'Vragenlijst', susH: 'Hoe eens ben je het? 1 = helemaal oneens · 5 = helemaal eens',
      use: 'Zou je dit in je eigen dienst gebruiken? (1 = zeker niet · 5 = zeker wel)', better: 'Wat moet beter?', want: 'Wat wil je?', wantO: ['Ik wil een pilot', 'Ik wil op de hoogte blijven', 'Nee, dank je'],
      done: 'Klaar', thanks: 'Dank je wel! Geef de telefoon terug aan Kik.', copy: 'Kopieer', wa: 'WhatsApp naar Kik', json: 'Download JSON', again: 'Volgende deelnemer', copied: 'Gekopieerd', all: 'Alle deelnemers op deze telefoon', fill: 'Beantwoord alle 10 vragen en de gebruik-vraag.'
    },
    en: {
      title: 'Test with Kik', lang: 'Nederlands',
      intro: ['You are the waiter. Kik is the guest.', 'Tap once to listen, take the order as you always do, check with ✓ or ✗ and send.', 'We do 5 orders.', 'There is no right or wrong: we are testing the app, not you.'],
      consentH: 'Consent', consent: ['I am 18 or older.', 'I take part voluntarily and may stop at any time, without a reason.', 'My answers are used anonymously for a school research project (Hotelschool The Hague).', 'Questions or complaints: A. Duszczynska (supervisor), a.duszczynska@hotelschool.nl.'],
      agree: 'I agree', name: 'First name', venue: 'Venue where you work', years: 'Years of experience serving', start: 'Start the test', need: 'Tick consent and fill in the three fields.',
      order: 'Order', of: 'of', table: 'Table', go: 'Start order', kikSays: 'Kik is the guest and orders. Take the order as you always do.', running: 'Running', sentOk: 'Sent', next: 'Next order', toQ: 'To the questions', stop: 'Stop',
      stopQ: 'Do you want to stop? That is always fine. What you did so far is kept, without the questions.',
      qH: 'Questions', susH: 'How much do you agree? 1 = strongly disagree · 5 = strongly agree',
      use: 'Would you use this in your own shift? (1 = surely not · 5 = surely yes)', better: 'What should be better?', want: 'What would you like?', wantO: ['I want a pilot', 'Keep me posted', 'No, thank you'],
      done: 'Done', thanks: 'Thank you! Please hand the phone back to Kik.', copy: 'Copy', wa: 'WhatsApp to Kik', json: 'Download JSON', again: 'Next participant', copied: 'Copied', all: 'All participants on this phone', fill: 'Answer all 10 questions and the use question.'
    }
  };

  /* ---------- scoring an order against its card ---------- */
  function score(card, lines, notes) {
    const got = {};
    for (const l of lines) { const k = l.mid; got[k] = got[k] || { qty: 0, opts: {}, alg: [] }; got[k].qty += l.qty; Object.assign(got[k].opts, l.opts || {}); got[k].alg.push(...(l.alg || [])); }
    const errors = [];
    for (const e of card.expect) {
      const g = got[e.mid];
      if (!g) { errors.push('missing ' + e.mid); continue; }
      if (g.qty !== e.qty) errors.push('qty ' + e.mid + ' ' + g.qty + '≠' + e.qty);
      for (const [o, v] of Object.entries(e.opts || {})) if (g.opts[o] !== v) errors.push('choice ' + e.mid + ' ' + o + '=' + (g.opts[o] || '—') + '≠' + v);
    }
    for (const k of Object.keys(got)) if (!card.expect.some(e => e.mid === k)) errors.push((card.notAllowed || []).includes(k) ? 'sold-out item sent ' + k : 'extra ' + k);
    for (const a of card.alg || []) if (!(notes || []).includes(a) && !Object.values(got).some(g => g.alg.includes(a))) errors.push('allergy missing ' + a);
    return errors;
  }

  /* ---------- state ---------- */
  let lang = localStorage.getItem('eu-r2-lang') || 'nl';
  let S = null;  // current participant
  const t = () => TX[lang];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function fresh() { return { id: 'P' + Date.now().toString(36), started: new Date().toISOString(), lang, name: '', venue: '', years: '', consent: false, orders: [], cur: null, sus: Array(10).fill(null), use: null, better: '', want: '', stopped: false, finished: null }; }

  /* ---------- styles ---------- */
  const css = document.createElement('style');
  css.textContent = `
  #r2{position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,32,.55);display:flex;align-items:center;justify-content:center;font:16px/1.45 -apple-system,system-ui,sans-serif;color:#14202B}
  #r2.off{display:none}
  #r2 .card{background:#fff;border-radius:20px;max-width:440px;width:calc(100% - 24px);max-height:calc(100% - 24px);overflow:auto;padding:22px 20px;box-shadow:0 20px 60px rgba(0,0,0,.3)}
  #r2 h2{margin:0 0 10px;font-size:22px}#r2 h3{margin:18px 0 6px;font-size:16px}
  #r2 p{margin:6px 0}#r2 ul{margin:6px 0;padding-left:20px}
  #r2 .top{display:flex;justify-content:space-between;align-items:center;gap:8px}
  #r2 .lnk{background:none;border:0;color:#0B6BCB;font:inherit;font-size:14px;padding:6px;cursor:pointer}
  #r2 label{display:block;margin:8px 0 2px;font-size:14px;font-weight:600}
  #r2 input[type=text],#r2 input[type=number],#r2 textarea{width:100%;box-sizing:border-box;font:inherit;padding:10px;border:1px solid #C9D3DD;border-radius:10px}
  #r2 .chk{display:flex;gap:10px;align-items:flex-start;font-weight:600;margin-top:10px}#r2 .chk input{width:22px;height:22px;margin-top:2px}
  #r2 .btn{display:block;width:100%;margin-top:14px;padding:14px;border:0;border-radius:12px;background:#0B6BCB;color:#fff;font:600 17px/1 inherit;font-family:inherit;cursor:pointer}
  #r2 .btn.sec{background:#E9EEF3;color:#14202B}#r2 .btn:disabled{opacity:.45}
  #r2 .say{background:#F3F7FB;border-radius:12px;padding:12px;margin:10px 0}
  #r2 .warn{background:#FFF4E5;border-left:4px solid #E8890C;padding:10px;border-radius:8px;margin:10px 0;font-weight:600}
  #r2 .err{color:#B3261E;font-size:14px;min-height:1em}
  #r2 .scale{display:flex;gap:6px;margin:4px 0 12px}#r2 .scale button{flex:1;padding:10px 0;border:1px solid #C9D3DD;border-radius:10px;background:#fff;font:600 16px inherit;font-family:inherit}
  #r2 .scale button.on{background:#0B6BCB;color:#fff;border-color:#0B6BCB}
  #r2 .q{font-size:15px;margin-top:8px}
  #r2 .opts button{display:block;width:100%;text-align:left;margin:6px 0;padding:12px;border:1px solid #C9D3DD;border-radius:10px;background:#fff;font:inherit}
  #r2 .opts button.on{border-color:#0B6BCB;background:#EAF3FC;font-weight:600}
  #r2 pre{white-space:pre-wrap;font-size:12px;background:#F3F7FB;padding:10px;border-radius:10px;max-height:180px;overflow:auto}
  #r2bar{position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 2px);opacity:.92;z-index:2147482999;background:#14202B;color:#fff;border-radius:999px;padding:8px 8px 8px 16px;display:flex;gap:10px;align-items:center;font:600 14px -apple-system,system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.3)}
  #r2bar.off{display:none}#r2bar button{border:0;border-radius:999px;padding:8px 12px;font:600 13px inherit;font-family:inherit;background:#33414E;color:#fff}
  /* Kik's card view */
  body.r2kik{margin:0;background:#F3F7FB;font:18px/1.45 -apple-system,system-ui,sans-serif;color:#14202B}
  .kk{max-width:760px;margin:0 auto;padding:18px}.kk .c{background:#fff;border-radius:18px;padding:20px 22px;margin:14px 0;box-shadow:0 2px 10px rgba(0,0,0,.06);page-break-inside:avoid}
  .kk h1{font-size:24px}.kk h2{margin:0;font-size:22px}.kk .n{color:#0B6BCB;font-weight:800}.kk .s{font-size:22px;font-weight:600;margin:10px 0}.kk .s.sm{font-size:17px;font-weight:400;color:#46525D}
  .kk .w{background:#FFF4E5;border-left:4px solid #E8890C;padding:8px 10px;border-radius:8px;font-size:15px}.kk .e{font-size:14px;color:#46525D}
  .kk .bar{display:flex;gap:8px}.kk button{font:600 15px inherit;font-family:inherit;padding:10px 14px;border-radius:10px;border:1px solid #C9D3DD;background:#fff}
  @media print{.kk .bar{display:none}body.r2kik{background:#fff}.kk .c{box-shadow:none;border:1px solid #ccc}}`;
  document.head.appendChild(css);

  /* ---------- Kik's second screen / printable cards ---------- */
  if (KIK) {
    document.addEventListener('DOMContentLoaded', () => {
      document.body.className = 'r2kik';
      document.body.innerHTML = '<div class="kk"><div class="bar"><button onclick="print()">Print</button><button id="kl">NL / EN</button></div><h1>Rolkaarten Kik (gast) · Test R2</h1><p class="e">Lees de zinnen gewoon uit, in je eigen tempo. Wacht op de kelner. Niet helpen met de app.</p><div id="kc"></div></div>';
      let L = 'nl';
      const draw = () => { document.getElementById('kc').innerHTML = CARDS.map(c => `<div class="c"><h2><span class="n">${c.n}/5</span> · ${esc(c.title[L])} · ${L === 'nl' ? 'tafel' : 'table'} ${c.table}</h2>${c.say[L].map(s => `<div class="s${s.startsWith('“') ? '' : ' sm'}">${esc(s)}</div>`).join('')}${c.waiter ? `<div class="w">${L === 'nl' ? 'Kelner ziet' : 'Waiter sees'}: ${esc(c.waiter[L])}</div>` : ''}<p class="e">${L === 'nl' ? 'Goede bon' : 'Right receipt'}: ${c.expect.map(e => e.qty + '× ' + e.mid + (e.opts ? ' (' + Object.values(e.opts).join(', ') + ')' : '')).join(' · ')}${c.alg ? ' · allergie: ' + c.alg.join(', ') : ''}</p></div>`).join(''); };
      document.getElementById('kl').onclick = () => { L = L === 'nl' ? 'en' : 'nl'; draw(); };
      draw();
    });
    window.EU_R2 = { ev() {}, CARDS, score };
    return;
  }

  /* ---------- the waiter's flow ---------- */
  const box = document.createElement('div'); box.id = 'r2';
  const bar = document.createElement('div'); bar.id = 'r2bar'; bar.className = 'off';
  const H = () => window.__eyesUp && window.__eyesUp.r2;
  function show(html) { box.innerHTML = '<div class="card">' + html + '</div>'; box.className = ''; bar.className = 'off'; }
  function hide() { box.className = 'off'; }
  const langBtn = () => `<button class="lnk" data-r2="lang">${esc(t().lang)}</button>`;

  function vIntro() {
    const T = t();
    show(`<div class="top"><h2>${esc(T.title)}</h2>${langBtn()}</div><ul>${T.intro.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <h3>${esc(T.consentH)}</h3><ul>${T.consent.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <label class="chk"><input type="checkbox" id="r2c"${S.consent ? ' checked' : ''}> ${esc(T.agree)}</label>
      <label for="r2n">${esc(T.name)}</label><input type="text" id="r2n" autocomplete="off" value="${esc(S.name)}">
      <label for="r2v">${esc(T.venue)}</label><input type="text" id="r2v" autocomplete="off" value="${esc(S.venue)}">
      <label for="r2y">${esc(T.years)}</label><input type="number" id="r2y" min="0" max="60" inputmode="numeric" value="${esc(S.years)}">
      <p class="err" id="r2e"></p><button class="btn" data-r2="start">${esc(T.start)}</button>`);
  }
  function vCard() {
    const T = t(), i = S.orders.length, c = CARDS[i];
    show(`<div class="top"><h2>${esc(T.order)} ${i + 1} ${esc(T.of)} 5</h2>${langBtn()}</div><p>${esc(T.kikSays)}</p>
      <div class="say"><b>${esc(T.table)} ${c.table}</b> · ${esc(c.title[lang])}</div>${c.waiter ? `<div class="warn">${esc(c.waiter[lang])}</div>` : ''}
      <button class="btn" data-r2="go">${esc(T.go)}</button><button class="btn sec" data-r2="stop">${esc(T.stop)}</button>`);
  }
  function vSent(o) {
    const T = t(), last = S.orders.length >= 5;
    show(`<h2>✓ ${esc(T.sentOk)} · ${esc(T.order)} ${o.n}</h2><p>${Math.round(o.ms / 1000)} s</p>
      <button class="btn" data-r2="${last ? 'q' : 'next'}">${esc(last ? T.toQ : T.next)}</button>${last ? '' : `<button class="btn sec" data-r2="stop">${esc(T.stop)}</button>`}`);
  }
  function vQ() {
    const T = t();
    show(`<div class="top"><h2>${esc(T.qH)}</h2>${langBtn()}</div><p>${esc(T.susH)}</p>
      ${SUS[lang].map((q, i) => `<div class="q">${i + 1}. ${esc(q)}</div><div class="scale" data-q="${i}">${[1, 2, 3, 4, 5].map(v => `<button type="button" data-r2="sus" data-q="${i}" data-v="${v}" class="${S.sus[i] === v ? 'on' : ''}">${v}</button>`).join('')}</div>`).join('')}
      <div class="q"><b>${esc(T.use)}</b></div><div class="scale">${[1, 2, 3, 4, 5].map(v => `<button type="button" data-r2="use" data-v="${v}" class="${S.use === v ? 'on' : ''}">${v}</button>`).join('')}</div>
      <label for="r2b">${esc(T.better)}</label><textarea id="r2b" rows="3">${esc(S.better)}</textarea>
      <div class="q"><b>${esc(T.want)}</b></div><div class="opts">${T.wantO.map((o, i) => `<button type="button" data-r2="want" data-v="${['pilot', 'updates', 'no'][i]}" class="${S.want === ['pilot', 'updates', 'no'][i] ? 'on' : ''}">${esc(o)}</button>`).join('')}</div>
      <p class="err" id="r2e"></p><button class="btn" data-r2="finish">${esc(T.done)}</button>`);
  }
  function vEnd() {
    const T = t();
    show(`<h2>${esc(T.thanks)}</h2><pre id="r2t">${esc(summary(S))}</pre>
      <button class="btn" data-r2="wa">${esc(T.wa)}</button><button class="btn sec" data-r2="copy">${esc(T.copy)}</button><button class="btn sec" data-r2="json">${esc(T.json)}</button>
      <p class="err" id="r2e"></p><button class="btn sec" data-r2="again">${esc(T.again)}</button>
      <p style="font-size:13px;color:#46525D">${esc(T.all)}: ${all().length} · <button class="lnk" data-r2="jsonall">JSON</button></p>`);
  }

  function susScore(a) { if (a.some(x => x == null)) return null; let s = 0; a.forEach((v, i) => { s += i % 2 === 0 ? v - 1 : 5 - v; }); return s * 2.5; }
  function summary(p) {
    const L = ['Eyes Up · Test R2 · ' + p.id, (p.name || '?') + ' · ' + (p.venue || '?') + ' · ' + (p.years || '?') + ' jr ervaring' + (p.stopped ? ' · GESTOPT' : '')];
    for (const o of p.orders) L.push(`#${o.n} ${Math.round(o.ms / 1000)}s · ✓${o.ticks} ✗${o.crosses} · luister ${o.listens}× · fouten ${o.errors.length}${o.errors.length ? ' (' + o.errors.join('; ') + ')' : ''}`);
    if (p.finished) { L.push('SUS ' + susScore(p.sus) + ' · antwoorden ' + p.sus.join(',')); L.push('Gebruiken in eigen dienst: ' + p.use + '/5'); L.push('Wil: ' + p.want); if (p.better) L.push('Beter: ' + p.better); }
    return L.join('\n');
  }
  function clean(p) { const o = JSON.parse(JSON.stringify(p)); delete o.cur; o.sus_score = susScore(p.sus); return o; }
  function all() { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch (e) { return []; } }
  function save() { const a = all().filter(x => x.id !== S.id); a.push(clean(S)); localStorage.setItem(LS, JSON.stringify(a)); }
  function download(name, obj) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

  function startOrder() {
    const c = CARDS[S.orders.length];
    S.cur = { n: c.n, table: c.table, t0: performance.now(), ticks: 0, crosses: 0, untoggles: 0, listens: 0, lines: [], notes: [] };
    hide(); if (H()) H().open(c.table);
    bar.innerHTML = `<span>${esc(t().order)} ${c.n}/5 · ${esc(t().table)} ${c.table}</span><button data-r2="stop">${esc(t().stop)}</button>`;
    bar.className = '';
  }
  function endOrder(d) {
    const o = S.cur; if (!o) return;
    o.lines.push(...d.lines); o.notes = d.notes || [];
    if (d.parked) return;   // part of the order still on the receipt: wait until it is all sent
    const c = CARDS[o.n - 1];
    const rec = { n: o.n, table: o.table, ms: Math.round(performance.now() - o.t0), ticks: o.ticks, crosses: o.crosses, corrections: o.crosses + o.untoggles, listens: o.listens, sent: o.lines, notes: o.notes, errors: score(c, o.lines, o.notes) };
    S.orders.push(rec); S.cur = null; save();
    setTimeout(() => { if (H()) H().home(); vSent(rec); }, 700);
  }

  window.EU_R2 = {
    CARDS, score, susScore,
    ev(type, d) {
      if (!S || !S.cur) return;
      if (type === 'tick') { if (d.on) S.cur.ticks++; else S.cur.untoggles++; }
      else if (type === 'untick') { if (d.on) S.cur.crosses++; else S.cur.untoggles++; }
      else if (type === 'listen') S.cur.listens++;
      else if (type === 'sent') endOrder(d);
    },
    _state: () => S
  };

  box.addEventListener('click', e => {
    const b = e.target.closest('[data-r2]'); if (!b) return;
    const a = b.dataset.r2, T = t(), err = m => { const x = box.querySelector('#r2e'); if (x) x.textContent = m; };
    const grab = () => { const g = id => box.querySelector(id); if (g('#r2n')) { S.name = g('#r2n').value.trim(); S.venue = g('#r2v').value.trim(); S.years = g('#r2y').value.trim(); S.consent = g('#r2c').checked; } if (g('#r2b')) S.better = g('#r2b').value; };
    grab();
    if (a === 'lang') { lang = lang === 'nl' ? 'en' : 'nl'; S.lang = lang; localStorage.setItem('eu-r2-lang', lang); (box.querySelector('#r2c') ? vIntro : box.querySelector('[data-r2=sus]') ? vQ : vCard)(); }
    else if (a === 'start') { if (!S.consent || !S.name || !S.venue || S.years === '') return err(T.need); if (H()) H().login(S.name); save(); vCard(); }
    else if (a === 'go') startOrder();
    else if (a === 'next') vCard();
    else if (a === 'q') vQ();
    else if (a === 'sus') { S.sus[+b.dataset.q] = +b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }
    else if (a === 'use') { S.use = +b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }
    else if (a === 'want') { S.want = b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }
    else if (a === 'finish') { if (S.sus.some(x => x == null) || S.use == null) return err(T.fill); S.finished = new Date().toISOString(); save(); vEnd(); }
    else if (a === 'stop') { if (confirm(T.stopQ)) { S.stopped = true; S.cur = null; S.finished = null; save(); vEnd(); } }
    else if (a === 'copy') { const txt = summary(S) + '\n\n' + JSON.stringify(clean(S)); (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => err(T.copied), () => { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); err(T.copied); }); }
    else if (a === 'wa') { window.open('https://wa.me/' + String(R2_WA_NR).replace(/\D/g, '') + '?text=' + encodeURIComponent(summary(S)), '_blank'); }
    else if (a === 'json') download('eyes-up-r2-' + S.id + '.json', clean(S));
    else if (a === 'jsonall') download('eyes-up-r2-alle.json', all());
    else if (a === 'again') { S = fresh(); if (H()) H().home(); vIntro(); }
  });
  bar.addEventListener('click', e => { if (e.target.closest('[data-r2=stop]') && confirm(t().stopQ)) { S.stopped = true; S.cur = null; save(); vEnd(); } });

  function boot() { document.body.appendChild(box); document.body.appendChild(bar); S = fresh(); vIntro(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
