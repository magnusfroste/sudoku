// ikoner.cjs – makes the PNG icons from public/favicon.svg. Run: node ikoner.cjs
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const svg = fs.readFileSync(path.join(__dirname, 'public/favicon.svg'), 'utf8');
  const b = await chromium.launch(); const p = await b.newPage();
  for (const [fil, px, fyll] of [['icon-512.png', 512, 0], ['icon-192.png', 192, 0], ['apple-touch-icon.png', 180, 1], ['icon-maskable-512.png', 512, 1]]) {
    await p.setViewportSize({ width: px, height: px });
    // "fyll": a square without rounded corners and with a margin, for iOS and maskable icons
    const s = fyll ? svg.replace('rx="112"', 'rx="0"').replace('<g fill="#fff">', '<g fill="#fff" transform="translate(51 51) scale(.8)">').replace('<g font-family', '<g transform="translate(51 51) scale(.8)" font-family') : svg;
    await p.setContent('<style>html,body{margin:0;background:transparent}svg{display:block;width:100vw;height:100vh}</style>' + s);
    await p.screenshot({ path: path.join(__dirname, 'public', fil), omitBackground: !fyll });
  }
  await b.close();
})();

// og.png (1200 × 630, for links shared in chats) and kort.png (1200 × 900, the card in the catalogue):
// node ikoner.cjs bilder http://127.0.0.1:8841/   – needs the app served.
if (process.argv[2] === 'bilder') (async () => {
  const url = process.argv[3] || 'http://127.0.0.1:8841/';
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 1200, height: 900 } }); const p = await c.newPage();
  await p.route('**/kotten.js', r => r.fulfill({ body: '' }));
  const spela = async (n, antal) => {          // open a size and fill some cells, one stays selected
    await p.goto(url + '?dag=2026-12-08'); await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.locator('.kort[data-n="' + n + '"]').click();
    const P = await p.evaluate(() => { const P = window.__sudoku(); return { start: P.pz.start, los: P.pz.losning }; });
    const tomma = P.start.map((x, i) => x ? -1 : i).filter(i => i >= 0);
    for (const i of tomma.slice(0, antal)) { await p.locator('.cell[data-i="' + i + '"]').click(); await p.locator('.tangent[data-v="' + P.los[i] + '"]').click(); }
    await p.locator('.cell[data-i="' + tomma[antal] + '"]').click(); await p.waitForTimeout(400);
  };
  await spela(4, 3);
  await p.addStyleTag({ content: '.topp,.sida{display:none!important}.yta{padding:0!important;justify-content:center!important;align-items:center!important;height:100vh}#brade{width:840px!important;height:840px!important;--cs:210px!important}' });
  await p.screenshot({ path: path.join(__dirname, 'public/kort.png') });
  await p.setViewportSize({ width: 1200, height: 630 });
  await spela(6, 9);
  await p.addStyleTag({ content: '.topp,.sida{display:none!important}.yta{padding:0 70px 0 0!important;flex-direction:row!important;justify-content:flex-end!important;align-items:center!important;height:100vh}#brade{width:500px!important;height:500px!important;--cs:83px!important}' +
    'body::before{content:"Dagens sudoku";position:fixed;left:70px;top:200px;font:900 60px/1 system-ui,sans-serif;color:#1F2A37}' +
    'body::after{content:"Ett nytt varje dag. 4×4 med bilder, 6×6 och 9×9.";position:fixed;left:70px;top:285px;width:500px;font:500 32px/1.3 system-ui,sans-serif;color:#5B6675}' });
  await p.screenshot({ path: path.join(__dirname, 'public/og.png') });
  await b.close();
})();
