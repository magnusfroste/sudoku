/* app.js – Dagens sudoku. One puzzle a day in three sizes, the same for everyone.
 * Puzzles come from sudoku.js (seeded by the date in Swedish time); what is said out loud
 * is in rader.js; results and days in a row stay on this device (localStorage). */
(function () {
  'use strict';

  var VERSION = 2, UPPDATERAD = '2026-12-11';      // keep in step with the two meta tags in index.html
  var ADRESS = 'https://sudoku.skolappar.org';
  var NAMN = { 4: 'Liten', 6: 'Mellan', 9: 'Stor' };
  var VAD = { 4: '4 × 4 · med bilder', 6: '6 × 6 · siffrorna 1–6', 9: '9 × 9 · siffrorna 1–9' };
  var NIVA = { 4: 1, 6: 2, 9: 3 }, MAX = { 4: 640, 6: 680, 9: 720 };
  var DAGAR = ['måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag', 'söndag'];
  var MAN = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
  var R = window.RADER, S = window.Sudoku;
  var P = null;                                    // the puzzle being played

  function $(id) { return document.getElementById(id); }
  function ev(namn, varde) { try { if (window.skolappar && window.skolappar.event) window.skolappar.event(namn, varde); } catch (e) {} }

  /* ---------- what is kept on the device ---------- */
  var NYCKEL = 'sudoku:v1', D = null;
  try { D = JSON.parse(localStorage.getItem(NYCKEL)); } catch (e) {}
  if (!D || typeof D !== 'object') D = {};
  D.dagar = D.dagar || {}; D.pagar = D.pagar || {};
  if (D.ljud == null) D.ljud = true;
  function spara() { try { localStorage.setItem(NYCKEL, JSON.stringify(D)); } catch (e) {} }

  /* ---------- days ---------- */
  function idag() {
    var q = /[?&]dag=(\d{4}-\d{2}-\d{2})/.exec(location.search);
    if (q) return q[1];
    try {
      var d = {};
      new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit' })
        .formatToParts(new Date()).forEach(function (p) { d[p.type] = p.value; });
      if (d.year && d.month && d.day) return d.year + '-' + d.month + '-' + d.day;
    } catch (e) {}
    var n = new Date();
    return n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2);
  }
  function utc(d) { var p = d.split('-'); return new Date(Date.UTC(+p[0], p[1] - 1, +p[2])); }
  function plus(d, k) { var t = utc(d); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); }
  function veckodag(d) { return (utc(d).getUTCDay() + 6) % 7; }                 // Monday = 0
  function langt(d) { var t = utc(d); return DAGAR[veckodag(d)] + ' ' + t.getUTCDate() + ' ' + MAN[t.getUTCMonth()]; }
  function kort(d) { var t = utc(d); return t.getUTCDate() + ' ' + MAN[t.getUTCMonth()].slice(0, 3); }
  function gjord(d) { var x = D.dagar[d]; return !!(x && (x[4] || x[6] || x[9])); }
  function svit() { var d = idag(), n = 0; if (!gjord(d)) d = plus(d, -1); while (gjord(d)) { n++; d = plus(d, -1); } return n; }
  function svitText(n) { return '🔥 ' + n + (n === 1 ? ' dag' : ' dagar') + ' i rad'; }
  function tid(s) { return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function bilder(d) {
    var t = utc(d), nr = Math.round(t.getTime() / 864e5);
    if (t.getUTCMonth() === 11 && t.getUTCDate() <= 26 && nr % 2 === 0) return window.BILDER_JUL;
    return window.BILDER[nr % window.BILDER.length];
  }

  /* ---------- sound ---------- */
  var ctx = null;
  function pip(vad) {
    if (!D.ljud) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      var toner = { ratt: [[660, 0, .09], [880, .08, .12]], fel: [[233, 0, .14], [196, .13, .2]], tryck: [[520, 0, .04]],
        klar: [[523, 0, .14], [659, .13, .14], [784, .26, .14], [1047, .39, .32]] }[vad] || [];
      toner.forEach(function (t) {
        var o = ctx.createOscillator(), g = ctx.createGain(), nar = ctx.currentTime + t[1];
        o.type = vad === 'fel' ? 'sine' : 'triangle'; o.frequency.value = t[0];
        g.gain.setValueAtTime(0.0001, nar); g.gain.exponentialRampToValueAtTime(0.16, nar + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, nar + t[2]);
        o.connect(g); g.connect(ctx.destination); o.start(nar); o.stop(nar + t[2] + 0.02);
      });
    } catch (e) {}
  }
  function sag(text) { if (D.ljud && window.__rost) window.__rost(text); }
  function tyst() { if (window.__rostStopp) window.__rostStopp(); }
  /* An answer to what the child just did may cut the line that is being read; nothing else may. */
  function svara(text) { tyst(); sag(text); }
  function ljudknappar() {
    Array.prototype.forEach.call(document.querySelectorAll('.ljudknapp'), function (b) {
      b.setAttribute('aria-pressed', D.ljud ? 'true' : 'false');
      b.textContent = D.ljud ? '🔔' : '🔕';
      b.setAttribute('aria-label', D.ljud ? 'Ljudet är på. Tryck för att stänga av.' : 'Ljudet är av. Tryck för att sätta på.');
    });
  }

  /* ---------- start ---------- */
  function visaStart() {
    P = null; tyst();
    $('spel').hidden = true; $('start').hidden = false;
    var d = idag(), n = svit();
    $('datum').textContent = langt(d);
    $('svit').hidden = n < 1; $('svit').textContent = svitText(n);

    var man = plus(d, -veckodag(d)), ut = '';
    for (var i = 0; i < 7; i++) {
      var dd = plus(man, i), g = gjord(dd);
      ut += '<li class="' + (g ? 'gjord ' : '') + (dd === d ? 'idag' : '') + '" aria-label="' + DAGAR[i] + (g ? ', klar' : '') + (dd === d ? ', i dag' : '') + '">' +
        '<span class="prick" aria-hidden="true">' + (g ? '✓' : '') + '</span><span aria-hidden="true">' + DAGAR[i].charAt(0).toUpperCase() + '</span></li>';
    }
    $('vecka').innerHTML = ut;

    ut = '';
    [4, 6, 9].forEach(function (s) {
      var res = D.dagar[d] && D.dagar[d][s], pa = D.pagar[d + '|' + s], mini = '';
      for (var k = 0; k < s * s; k++) mini += '<i' + ((k * 7 + s) % 3 === 0 ? ' class="f"' : '') + '></i>';
      var lage = res ? '★★★'.slice(0, res.s) + '☆☆☆'.slice(0, 3 - res.s) + ' Klart' : pa ? 'Fortsätt' : 'Spela';
      ut += '<button class="kort' + (res ? ' klar' : '') + '" data-n="' + s + '" aria-label="' + NAMN[s] + ', ' + s + ' gånger ' + s + '. ' + (res ? 'Klart, ' + res.s + ' av 3 stjärnor' : lage) + '">' +
        '<span class="mini m' + s + '" aria-hidden="true">' + mini + '</span>' +
        '<span><span class="namn">' + NAMN[s] + '</span><span class="vad">' + VAD[s] + '</span></span>' +
        '<span class="lage">' + lage + '</span></button>';
    });
    $('val').innerHTML = ut;
    window.scrollTo(0, 0);
  }

  /* ---------- a puzzle ---------- */
  function starta(n, typ) {
    var d = idag(), key = typ === 'dag' ? d + '|' + n : 'ova|' + n, sp = D.pagar[key], seed, niva;
    if (typ === 'dag') { seed = d; niva = veckodag(d); }
    else if (sp && sp.seed) { seed = sp.seed; niva = sp.niva; }
    else { seed = 'ova-' + Date.now() + '-' + Math.floor(Math.random() * 1e6); niva = 1 + Math.floor(Math.random() * 5); sp = null; }
    var pz = S.skapa(n, seed, niva);
    P = { n: n, typ: typ, dag: d, key: key, seed: seed, niva: niva, pz: pz, v: pz.start.slice(), fel: [], miss: [], gavs: [], ant: [],
      vald: -1, anteckna: false, t: 0, led: 0, mis: 0, klar: false, tips: -1, krock: [], enh: [], res: null, set: bilder(d) };
    if (sp && sp.v && sp.v.length === n * n && pz.start.every(function (x, i) { return !x || sp.v[i] === x; })) {
      P.v = sp.v.slice(); P.t = sp.t || 0; P.led = sp.l || 0; P.mis = sp.m || 0; P.ant = sp.ant || [];
      (sp.fel || []).forEach(function (i) { P.fel[i] = true; });
      (sp.miss || []).forEach(function (i) { P.miss[i] = true; });
      (sp.gavs || []).forEach(function (i) { P.gavs[i] = true; });
    }
    var fardig = typ === 'dag' && D.dagar[d] && D.dagar[d][n];
    if (fardig) { P.v = pz.losning.slice(); P.fel = []; P.klar = true; P.res = fardig; }

    $('start').hidden = true; $('spel').hidden = false;
    $('titel').textContent = NAMN[n] + ' · ' + (typ === 'dag' ? kort(d) : 'öva');
    $('anteckna').hidden = n === 4; $('anteckna').setAttribute('aria-pressed', 'false');
    $('klocka').hidden = n === 4; $('klocka').textContent = tid(P.t);
    $('ledtrad-text').textContent = 'Ledtråd';

    var b = $('brade'), ut = '', i;
    b.className = 'brade n' + n;
    b.style.gridTemplateColumns = b.style.gridTemplateRows = 'repeat(' + n + ', 1fr)';
    for (i = 0; i < n * n; i++) {
      var r = Math.floor(i / n), c = i % n;
      ut += '<button class="cell' + (c === n - 1 ? ' sk' : c % pz.bw === pz.bw - 1 ? ' hk' : '') +
        (r === n - 1 ? ' sr' : r % pz.bh === pz.bh - 1 ? ' hr' : '') + '" data-i="' + i + '" role="gridcell"></button>';
    }
    b.innerHTML = ut;
    ut = '';
    for (i = 1; i <= n; i++) ut += '<button class="tangent" data-v="' + i + '" aria-label="' + namn(i) + '">' + tecken(i) + '</button>';
    $('pad').className = 'pad n' + n; $('pad').innerHTML = ut;

    if (P.klar) visaKlart(false);
    else {
      $('spelar').hidden = false; $('klart').hidden = true;
      rad(R['REGEL' + n]);
      if (n === 4) sag(R.REGEL4);
      ev('round_start'); ev('level', NIVA[n]);
    }
    rita(); passa();
  }

  function tecken(v) { return P.n === 4 ? P.set.b[v - 1][0] : String(v); }
  function namn(v) { return P.n === 4 ? P.set.b[v - 1][1] : String(v); }
  function ratta() { return P.v.map(function (x, i) { return P.fel[i] ? 0 : x; }); }
  function delar(a, b) {
    var n = P.n, ra = Math.floor(a / n), rb = Math.floor(b / n), ca = a % n, cb = b % n;
    return ra === rb || ca === cb || (Math.floor(ra / P.pz.bh) === Math.floor(rb / P.pz.bh) && Math.floor(ca / P.pz.bw) === Math.floor(cb / P.pz.bw));
  }
  function enhet(typ, nr) {
    var n = P.n, ut = [], i, per = n / P.pz.bw;
    for (i = 0; i < n * n; i++) {
      var r = Math.floor(i / n), c = i % n;
      if (typ === 'rad' ? r === nr : typ === 'kolumn' ? c === nr : Math.floor(r / P.pz.bh) * per + Math.floor(c / P.pz.bw) === nr) ut.push(i);
    }
    return ut;
  }
  function rad(text, klass) { var e = $('rad'); e.textContent = text || ''; e.className = 'rad' + (klass ? ' ' + klass : ''); }

  function rita() {
    var n = P.n, celler = $('brade').children, vv = P.vald >= 0 && !P.fel[P.vald] ? P.v[P.vald] : 0, antal = {};
    for (var i = 0; i < n * n; i++) {
      var e = celler[i], v = P.v[i], k = 'cell' + (e.className.match(/ (?:sk|hk)\b/) || [''])[0] + (e.className.match(/ (?:sr|hr)\b/) || [''])[0];
      if (P.pz.start[i]) k += ' given';
      if (P.fel[i]) k += ' fel';
      if (P.gavs[i]) k += ' gavs';
      if (!P.klar) {
        if (i === P.vald) k += ' vald';
        else if (P.vald >= 0 && delar(i, P.vald)) k += ' granne';
        if (vv && v === vv && !P.fel[i] && i !== P.vald) k += ' samma';
        if (P.enh.indexOf(i) >= 0) k += ' enh';
        if (P.krock.indexOf(i) >= 0) k += ' krock';
        if (i === P.tips) k += ' tips';
      }
      if (e.dataset.ny) { k += ' ny'; delete e.dataset.ny; }
      e.className = k;
      if (v) { e.textContent = tecken(v); if (!P.fel[i]) antal[v] = (antal[v] || 0) + 1; }
      else if (P.ant[i] && P.ant[i].length) {
        var a = '<span class="ant">';
        for (var x = 1; x <= n; x++) a += '<span>' + (P.ant[i].indexOf(x) >= 0 ? x : '') + '</span>';
        e.innerHTML = a + '</span>';
      } else e.textContent = '';
      e.setAttribute('aria-label', 'Rad ' + (Math.floor(i / n) + 1) + ', kolumn ' + (i % n + 1) + ': ' +
        (v ? namn(v) + (P.fel[i] ? ', passar inte' : P.pz.start[i] ? ', given' : '') : 'tom'));
    }
    Array.prototype.forEach.call($('pad').children, function (t) { t.classList.toggle('slut', antal[+t.dataset.v] === n); });
  }

  function kvar() { var k = 0; for (var i = 0; i < P.v.length; i++) if (!P.v[i] || P.fel[i]) k++; return k; }

  function sparaPagar() {
    function var_(a) { var ut = []; a.forEach(function (x, i) { if (x) ut.push(i); }); return ut; }
    D.pagar[P.key] = { seed: P.seed, niva: P.niva, v: P.v, fel: var_(P.fel), miss: var_(P.miss), gavs: var_(P.gavs), ant: P.ant, t: P.t, l: P.led, m: P.mis };
    spara();
  }

  function klarCell(i, v) {
    var n = P.n;
    P.v[i] = v; P.fel[i] = false; P.ant[i] = null; P.krock = []; P.enh = [];
    for (var j = 0; j < n * n; j++) if (P.ant[j] && delar(i, j)) P.ant[j] = P.ant[j].filter(function (x) { return x !== v; });
    if (P.tips === i) { P.tips = -1; $('ledtrad-text').textContent = 'Ledtråd'; }
    $('brade').children[i].dataset.ny = '1';
  }

  function satt(v) {
    if (!P || P.klar) return;
    var i = P.vald, n = P.n;
    if (i < 0) { rad('Tryck först på en tom plats.'); return; }
    if (P.pz.start[i] || (P.v[i] && !P.fel[i])) { rad('Den platsen är redan klar. Välj en tom plats.'); return; }
    if (P.anteckna) {
      var a = P.ant[i] || [];
      if (P.fel[i]) { P.v[i] = 0; P.fel[i] = false; P.krock = []; }
      P.ant[i] = a.indexOf(v) >= 0 ? a.filter(function (x) { return x !== v; }) : a.concat(v).sort();
      pip('tryck'); sparaPagar(); rita(); return;
    }
    if (v === P.pz.losning[i]) {
      klarCell(i, v);
      if (!kvar()) return klar();
      pip('ratt'); rad('Rätt! ' + kvar() + ' kvar.', 'bra');
    } else {
      var k = S.krockar(n, ratta(), i, v);
      P.v[i] = v; P.fel[i] = true; P.miss[i] = true; P.mis++; P.krock = k;
      pip('fel'); ev('hint');
      if (k.length) { rad(n === 4 ? R.KROCK : 'Nästan! ' + v + ' finns redan i samma rad, kolumn eller ruta.', 'nastan'); if (n === 4) svara(R.KROCK); }
      else { rad(R.FEL, 'nastan'); if (n === 4) svara(R.FEL); }
    }
    sparaPagar(); rita();
  }

  function sudda() {
    if (!P || P.klar || P.vald < 0) return;
    var i = P.vald;
    if (P.fel[i]) { P.v[i] = 0; P.fel[i] = false; P.krock = []; }
    else if (!P.v[i]) P.ant[i] = null;
    sparaPagar(); rita();
  }

  function ledtrad() {
    if (!P || P.klar) return;
    var i = P.tips;
    if (i >= 0 && (!P.v[i] || P.fel[i])) {                       // second press: show the answer
      var v = P.pz.losning[i];
      klarCell(i, v); P.gavs[i] = true; P.vald = i;
      if (!kvar()) return klar();
      pip('tryck'); rad('Här ska det vara ' + namn(v) + '.');
      sparaPagar(); rita(); return;
    }
    var s = S.singel(P.n, ratta());
    if (!s) { for (i = 0; i < P.v.length; i++) if (!P.v[i] || P.fel[i]) { s = { cell: i, typ: 'enda' }; break; } }
    if (!s) return;
    i = s.cell;
    if (P.fel[i]) { P.v[i] = 0; P.fel[i] = false; }
    P.tips = i; P.vald = i; P.krock = []; P.led++; ev('hint');
    P.enh = s.typ === 'plats' ? enhet(s.enhet, s.nr) : [];
    rad(s.typ === 'plats'
      ? 'Titta här: i ' + { rad: 'den gula raden', kolumn: 'den gula kolumnen', ruta: 'den gula rutan' }[s.enhet] + ' finns bara en plats för ' + namn(s.varde) + '.'
      : 'Titta här: bara en passar på den här platsen. Vilken?');
    if (P.n === 4) svara(R.LEDTRAD);
    $('ledtrad-text').textContent = 'Visa svaret';
    sparaPagar(); rita();
  }

  function klar() {
    var n = P.n, tomma = 0, rena = 0, e = '';
    for (var i = 0; i < n * n; i++) {
      if (i && i % n === 0) e += '\n';
      if (P.pz.start[i]) { e += '⬛'; continue; }
      tomma++;
      if (P.gavs[i]) e += '💡'; else if (P.miss[i]) e += '🟨'; else { e += '🟩'; rena++; }
    }
    var s = 3;
    if (P.led >= 1 || P.mis >= 3) s = 2;
    if (P.led >= 3 || P.mis >= 6) s = 1;
    var pct = Math.round(100 * rena / tomma);
    P.klar = true; P.vald = -1; P.tips = -1; P.krock = []; P.enh = [];
    P.res = { s: s, t: Math.round(P.t), l: P.led, m: P.mis, e: e, p: pct };
    delete D.pagar[P.key];
    if (P.typ === 'dag') {
      D.dagar[P.dag] = D.dagar[P.dag] || {};
      if (!D.dagar[P.dag][n]) D.dagar[P.dag][n] = P.res;
      stada();
    }
    spara(); ev('round_done', pct); pip('klar');
    if (n === 4) svara(P.typ === 'dag' ? R.KLAR : R.OVAT);
    visaKlart(true);
    rita(); passa();
  }

  function stada() {
    var d = idag();
    Object.keys(D.pagar).forEach(function (k) { if (k.indexOf('ova|') !== 0 && k.indexOf(d + '|') !== 0) delete D.pagar[k]; });
    var dagar = Object.keys(D.dagar).sort();
    while (dagar.length > 400) delete D.dagar[dagar.shift()];
  }

  function visaKlart(nyss) {
    var n = P.n, res = P.res, d = P.dag;
    $('spelar').hidden = true; $('klart').hidden = false;
    $('stjarnor').textContent = '★★★'.slice(0, res.s) + '☆☆☆'.slice(0, 3 - res.s);
    $('stjarnor').setAttribute('aria-label', res.s + ' av 3 stjärnor');
    $('summa').textContent = (n > 4 ? 'Tid ' + tid(res.t) + ' · ' : '') + (res.l === 0 ? 'inga ledtrådar' : res.l === 1 ? '1 ledtråd' : res.l + ' ledtrådar');
    $('imorgon').textContent = P.typ === 'dag' ? svitText(svit()) + '. Ett nytt kommer i morgon.' : 'Ett övningssudoku. Dagens hittar du på startsidan.';
    rad(nyss ? 'Klart! Allt är på plats.' : 'Det här har du redan löst i dag.', 'bra');
    var nasta = P.typ === 'dag' ? [4, 6, 9].filter(function (s) { return s !== n && !(D.dagar[d] && D.dagar[d][s]); })[0] : 0;
    var b = $('ett-till');
    if (nasta) { b.textContent = 'Prova ' + NAMN[nasta]; b.dataset.n = nasta; b.dataset.typ = 'dag'; }
    else { b.textContent = 'Öva ett till'; b.dataset.n = n; b.dataset.typ = 'ova'; }
  }

  function dela() {
    if (!P || !P.res) return;
    var res = P.res, n = P.n, sv = svit();
    var text = (P.typ === 'dag' ? 'Dagens sudoku ' + kort(P.dag) : 'Sudoku, övning') + ' · ' + NAMN[n] + ' ' + n + '×' + n + '\n' +
      '⭐⭐⭐'.slice(0, res.s) + (n > 4 ? ' · ' + tid(res.t) : '') + (P.typ === 'dag' && sv > 1 ? ' · ' + svitText(sv) : '') + '\n' + res.e + '\n' + ADRESS;
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    var klartext = function () { rad('Resultatet är kopierat. Klistra in det där du vill dela.', 'bra'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(klartext, function () { rad(text); });
    else rad(text);
  }

  /* The board is as big as the room allows: beside the keys when the screen lies down, above them otherwise. */
  function passa() {
    if (!P) return;
    var yta = $('yta'), sida = $('sida'), b = $('brade'), w = yta.clientWidth, h = yta.clientHeight;
    var ligg = w > h * 1.15 && w >= 640, storlek;
    yta.classList.toggle('ligg', ligg);
    if (ligg) {
      var sw = Math.round(Math.min(360, Math.max(250, w * 0.32)));
      sida.style.width = sw + 'px';
      storlek = Math.min(h - 14, w - sw - 48);
    } else {
      sida.style.width = '';
      storlek = Math.min(w - 8, h - sida.offsetHeight - 18);
    }
    storlek = Math.floor(Math.max(180, Math.min(storlek, MAX[P.n])));
    b.style.width = b.style.height = storlek + 'px';
    b.style.setProperty('--cs', Math.floor(storlek / P.n) + 'px');
  }

  /* ---------- wiring ---------- */
  $('val').addEventListener('click', function (e) { var k = e.target.closest('.kort'); if (k) { pip('tryck'); starta(+k.dataset.n, 'dag'); } });
  document.querySelector('.ova').addEventListener('click', function (e) { var k = e.target.closest('[data-ova]'); if (k) { pip('tryck'); starta(+k.dataset.ova, 'ova'); } });
  $('brade').addEventListener('click', function (e) {
    var c = e.target.closest('.cell');
    if (!c || !P || P.klar) return;
    P.vald = +c.dataset.i; P.krock = []; rita();
  });
  $('pad').addEventListener('click', function (e) { var t = e.target.closest('.tangent'); if (t) satt(+t.dataset.v); });
  $('sudda').addEventListener('click', sudda);
  $('ledtrad').addEventListener('click', ledtrad);
  $('anteckna').addEventListener('click', function () {
    if (!P) return;
    P.anteckna = !P.anteckna; this.setAttribute('aria-pressed', P.anteckna ? 'true' : 'false');
    rad(P.anteckna ? 'Anteckna: skriv små siffror som kan passa på platsen.' : '');
  });
  $('las').addEventListener('click', function () { if (P) { rad(R['REGEL' + P.n]); svara(R['REGEL' + P.n]); } });
  $('las-start').addEventListener('click', function () { svara(R.START); });
  $('hem').addEventListener('click', visaStart);
  $('hem2').addEventListener('click', visaStart);
  $('dela').addEventListener('click', dela);
  $('ett-till').addEventListener('click', function () { tyst(); starta(+this.dataset.n, this.dataset.typ); });
  Array.prototype.forEach.call(document.querySelectorAll('.ljudknapp'), function (b) {
    b.addEventListener('click', function () {
      D.ljud = !D.ljud; spara(); ljudknappar();
      if (!D.ljud) { tyst(); ev('sound_off'); } else pip('tryck');
    });
  });
  document.addEventListener('keydown', function (e) {
    if (!P || P.klar || $('spel').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    var n = P.n, i = P.vald < 0 ? 0 : P.vald, flytt = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[e.key];
    if (flytt) {
      var j = P.vald < 0 ? 0 : i + flytt;
      if (j >= 0 && j < n * n && !(Math.abs(flytt) === 1 && Math.floor(j / n) !== Math.floor(i / n))) { P.vald = j; P.krock = []; rita(); }
      e.preventDefault();
    } else if (/^[1-9]$/.test(e.key) && +e.key <= n) satt(+e.key);
    else if (e.key === 'Backspace' || e.key === 'Delete') sudda();
  });
  window.addEventListener('resize', passa);
  window.addEventListener('orientationchange', function () { setTimeout(passa, 250); });
  setInterval(function () {
    if (!P || P.klar || document.hidden || $('spel').hidden) return;
    P.t++; $('klocka').textContent = tid(P.t);
    if (P.t % 5 === 0) sparaPagar();
  }, 1000);

  Array.prototype.forEach.call(document.querySelectorAll('.version'), function (e) { e.textContent = 'Version ' + VERSION + ' · uppdaterad ' + UPPDATERAD; });
  window.__sudoku = function () { return P; };     // for tests
  ljudknappar();
  visaStart();
})();
