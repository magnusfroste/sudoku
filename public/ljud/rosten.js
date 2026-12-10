/* Röst från Shipholm: färdiga MP3-filer i /ljud. Ingen talsyntes.
 *
 * ljud/lines.js fyller window.__ROST = { "exakt mening": "filnamn" }.
 * speak()-funktionen i appen frågar __rost(text) och hoppar över allt annat
 * när en fil finns.
 *
 * Kö: ingen rad klipps någonsin av. Kommer en ny rad medan en rad hörs får den
 * vänta på sin tur; högst 2 rader väntar (den äldsta väntande släpps) och samma
 * text ställs aldrig i kö två gånger i rad. __rostStopp() (barnet lämnar en skärm,
 * en stopp- eller ljud av-knapp) stoppar och tömmer kön.
 *
 * Saknar en text egen fil (t.ex. "Rätt! " + frågan) sätts den ihop av bitar som har
 * filer: mening för mening, och inne i en mening av de längsta bitarna (t.ex.
 * "Blir den" + "röd"). Bitarna spelas efter varandra som en rad. En mening som inte
 * går att sätta ihop hoppas över.
 *
 *   window.__rost(text)       -> true om raden spelas eller väntar i kön
 *   window.__rost(text, true) -> samma (det andra argumentet klipper inte längre något)
 *   window.__rostEfter(text)  -> samma som __rost
 *   window.__rostOmTyst(text) -> säger raden bara om inget annat hörs just nu
 *   window.__rostStopp()      -> stoppar pågående fil och tömmer kön
 *   window.__rostFinns(text)  -> true om hela texten har en fil eller kan sättas ihop av filer
 *   window.__rostTyst()       -> true om ingen rad hörs och ingen väntar
 *   window.__rostNar(fn, max) -> kör fn när rösten har läst klart (högst efter max ms, 30 000 om inget ges)
 *
 * Gå aldrig vidare på en klocka medan en rad hörs: __rostNar(gaVidare) eller en Nästa-knapp.
 */
(function () {
  var ROST = (window.__ROST = window.__ROST || {});
  var inne = null, inneText = null, kedja = [], ko = [], t0 = 0;
  var MAX_KO = 2;

  /* Nycklarna utan skiljetecken i början och slutet, så att bitar som ". Då är det säkert."
     och "Blir den" går att hitta inne i en längre mening. */
  var bitar = null, exakta = null;
  function rensa(s) { return String(s).replace(/^[\s.,!?…:;–-]+|[\s.,!?…:;–-]+$/g, '').replace(/\s+/g, ' ').toLowerCase(); }
  function rensaStart(s) { return String(s).replace(/^[\s.,!?…:;–-]+/, '').replace(/\s+/g, ' ').trim(); }
  /* [fil, true om skiljetecken och stor bokstav stämmer] */
  function bit(s) {
    if (!bitar) {
      bitar = {}; exakta = {};
      for (var k in ROST) {
        var r = rensa(k), e = rensaStart(k);
        if (r && !bitar[r]) bitar[r] = ROST[k];
        if (e && !exakta[e]) exakta[e] = ROST[k];
      }
    }
    var e2 = exakta[rensaStart(s)];
    if (e2) return [e2, true];
    var r2 = bitar[rensa(s)];
    return r2 ? [r2, false] : null;
  }
  /* orden ur så få bitar med filer som möjligt (helst bitar med samma skiljetecken);
     null om det inte går */
  function dela(ord) {
    var n = ord.length, bast = [], kost = [];
    bast[n] = []; kost[n] = 0;
    for (var i = n - 1; i >= 0; i--) {
      bast[i] = null;
      for (var j = n; j > i; j--) {
        if (!bast[j]) continue;
        var b = bit(ord.slice(i, j).join(' '));
        if (!b) continue;
        var k = kost[j] + 1 + (b[1] ? 0 : 0.1);
        if (!bast[i] || k < kost[i]) { bast[i] = [b[0]].concat(bast[j]); kost[i] = k; }
      }
    }
    return bast[0];
  }
  /* filnamnen för en text: en egen fil, annars bitar som har filer (en bit får gå över
     en meningsgräns). Går det inte för hela texten tas meningarna var för sig, och en
     mening utan filer hoppas över; hel = false då. */
  function filer(text) {
    var t = String(text || '').trim();
    if (!t) return null;
    if (ROST[t]) return { ids: [ROST[t]], hel: true };
    var meningar = (t.match(/[^.!?…]+[.!?…]*/g) || []).map(function (m) {
      return m.split(/\s+/).filter(function (o) { return rensa(o); });
    }).filter(function (m) { return m.length; });
    var alla = dela([].concat.apply([], meningar));
    if (alla) return { ids: alla, hel: true };
    var ut = [];
    meningar.forEach(function (m) { var ids = dela(m); if (ids) ut = ut.concat(ids); });
    return ut.length ? { ids: ut, hel: false } : null;
  }

  /* ledig: inget hörs (en fil som inte kom igång på en sekund räknas inte) */
  function ledig() { return !inne || inne.ended || (inne.paused && Date.now() - t0 > 1000); }

  function stopp() {
    ko = []; kedja = [];
    if (inne) {
      try { inne.pause(); } catch (e) {}
      try { inne.currentTime = 0; } catch (e) {}
    }
    inne = null; inneText = null;
  }
  window.__rostStopp = stopp;
  window.__rostFinns = function (text) { var f = filer(text); return !!(f && f.hel); };

  function spela(id) {
    var a = new Audio('ljud/' + id + '.mp3');
    a.preload = 'auto';
    function vidare() { if (inne === a) { inne = null; nasta(); } }
    a.addEventListener('ended', vidare);
    a.addEventListener('error', vidare);
    inne = a; t0 = Date.now();
    var p = a.play();
    if (p && p.catch) p.catch(function () { /* ljud kräver ett tryck först */ setTimeout(vidare, 0); });
  }

  function nasta() {
    if (kedja.length) { try { spela(kedja.shift()); return; } catch (e) {} }
    inneText = null;
    var rad = ko.shift();
    if (rad) starta(rad.text, rad.ids);
  }

  function starta(text, ids) {
    try {
      inneText = text;
      kedja = ids.slice(1);
      spela(ids[0]);
      return true;
    } catch (e) {
      inne = null; inneText = null; kedja = [];
      return false;
    }
  }

  window.__rost = function (text) {
    var f = filer(text);
    if (!f) return false;
    var ids = f.ids;
    if (!f.hel) try { console.warn('saknar mp3 för en del:', text); } catch (e) {}
    text = String(text).trim();
    if (ledig()) { ko = []; kedja = []; return starta(text, ids); }
    var sista = ko.length ? ko[ko.length - 1].text : inneText;
    if (sista !== text) {
      ko.push({ text: text, ids: ids });
      if (ko.length > MAX_KO) ko.shift();
    }
    return true;
  };
  window.__rostEfter = window.__rost;

  /* En rad som bara gäller just nu (en varning) sägs inte alls om en annan rad hörs. */
  window.__rostOmTyst = function (text) {
    if (!filer(text)) return false;
    if (!ledig() || ko.length) return true;
    return window.__rost(text);
  };

  /* När rösten har läst klart: ingen rad spelas, ingen väntar. */
  function tyst() { return ledig() && !ko.length && !kedja.length; }
  window.__rostTyst = tyst;
  window.__rostNar = function (fn, max) {
    var slut = Date.now() + (max || 30000);
    (function titta() { if (tyst() || Date.now() > slut) fn(); else setTimeout(titta, 150); })();
  };

  /* Ett tryck på sidan låser upp ljudet i iOS/Safari: spela en tyst fil en gång. */
  function ljudStart() {
    try {
      var a = new Audio('ljud/' + (window.__ROST_TYST || Object.keys(ROST)[0] && ROST[Object.keys(ROST)[0]] || '') + '.mp3');
      a.volume = 0;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
      setTimeout(function () { try { a.pause(); } catch (e) {} }, 60);
    } catch (e) {}
    window.removeEventListener('pointerdown', ljudStart);
  }
  window.addEventListener('pointerdown', ljudStart, { once: true });
})();
