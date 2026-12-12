// EPG (now / next) for Iranian channels — XMLTV guides from the
// Sepehr/IRIB and Persiana EPG repos, matched by tvg-id, by alias, or
// by normalized display name. Ported from static/tv/app.js. Loaded
// lazily the first time a channel needs it; failures degrade silently.
var Epg = (function () {
  var SOURCES = [
    'https://raw.githubusercontent.com/Samhouston010/sepehr-irib-epg/main/sepehr.xml',
    'https://raw.githubusercontent.com/Samhouston010/persiana-tv-epg/main/persiana.xml',
  ];
  var ALIASES = {
    '1': 'IRIB1.ir', '2': 'IRIB2.ir', '3': 'IRIB3.ir', '4': 'IRIB4.ir',
    'تهران': 'TehranTV.ir', 'ورزش': 'VarzeshTV.ir', 'خبر': 'IRINN.ir',
    'خبر 2': 'IRINN2.ir', 'نسیم': 'Nasim.ir', 'افق': 'OfoghTV.ir',
    'آموزش': 'AmouzeshTV.ir', 'نمایش': 'NamayeshTV.ir',
    'مستند': 'IRIBMostanad.ir', 'سلامت': 'SalamatTV.ir',
    'پویا': 'PooyaTV.ir', 'امید': 'IRIBOmid.ir', 'فراتر': 'IRIBUHD.ir',
    'آی فیلم': 'iFilmPersian.ir', 'پرشیانا چین': 'China',
    'پرشیانا پادکست': 'Podcast', 'پرشیانا وویاژ': 'Voyage',
  };
  var PLACEHOLDERS = { 'میان برنامه': 1, 'آگهی بازرگانی': 1, 'آرم استیشن': 1, 'آگهی': 1, 'TV guide is not available': 1 };
  var byId = {};
  var nameToId = {};
  var started = false;
  var listeners = [];

  function normalize(name) {
    var n = String(name || '').toLowerCase()
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک')
      .replace(/‌/g, ' ')
      .replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    n = n.replace(/^شبکه\s+/, '');
    var words = { 'یک': '1', 'دو': '2', 'سه': '3', 'چهار': '4', 'پنج': '5' };
    n = n.split(' ').map(function (w) { return words[w] || w; }).join(' ');
    return n.trim();
  }

  function xmltvTime(s, offset) {
    var y = +s.slice(0, 4), mo = +s.slice(4, 6) - 1, d = +s.slice(6, 8);
    var h = +s.slice(8, 10), mi = +s.slice(10, 12), sec = +s.slice(12, 14);
    var sign = offset[0] === '-' ? -1 : 1;
    var offMin = sign * ((+offset.slice(1, 3)) * 60 + (+offset.slice(3, 5)));
    return Date.UTC(y, mo, d, h, mi, sec) - offMin * 60000;
  }

  function decode(t) {
    return String(t || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
  }

  function parse(text) {
    var now = Date.now(), from = now - 3600 * 1000, to = now + 48 * 3600 * 1000;
    var chRe = /<channel id="([^"]*)">([\s\S]*?)<\/channel>/g, m;
    while ((m = chRe.exec(text)) !== null) {
      if (!m[1]) continue;
      var dn = /<display-name[^>]*>([^<]*)<\/display-name>/.exec(m[2]);
      if (!dn) continue;
      var key = normalize(decode(dn[1]));
      if (key && !nameToId[key]) nameToId[key] = m[1];
    }
    var prRe = /<programme start="(\d{14}) ([+-]\d{4})" stop="(\d{14}) ([+-]\d{4})" channel="([^"]*)">\s*<title[^>]*>([^<]*)<\/title>/g;
    while ((m = prRe.exec(text)) !== null) {
      var id = m[5];
      if (!id) continue;
      var start = xmltvTime(m[1], m[2]), stop = xmltvTime(m[3], m[4]);
      if (stop < from || start > to) continue;
      var title = decode(m[6]);
      if (!title) continue;
      (byId[id] = byId[id] || []).push({ start: start, stop: stop, title: title });
    }
    for (var k in byId) if (byId.hasOwnProperty(k)) byId[k].sort(function (a, b) { return a.start - b.start; });
  }

  function isPlaceholder(t) { return !!PLACEHOLDERS[t] || /^\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}$/.test(t); }

  function idFor(c) {
    if (!c) return null;
    if (c.tvgId) { var id = String(c.tvgId).split('@')[0]; if (byId[id]) return id; }
    var key = normalize(c.name);
    if (ALIASES[key] && byId[ALIASES[key]]) return ALIASES[key];
    if (nameToId[key] && byId[nameToId[key]]) return nameToId[key];
    return null;
  }

  function nowNext(c) {
    var id = idFor(c);
    if (!id) return null;
    var list = byId[id], now = Date.now(), cur = null, next = null;
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (isPlaceholder(p.title)) continue;
      if (p.start <= now && now < p.stop) cur = p;
      else if (p.start > now && !next) next = p;
      if (cur && next) break;
    }
    if (!cur && !next) return null;
    return { now: cur, next: next };
  }

  function fetchText(url, ms) {
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', url, true);
      xhr.timeout = ms;
      xhr.onload = function () { if (xhr.status >= 200 && xhr.status < 300) resolve(xhr.responseText); else reject(new Error('HTTP ' + xhr.status)); };
      xhr.onerror = function () { reject(new Error('network')); };
      xhr.ontimeout = function () { reject(new Error('timeout')); };
      xhr.send();
    });
  }

  function ensure() {
    if (started) return;
    started = true;
    SOURCES.reduce(function (p, url) {
      return p.then(function () {
        return fetchText(url, 25000).then(function (t) {
          parse(t);
          for (var i = 0; i < listeners.length; i++) { try { listeners[i](); } catch (e) { /* ignore */ } }
        }, function () { /* this guide is unavailable */ });
      });
    }, Promise.resolve());
  }

  return { ensure: ensure, nowNext: nowNext, onUpdate: function (fn) { listeners.push(fn); }, fetchText: fetchText };
})();
