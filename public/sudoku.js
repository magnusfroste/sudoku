/* sudoku.js – the puzzle maker. No DOM: works in the browser (window.Sudoku) and in Node.
 * A puzzle is made from a seed, so everyone gets the same one on the same day.
 * Every puzzle can be solved with "singles" only (one value fits the cell, or a value fits
 * only one cell of a row, column or box) – no guessing – which also means one solution.
 * NOTE: changing anything here changes the daily puzzles. Do it only with a new version. */
(function (root) {
  'use strict';

  var FORM = { 4: { n: 4, bh: 2, bw: 2 }, 6: { n: 6, bh: 2, bw: 3 }, 9: { n: 9, bh: 3, bw: 3 } };

  function slump(seed) {              // mulberry32
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(str) {                // FNV-1a
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function blanda(lista, rnd) {
    for (var i = lista.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1)), t = lista[i]; lista[i] = lista[j]; lista[j] = t;
    }
    return lista;
  }

  /* The cells that share a row, column or box with cell i (not i itself). */
  var GRANNAR = {}, ENHETER = {};
  function bygg(n) {
    if (GRANNAR[n]) return;
    var f = FORM[n], enh = [], i, r, c;
    for (r = 0; r < n; r++) { var rad = []; for (c = 0; c < n; c++) rad.push(r * n + c); enh.push({ typ: 'rad', nr: r, celler: rad }); }
    for (c = 0; c < n; c++) { var kol = []; for (r = 0; r < n; r++) kol.push(r * n + c); enh.push({ typ: 'kolumn', nr: c, celler: kol }); }
    for (var br = 0; br < n; br += f.bh) for (var bc = 0; bc < n; bc += f.bw) {
      var ruta = [];
      for (r = br; r < br + f.bh; r++) for (c = bc; c < bc + f.bw; c++) ruta.push(r * n + c);
      enh.push({ typ: 'ruta', nr: enh.length - 2 * n, celler: ruta });
    }
    var gr = [];
    for (i = 0; i < n * n; i++) gr.push({});
    enh.forEach(function (e) { e.celler.forEach(function (a) { e.celler.forEach(function (b) { if (a !== b) gr[a][b] = 1; }); }); });
    GRANNAR[n] = gr.map(function (o) { return Object.keys(o).map(Number); });
    ENHETER[n] = enh;
  }

  function passar(n, g, i, v) {
    var gr = GRANNAR[n][i];
    for (var k = 0; k < gr.length; k++) if (g[gr[k]] === v) return false;
    return true;
  }

  function fyll(n, rnd) {             // a full, valid grid
    var g = new Array(n * n).fill(0);
    (function steg(i) {
      if (i === n * n) return true;
      var v = blanda(Array.from({ length: n }, function (_, k) { return k + 1; }), rnd);
      for (var k = 0; k < n; k++) if (passar(n, g, i, v[k])) { g[i] = v[k]; if (steg(i + 1)) return true; g[i] = 0; }
      return false;
    })(0);
    return g;
  }

  /* One step a child can find: a cell where one value fits (typ "enda"), or a value that
   * fits one cell only in a row, column or box (typ "plats"). Returns null if there is none. */
  function singel(n, g) {
    var i, v, k, kand = [];
    for (i = 0; i < n * n; i++) {
      if (g[i]) { kand.push(null); continue; }
      var m = [];
      for (v = 1; v <= n; v++) if (passar(n, g, i, v)) m.push(v);
      kand.push(m);
    }
    var basta = null;
    for (i = 0; i < n * n; i++) if (kand[i] && kand[i].length === 1) { basta = { cell: i, varde: kand[i][0], typ: 'enda' }; break; }
    var enh = ENHETER[n];
    for (k = 0; k < enh.length; k++) for (v = 1; v <= n; v++) {
      var var_ = -1, antal = 0, c = enh[k].celler;
      for (var j = 0; j < c.length; j++) if (kand[c[j]] && kand[c[j]].indexOf(v) >= 0) { antal++; var_ = c[j]; }
      if (antal === 1) return { cell: var_, varde: v, typ: 'plats', enhet: enh[k].typ, nr: enh[k].nr };
    }
    return basta;
  }

  function gar(n, start) {            // solvable with singles only?
    var g = start.slice(), kvar = g.filter(function (x) { return !x; }).length;
    while (kvar) { var s = singel(n, g); if (!s) return false; g[s.cell] = s.varde; kvar--; }
    return true;
  }

  /* niva 0 (easiest) … 6 (hardest): how many cells stay given. */
  var GIVNA = { 4: [10, 9, 9, 8, 8, 7, 6], 6: [22, 21, 20, 19, 18, 17, 16], 9: [42, 40, 38, 36, 34, 32, 30] };

  function skapa(n, seed, niva) {
    bygg(n);
    var rnd = slump(hash(String(seed) + '|' + n));
    var losning = fyll(n, rnd), g = losning.slice();
    var mal = GIVNA[n][Math.max(0, Math.min(6, niva == null ? 3 : niva))];
    var ordning = blanda(Array.from({ length: n * n }, function (_, k) { return k; }), rnd), givna = n * n;
    for (var k = 0; k < ordning.length && givna > mal; k++) {
      var a = ordning[k], b = n * n - 1 - a;          // b mirrors a: the pattern looks tidy
      if (!g[a]) continue;
      var par = (a !== b && g[b] && givna - 2 >= mal) ? [a, b] : [a];
      var spar = par.map(function (x) { return g[x]; });
      par.forEach(function (x) { g[x] = 0; });
      if (gar(n, g)) givna -= par.length;
      else par.forEach(function (x, j) { g[x] = spar[j]; });
    }
    return { n: n, bh: FORM[n].bh, bw: FORM[n].bw, start: g, losning: losning, givna: givna };
  }

  function krockar(n, g, i, v) {      // the cells that already hold v and share a unit with i
    bygg(n);
    return GRANNAR[n][i].filter(function (j) { return g[j] === v; });
  }

  var api = { skapa: skapa, singel: function (n, g) { bygg(n); return singel(n, g); }, krockar: krockar,
    gar: function (n, g) { bygg(n); return gar(n, g); }, FORM: FORM, hash: hash, slump: slump };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Sudoku = api;
})(typeof window !== 'undefined' ? window : globalThis);
