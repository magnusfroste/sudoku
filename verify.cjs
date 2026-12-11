// verify.cjs – plays the app in a real browser on five screens. Run: node verify.cjs [url]
// (serve public/ first: cd public && python3 -m http.server 8841). Screenshots go to SHOTS (default ./shots).
const { chromium, devices } = require('playwright'); const fs = require('fs'); const path = require('path');
const URL = process.argv[2] || 'http://127.0.0.1:8841/';
const SHOTS = process.env.SHOTS || path.join(__dirname, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const SKARMAR = [
  ['telefon', devices['iPhone 13']],
  ['liten-telefon', { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true }],
  ['ipad-staende', devices['iPad (gen 7)']],
  ['ipad-liggande', devices['iPad (gen 7) landscape']],
  ['dator', { viewport: { width: 1024, height: 768 } }],
];
let fel = 0, koll = 0;
function ok(v, vad) { koll++; if (!v) { fel++; console.log('  FEL:', vad); } }

async function hornet(p, var_) {           // nothing in Kotten's corner, nothing outside the screen sideways
  const r = await p.evaluate(() => {
    const ut = [];
    for (const e of document.querySelectorAll('button, img, h1, p, span, li, summary, a')) {
      if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
      const b = e.getBoundingClientRect();
      if (b.width && b.height && b.left < 80 && b.top < 80 && b.right > 0 && b.bottom > 0 && (e.textContent.trim() || e.tagName === 'IMG' || e.tagName === 'BUTTON'))
        ut.push(e.tagName + '.' + e.className + ' ' + Math.round(b.left) + ',' + Math.round(b.top));
    }
    return { ut, bredd: document.documentElement.scrollWidth > window.innerWidth + 1 };
  });
  ok(!r.ut.length, var_ + ': hörnet uppe till vänster är inte tomt: ' + r.ut.join(' | '));
  ok(!r.bredd, var_ + ': sidan rullar i sidled');
}
async function knappar(p, var_, min) {    // every button that shows is big enough and inside the screen
  const r = await p.evaluate(() => [...document.querySelectorAll('button')].filter(e => e.offsetParent).map(e => {
    const b = e.getBoundingClientRect();
    return { k: e.className.split(' ')[0] + ':' + e.textContent.trim().slice(0, 10), w: Math.round(b.width), h: Math.round(b.height), inne: b.top >= 0 && b.left >= 0 && b.bottom <= innerHeight + 1 && b.right <= innerWidth + 1 };
  }));
  for (const k of r) {
    if (k.k.startsWith('liten')) { ok(Math.min(k.w, k.h) >= 44, var_ + ': för liten: ' + k.k); continue; }   // practice buttons may be below the fold
    const cell = k.k.startsWith('cell');
    ok(k.inne, var_ + ': utanför skärmen: ' + k.k);
    ok(Math.min(k.w, k.h) >= (cell ? min : 44), var_ + ': för liten (' + k.w + '×' + k.h + '): ' + k.k);
  }
}

// the files themselves: one version everywhere, every spoken line recorded, no speech synthesis, no links out
(function () {
  const pub = path.join(__dirname, 'public'), las = f => fs.readFileSync(path.join(pub, f), 'utf8');
  const html = las('index.html'), app = las('app.js');
  const v = (/VERSION = (\d+), UPPDATERAD = '([\d-]+)'/.exec(app) || []);
  ok(html.includes('name="skolappar:version" content="' + v[1] + '"') && html.includes('name="skolappar:updated" content="' + v[2] + '"'), 'version och datum ska vara samma i app.js och index.html');
  ok(html.includes('<link rel="canonical" href="https://sudoku.skolappar.org/">') && html.includes('content="https://sudoku.skolappar.org/og.png"'), 'canonical och og:image med hela adresser');
  global.window = {}; require(path.join(pub, 'rader.js')); require(path.join(pub, 'ljud/lines.js'));
  for (const t of Object.values(window.RADER)) ok(window.__ROST[t] && fs.statSync(path.join(pub, 'ljud', window.__ROST[t] + '.mp3')).size > 400, 'repliken saknar mp3: ' + t);
  for (const s of [...window.BILDER, window.BILDER_JUL]) ok(s.b.length === 4 && new Set(s.b.map(x => x[0])).size === 4, 'fyra olika bilder i ' + s.namn);
  const allt = ['index.html', 'app.js', 'sudoku.js', 'rader.js', 'ljud/rosten.js'].map(las).join('\n');
  ok(!/speechSynthesis|SpeechSynthesisUtterance/.test(allt.replace(/\/\*[\s\S]*?\*\//g, '')), 'ingen talsyntes');
  const ut = (allt.match(/https?:\/\/[^\s"'<>)]+/g) || []).filter(u => !/^https:\/\/(sudoku\.skolappar\.org|www\.skolappar\.org\/kotten\.js|www\.skolappar\.org\/app\/sudoku)/.test(u));
  ok(!ut.length, 'inga adresser ut ur appen (utom sidan i katalogen): ' + ut.join(' '));
  delete global.window;
})();

(async () => {
  const b = await chromium.launch();
  for (const [namn, opt] of SKARMAR) {
    const c = await b.newContext(opt); const p = await c.newPage(); const errs = [];
    const mp3 = new Set(); p.on('request', q => { if (/\/ljud\/\w+\.mp3/.test(q.url())) mp3.add(q.url()); });
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.route('**/kotten.js', r => r.fulfill({ body: '', contentType: 'application/javascript' }));
    await p.addInitScript(() => { window.__ev = []; window.skolappar = { event(n, v) { window.__ev.push(v == null ? n : n + ':' + v); } }; });
    await p.goto(URL + '?dag=2026-12-10', { waitUntil: 'networkidle' });
    await hornet(p, namn + ' start'); await knappar(p, namn + ' start', 44);
    ok(await p.locator('.vuxen').evaluate(e => !e.open), namn + ': vuxenrutan ska vara hopfälld');
    await p.screenshot({ path: path.join(SHOTS, namn + '-start.png') });

    for (const n of [4, 6, 9]) {
      const v = namn + ' ' + n + '×' + n;
      await p.locator('.kort[data-n="' + n + '"]').click();
      await hornet(p, v);
      // cells may be smaller than 44 px only on a phone with the 9 × 9
      const w = p.viewportSize().width;
      await knappar(p, v, n === 9 && w < 500 ? (w < 360 ? 28 : 38) : 44);
      const P = await p.evaluate(() => { const P = window.__sudoku(); return { start: P.pz.start, los: P.pz.losning }; });
      const tomma = P.start.map((x, i) => x ? -1 : i).filter(i => i >= 0);
      // one wrong answer first: a value that already is in the same row
      const i0 = tomma[0], rad0 = Math.floor(i0 / n), fel0 = P.start.slice(rad0 * n, rad0 * n + n).find(x => x) || (P.los[i0] % n) + 1;
      await p.locator('.cell[data-i="' + i0 + '"]').click();
      await p.locator('.tangent[data-v="' + fel0 + '"]').click();
      ok(await p.locator('.cell.fel').count() === 1, v + ': fel svar ska märkas');
      ok(/Nästan/.test(await p.locator('#rad').textContent()), v + ': fel svar ska få en vänlig rad');
      // a hint: first where to look, then the answer
      await p.locator('#ledtrad').click();
      ok(await p.locator('.cell.tips').count() === 1, v + ': ledtråden ska visa en plats');
      await p.locator('#ledtrad').click();
      ok(await p.locator('.cell.gavs').count() === 1, v + ': andra trycket ska visa svaret');
      if (n === 9) await p.screenshot({ path: path.join(SHOTS, namn + '-spel9.png') });
      if (n === 4) await p.screenshot({ path: path.join(SHOTS, namn + '-spel4.png') });
      for (const i of tomma) {
        if (await p.locator('.cell[data-i="' + i + '"]').evaluate(e => !!e.textContent && !e.classList.contains('fel'))) continue;
        await p.locator('.cell[data-i="' + i + '"]').click();
        await p.locator('.tangent[data-v="' + P.los[i] + '"]').click();
      }
      ok(await p.locator('#klart').isVisible(), v + ': resultatet ska visas');
      await hornet(p, v + ' klart'); await knappar(p, v + ' klart', 0);
      ok((await p.locator('#stjarnor').textContent()).length === 3, v + ': stjärnor');
      if (n === 6) await p.screenshot({ path: path.join(SHOTS, namn + '-klart6.png') });
      await p.locator('#hem2').click();
      ok(/Klart/.test(await p.locator('.kort[data-n="' + n + '"] .lage').textContent()), v + ': startsidan ska visa Klart');
    }
    const ev = await p.evaluate(() => window.__ev);
    ok(ev.filter(e => e === 'round_start').length === 3 && ev.filter(e => e.startsWith('round_done:')).length === 3, namn + ': tre omgångar börjar och slutar: ' + ev.join(' '));
    ok(['level:1', 'level:2', 'level:3'].every(x => ev.includes(x)), namn + ': nivåer');
    ok(mp3.size >= 4, namn + ': rösten ska höras i Liten (regeln, ett fel svar, ledtråden, slutet): ' + mp3.size + ' filer hämtade');
    ok(ev.filter(e => e === 'hint').length === 6, namn + ': ledtrådar och nya försök räknas (6): ' + ev.filter(e => e === 'hint').length);
    ok(/1 dag i rad/.test(await p.locator('#svit').textContent()), namn + ': dagar i rad');
    // the same day again: a finished puzzle opens finished; a practice puzzle is a new one
    await p.reload({ waitUntil: 'networkidle' });
    await p.locator('.kort[data-n="6"]').click();
    ok(await p.locator('#klart').isVisible(), namn + ': ett löst sudoku öppnas löst');
    await p.locator('#ett-till').click();
    ok(await p.locator('#spelar').isVisible() && /öva/.test(await p.locator('#titel').textContent()), namn + ': öva ett till');
    await p.screenshot({ path: path.join(SHOTS, namn + '-ova.png') });
    ok(!errs.length, namn + ': fel i konsolen: ' + errs.join(' | '));
    console.log(namn, 'klar');
    await c.close();
  }
  // the puzzle is the same for everyone on the same day and another the next day
  const c = await b.newContext(); const p = await c.newPage();
  const g = async d => { await p.goto(URL + '?dag=' + d); await p.locator('.kort[data-n="9"]').click(); return p.evaluate(() => window.__sudoku().pz.start.join('')); };
  const a1 = await g('2026-12-10'), a2 = await g('2026-12-10'), a3 = await g('2026-12-11');
  ok(a1 === a2 && a1 !== a3, 'samma dag ger samma sudoku, nästa dag ett annat');
  await b.close();
  console.log(fel ? fel + ' FEL av ' + koll + ' kontroller' : koll + ' kontroller, alla rätt');
  process.exit(fel ? 1 : 0);
})();
