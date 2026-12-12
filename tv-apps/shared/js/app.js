// ماهواره آنلاین — Smart TV app (Android TV + Samsung Tizen).
//
// Fully client-side like the phone/web apps: the channel catalog is
// data.js (FEEDS + parseM3u + buildFeedRows, generated from the bot's
// catalog), playlists are fetched straight from iptv-org / Persiana /
// darknama, and video goes directly from the TV to the stream's CDN
// (native HLS where the TV has it, hls.js otherwise).
//
// Storage keys are shared with the web apps (msat_lang, msat_favs_v1,
// msat_history_v1) so behaviour and data formats stay identical.
(function () {
  'use strict';

  // ------------------------------------------------------------------
  // Utilities
  // ------------------------------------------------------------------
  function $(id) { return document.getElementById(id); }
  function h(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined && text !== null) el.textContent = text;
    return el;
  }
  var ICONS = {
    home: 'M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z',
    tv: 'M21 6h-7.6l3.3-3.3-.7-.7L12 6 8 2l-.7.7L10.6 6H3a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zm0 13H3V8h18z',
    globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-2.9a15.7 15.7 0 0 0-1.4-3.6A8 8 0 0 1 18.9 8zM12 4c.8 1.2 1.5 2.5 1.9 4h-3.8c.4-1.4 1.1-2.8 1.9-4zM4.3 14a8 8 0 0 1 0-4h3.4a16.5 16.5 0 0 0 0 4zm.8 2h2.9c.3 1.3.8 2.5 1.4 3.6A8 8 0 0 1 5.1 16zM8 8H5.1a8 8 0 0 1 4.3-3.6C8.8 5.5 8.3 6.7 8 8zm4 12c-.8-1.2-1.5-2.5-1.9-4h3.8c-.4 1.4-1.1 2.8-1.9 4zm2.3-6H9.7a14.7 14.7 0 0 1 0-4h4.6a14.7 14.7 0 0 1 0 4zm.3 5.6c.6-1.1 1.1-2.3 1.4-3.6h2.9a8 8 0 0 1-4.3 3.6zm1.8-5.6a16.5 16.5 0 0 0 0-4h3.4a8 8 0 0 1 0 4z',
    radio: 'M3.2 6.3L17.4 1l.7 1.9L8.6 6.4H20a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7.4c0-.4.1-.8.2-1.1zM7.5 18.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM13 12v2h6v-2zm0 4v2h6v-2z',
    star: 'M12 17.3l6.2 3.7-1.6-7 5.4-4.7-7.2-.6L12 2 9.2 8.7 2 9.3l5.4 4.7-1.6 7z',
    starO: 'M22 9.2l-7.2-.6L12 2 9.2 8.6 2 9.2l5.5 4.7L5.8 21 12 17.3l6.2 3.7-1.6-7.1zm-10 6.2l-3.8 2.3 1-4.3-3.3-2.9 4.4-.4 1.7-4 1.7 4 4.4.4-3.3 2.9 1 4.3z',
    search: 'M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 14 15.5l.3.3v.8l5 5 1.5-1.5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z',
    settings: 'M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.3 7.3 0 0 0-1.7-1l-.4-2.6h-4l-.4 2.6a7.3 7.3 0 0 0-1.7 1l-2.5-1-2 3.5L4.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1l.4 2.6h4l.4-2.6c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z',
    play: 'M8 5v14l11-7z',
    pause: 'M6 5h4v14H6zm8 0h4v14h-4z',
    chUp: 'M7.4 15.4L12 10.8l4.6 4.6L18 14l-6-6-6 6z',
    chDown: 'M7.4 8.6L12 13.2l4.6-4.6L18 10l-6 6-6-6z',
    list: 'M3 5h2v2H3zm4 0h14v2H7zM3 11h2v2H3zm4 0h14v2H7zm-4 6h2v2H3zm4 0h14v2H7z',
    swap: 'M7 7h10v3l4-4-4-4v3H5v6h2zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2z',
    moon: 'M12.3 22A10 10 0 0 1 9.8 2.3a8 8 0 0 0 11.9 11.9A10 10 0 0 1 12.3 22z',
    fit: 'M19 12h-2v3h-3v2h5zM7 9h3V7H5v5h2zm14-6H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H3V5h18z',
    hd: 'M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-8 12H9.5v-2h-2v2H6V9h1.5v2.5h2V9H11zm2-6h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4zm1.5 4.5h2v-3h-2z',
    back: 'M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z',
    power: 'M13 3h-2v10h2zm4.8 2.2l-1.4 1.4A6 6 0 1 1 7.6 6.6L6.2 5.2a8 8 0 1 0 11.6 0z',
    backspace: 'M22 3H7c-.7 0-1.2.4-1.6.9L0 12l5.4 8.1c.4.5.9.9 1.6.9h15a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-3 12.6L17.6 17 14 13.4 10.4 17 9 15.6l3.6-3.6L9 8.4 10.4 7l3.6 3.6L17.6 7 19 8.4 15.4 12z',
    space: 'M18 9v4H6V9H4v6h16V9z',
    refresh: 'M17.6 6.4A8 8 0 1 0 19.7 14h-2.1a6 6 0 1 1-1.4-6.2L13 11h7V4z',
    check: 'M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
    lang: 'M12.9 15.1l-2.5-2.5v-.1a17.4 17.4 0 0 0 3.7-6.5H17V4h-7V2H8v2H1v2h11.2A15.7 15.7 0 0 1 9 11.4 15.6 15.6 0 0 1 6.7 8h-2a17.6 17.6 0 0 0 3 4.6l-5.1 5L4 19l5-5 3.1 3.1zm5.6-5.1h-2L12 22h2l1.1-3h4.8l1.1 3h2zm-2.6 7l1.6-4.3 1.6 4.3z',
    trash: 'M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6zM19 4h-3.5l-1-1h-5l-1 1H5v2h14z',
    history: 'M13 3a9 9 0 0 0-9 9H1l3.9 3.9L9 12H6a7 7 0 1 1 2.1 5l-1.4 1.4A9 9 0 1 0 13 3zm-1 5v5l4.3 2.5.7-1.2-3.5-2.1V8z',
    autoplay: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 14.5v-9l6 4.5z',
    grid: 'M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z',
    wifiOff: 'M23.6 7A17 17 0 0 0 12 3c-1.8 0-3.6.3-5.2.8l2.2 2.2c1-.2 2-.3 3-.3a14 14 0 0 1 9.3 3.6zM3.4 2.1L2 3.5l2.1 2.1A17 17 0 0 0 .4 7l11.6 14.5 3.9-4.9 3.6 3.6 1.4-1.4z',
    error: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-2h2zm0-4h-2V7h2z',
    info: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2zm0-8h-2V7h2z',
  };
  function icon(name, cls) {
    var span = document.createElement('span');
    span.innerHTML = '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (ICONS[name] || '') + '"/></svg>';
    return span.firstChild;
  }
  function store(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* full / unavailable */ } }
  function load(key, def) { try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function hashHue(s) { var x = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return Math.abs(x) % 360; }
  function initials(name) {
    var n = String(name || '').replace(/[\(\[].*?[\)\]]/g, '').trim();
    var words = n.split(/\s+/).filter(function (w) { return w && !/^(شبکه|tv|channel|the)$/i.test(w); });
    if (!words.length) words = [n || '?'];
    var a = words[0].charAt(0), b = words.length > 1 ? words[1].charAt(0) : (words[0].charAt(1) || '');
    return (a + (/[a-z]/i.test(b) || /[\u0600-\u06ff]/.test(b) || /\d/.test(b) ? b : '')).toUpperCase();
  }
  // Text used on the coloured tile when a channel has no logo: the
  // channel name itself (typographic logo), trimmed of noise words.
  function shortName(name) {
    var n = displayChannelName({ name: name }).replace(/[\(\[].*?[\)\]]/g, '').replace(/^شبکه\s+/, '').trim();
    if (n.length > 18) n = n.split(/\s+/).slice(0, 2).join(' ');
    return n || initials(name);
  }
  function normText(s) {
    return String(s || '').toLowerCase()
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\u200f\u064b-\u065f]/g, '')
      .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
      .replace(/\s+/g, ' ').trim();
  }
  function xhrText(url, ms) { return Epg.fetchText(url, ms || 15000); }

  // ------------------------------------------------------------------
  // i18n
  // ------------------------------------------------------------------
  var lang = 'fa';
  function S(key, vars) {
    var s = (I18N[lang] && I18N[lang][key]) || I18N.fa[key] || key;
    if (vars) for (var k in vars) if (vars.hasOwnProperty(k)) s = s.replace('{' + k + '}', vars[k]);
    return s;
  }
  function num(n) {
    try { return Number(n || 0).toLocaleString(NUM_LOCALES[lang] || 'fa-IR'); } catch (e) { return String(n); }
  }
  function digits(s) {
    if (lang === 'fa') return String(s).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.charAt(+d); });
    if (lang === 'ar') return String(s).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(+d); });
    return String(s);
  }
  function fmtTime(ts) {
    var d = new Date(ts);
    var hh = d.getHours(), mm = d.getMinutes();
    return digits((hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm);
  }

  // ------------------------------------------------------------------
  // Persistent state
  // ------------------------------------------------------------------
  var LANG_KEY = 'msat_lang', FAV_KEY = 'msat_favs_v1', HIST_KEY = 'msat_history_v1';
  var SET_KEY = 'msat_tv_settings', LAST_KEY = 'msat_tv_last', FEEDCACHE_KEY = 'msat_tv_feedcache_v1';
  var settings = load(SET_KEY, {}) || {};
  if (!settings.fit) settings.fit = 'contain';
  var favorites = [];
  var history = [];
  (function () {
    var f = load(FAV_KEY, []);
    favorites = Array.isArray(f) ? f.filter(function (c) { return c && c.id && c.url; }) : [];
    var hs = load(HIST_KEY, []);
    history = Array.isArray(hs) ? hs.filter(function (c) { return c && c.url && c.name; }) : [];
  })();
  function snapshot(c) { return { id: c.id, feed: c.feed, name: c.name, logo: c.logo || '', group: c.group || '', url: c.url, tvgId: c.tvgId || null }; }
  function isFav(c) { for (var i = 0; i < favorites.length; i++) if (favorites[i].id === c.id) return true; return false; }
  function toggleFav(c) {
    var was = isFav(c);
    if (was) favorites = favorites.filter(function (x) { return x.id !== c.id; });
    else favorites.unshift(snapshot(c));
    store(FAV_KEY, favorites);
    toast(was ? S('favRemoved') : S('favAdded'), was ? 'starO' : 'star');
    libDirty = true;
    refreshFavMarks();
    return !was;
  }
  function pushHistory(c) {
    history = history.filter(function (x) { return x.url !== c.url; });
    var s = snapshot(c); s.ts = Date.now();
    history.unshift(s);
    if (history.length > 30) history.length = 30;
    store(HIST_KEY, history);
    store(LAST_KEY, s);
    libDirty = true;
  }

  // ------------------------------------------------------------------
  // Catalog
  // ------------------------------------------------------------------
  var video = $('video');
  var NATIVE_HLS = false;
  try { NATIVE_HLS = !!video.canPlayType && video.canPlayType('application/vnd.apple.mpegurl') !== ''; } catch (e) { NATIVE_HLS = false; }
  // Tizen and Android WebView play HLS natively and are not bound by
  // CORS there, so the no-CORS hosts stay visible on those platforms.
  var HLSJS = !!(window.Hls && window.Hls.isSupported && window.Hls.isSupported());
  var TOPIC_FEEDS = { news: 'railNews', sports: 'railSports', movies: 'railMovies', music: 'railMusic', entertainment: 'railEnt' };
  var POPULAR = ['us', 'uk', 'tr', 'de', 'fr', 'ae', 'sa', 'af', 'iq', 'az', 'ru', 'in', 'ca', 'it', 'es', 'qa', 'cn', 'am', 'tj', 'kw'];
  var REGION_FIX = { uk: 'GB' };
  var hiddenSet = {};
  var feedCache = {};
  var inflight = {};
  var persisted = load(FEEDCACHE_KEY, {}) || {};

  function visibleRows(rows) {
    return rows.filter(function (c) {
      if (c.tier !== 'https' && Platform.name === 'web') return false;
      if (hiddenSet[c.feed + '|' + c.url]) return false;
      if (!NATIVE_HLS && isNoCorsUrl(c.url)) return false;
      return true;
    });
  }
  function fetchFeed(key, force) {
    var c = feedCache[key];
    if (c && !force && Date.now() - c.at < REFRESH_AFTER_S * 1000) return Promise.resolve(c.rows);
    if (inflight[key]) return inflight[key];
    var def = FEEDS[key];
    if (!def) return Promise.resolve([]);
    var sources = def.sources || [{ key: key, url: def.url }];
    var texts = {}, okCount = 0;
    var p = Promise.all(sources.map(function (src) {
      return xhrText(src.url, 15000).then(function (t) { texts[src.key] = t; okCount++; }, function () { /* one source failed */ });
    })).then(function () {
      delete inflight[key];
      if (!okCount) {
        if (persisted[key]) return visibleRows(persisted[key].rows);
        if (c) return c.rows;
        throw new Error('feed failed');
      }
      var rows = visibleRows(buildFeedRows(key, texts));
      feedCache[key] = { rows: rows, at: Date.now() };
      if (key === 'fas' || key === 'radio') {
        persisted[key] = { rows: rows, at: Date.now() };
        store(FEEDCACHE_KEY, persisted);
      }
      return rows;
    }, function (e) { delete inflight[key]; throw e; });
    inflight[key] = p;
    return p;
  }
  function cachedRows(key) {
    if (feedCache[key]) return feedCache[key].rows;
    if (persisted[key] && persisted[key].rows) return visibleRows(persisted[key].rows);
    return null;
  }
  // Rails look best with real logos and HD first.
  function railOrder(rows) {
    return rows.map(function (c, i) {
      var q = channelQuality(c);
      var score = (c.logo ? 0 : 100) + (q && q.height >= 720 ? 0 : 10) + i / 10000;
      return { c: c, s: score };
    }).sort(function (a, b) { return a.s - b.s; }).map(function (x) { return x.c; });
  }
  function countryKeys() {
    return fetchableFeeds().filter(function (k) { return k !== 'fas' && k !== 'radio' && !TOPIC_FEEDS[k]; });
  }
  var regionNames = null;
  function feedInfo(key) {
    if (key === 'fas') return { flag: '🇮🇷', name: S('railIran'), code: 'IR' };
    if (key === 'radio') return { flag: '📻', name: S('navRadio'), code: '' };
    if (TOPIC_FEEDS[key]) return { flag: '', name: S(TOPIC_FEEDS[key]), code: '' };
    var label = (FEEDS[key] && FEEDS[key].label) || key;
    var sp = label.indexOf(' ');
    var flag = sp > 0 ? label.slice(0, sp) : '';
    var name = sp > 0 ? label.slice(sp + 1) : label;
    var code = REGION_FIX[key] || key.toUpperCase();
    if (lang !== 'fa' && code.length === 2) {
      try {
        if (!regionNames && window.Intl && Intl.DisplayNames) regionNames = new Intl.DisplayNames([NUM_LOCALES[lang]], { type: 'region' });
        if (regionNames) { var n = regionNames.of(code); if (n && n !== code) name = n; }
      } catch (e) { /* keep Persian name */ }
    }
    return { flag: flag, name: name, code: code };
  }

  // ------------------------------------------------------------------
  // Cards
  // ------------------------------------------------------------------
  function artInto(box, c, big) {
    box.innerHTML = '';
    var fallback = function () {
      box.innerHTML = '';
      var hue = hashHue(c.name);
      box.classList.add('noart');
      box.style.background = 'linear-gradient(135deg, hsl(' + hue + ',62%,42%), hsl(' + ((hue + 40) % 360) + ',70%,24%))';
      var label = shortName(c.name);
      var t = h('span', 'initials', label);
      t.className += label.length <= 6 ? ' l1' : label.length <= 12 ? ' l2' : ' l3';
      box.appendChild(t);
    };
    box.classList.remove('noart');
    box.style.background = '';
    if (c.logo) {
      var img = new Image();
      img.alt = '';
      img.onerror = fallback;
      img.src = c.logo;
      box.appendChild(img);
    } else fallback();
    return box;
  }
  function qualityTag(c, cls) {
    var q = channelQuality(c);
    if (!q || !q.label) return null;
    var t = h('span', 'tag ' + (q.height >= 2160 ? 'uhd' : q.height >= 720 ? 'hd' : '') + (cls ? ' ' + cls : ''), q.label === 'SD' ? 'SD' : q.label);
    if (q.height >= 720 && q.height < 2160) t.textContent = q.height >= 1080 ? 'FHD' : 'HD';
    return t;
  }
  var playingId = null;
  function channelCard(c, list, opts) {
    opts = opts || {};
    var card = h('div', 'card f' + (opts.radio ? ' radio' : ''));
    var art = h('div', 'card-art');
    artInto(art, c);
    var badges = h('div', 'card-badges');
    var qt = qualityTag(c);
    if (qt) badges.appendChild(qt);
    art.appendChild(badges);
    if (opts.num) art.appendChild(h('span', 'card-num ltr', digits(opts.num)));
    if (isFav(c)) art.appendChild(icon('star', 'card-fav'));
    if (playingId === c.id) { card.classList.add('playing'); art.appendChild(eqEl()); }
    card.appendChild(art);
    card.appendChild(h('div', 'card-name', displayChannelName(c)));
    var sub = h('div', 'card-sub', opts.sub !== undefined ? opts.sub : (c.group || ''));
    card.appendChild(sub);
    card._item = { type: 'channel', c: c, list: list };
    card._sub = sub;
    card._activate = function () { Player.play(c, list); };
    card.setAttribute('data-cid', c.id);
    return card;
  }
  function eqEl() { var e = h('span', 'eq'); e.innerHTML = '<i></i><i></i><i></i>'; return e; }
  function moreCard(label, sub, onOpen) {
    var card = h('div', 'card f more');
    var art = h('div', 'card-art');
    art.appendChild(icon('grid'));
    art.appendChild(h('span', '', label));
    card.appendChild(art);
    card.appendChild(h('div', 'card-name', ''));
    card.appendChild(h('div', 'card-sub', sub || ''));
    card._item = { type: 'more', title: label, sub: sub };
    card._activate = onOpen;
    return card;
  }
  function countryCard(key) {
    var info = feedInfo(key);
    var card = h('div', 'card f country');
    var art = h('div', 'card-art');
    art.appendChild(h('div', 'flag', info.flag || '🌐'));
    art.appendChild(h('div', 'ccode ltr', info.code));
    card.appendChild(art);
    card.appendChild(h('div', 'card-name', info.name));
    card.appendChild(h('div', 'card-sub', ''));
    card._item = { type: 'country', key: key, info: info };
    card._activate = function () { openBrowse({ kind: 'feed', key: key }); };
    return card;
  }
  function skeletonCards(parent, n, radio) {
    for (var i = 0; i < n; i++) {
      var card = h('div', 'card sk' + (radio ? ' radio' : ''));
      card.appendChild(h('div', 'card-art skel'));
      card.appendChild(h('div', 'sk-line skel'));
      card.appendChild(h('div', 'sk-line s skel'));
      parent.appendChild(card);
    }
  }
  function refreshFavMarks() {
    var cards = document.querySelectorAll('.card[data-cid]');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i], c = card._item && card._item.c;
      if (!c) continue;
      var art = card.firstChild, star = art.querySelector('.card-fav');
      if (isFav(c) && !star) art.appendChild(icon('star', 'card-fav'));
      else if (!isFav(c) && star) art.removeChild(star);
    }
  }
  function refreshPlayingMarks() {
    var cards = document.querySelectorAll('.card[data-cid]');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i], on = card.getAttribute('data-cid') === playingId;
      var eq = card.firstChild.querySelector('.eq');
      card.classList.toggle('playing', on);
      if (on && !eq) card.firstChild.appendChild(eqEl());
      if (!on && eq) card.firstChild.removeChild(eq);
    }
  }

  // ------------------------------------------------------------------
  // Shell: rail, views, clock
  // ------------------------------------------------------------------
  var appEl = $('app'), railEl = $('rail');
  var NAV = [
    { id: 'home', icon: 'home', label: 'navHome' },
    { id: 'live', icon: 'tv', label: 'navLive' },
    { id: 'countries', icon: 'globe', label: 'navCountries' },
    { id: 'radio', icon: 'radio', label: 'navRadio' },
    { id: 'fav', icon: 'star', label: 'navFav' },
    { id: 'search', icon: 'search', label: 'navSearch' },
    { id: 'settings', icon: 'settings', label: 'navSettings' },
  ];
  var navEls = {};
  var activeNav = 'home';
  function buildRail() {
    var box = $('railItems');
    box.innerHTML = '';
    box.setAttribute('data-sec', 'nav');
    box.setAttribute('data-list', 'v');
    box.setAttribute('data-trap', '');
    NAV.forEach(function (n) {
      var it = h('div', 'rail-item f' + (n.id === activeNav ? ' active' : ''));
      it.appendChild(icon(n.icon));
      it.appendChild(h('span', 'lbl', S(n.label)));
      it._activate = function () { onNav(n.id); };
      navEls[n.id] = it;
      box.appendChild(it);
    });
    $('railBrand').textContent = S('appName');
    $('railFoot').textContent = S('version') + ' ' + digits(Platform.version());
    Nav.remember('nav', navEls[activeNav]);
  }
  function setActiveNav(id) {
    activeNav = id;
    for (var k in navEls) if (navEls.hasOwnProperty(k)) navEls[k].classList.toggle('active', k === id);
    Nav.remember('nav', navEls[id]);
  }
  function onNav(id) {
    if (id === 'home') showView('home', {}, true);
    else if (id === 'live') openBrowse({ kind: 'feed', key: 'fas' }, true);
    else if (id === 'radio') openBrowse({ kind: 'feed', key: 'radio' }, true);
    else if (id === 'fav') openBrowse({ kind: 'fav' }, true);
    else if (id === 'countries') showView('countries', {}, true);
    else if (id === 'search') showView('search', {}, true);
    else if (id === 'settings') showView('settings', {}, true);
  }
  Nav.onChange(function (el) {
    var inRail = railEl.contains(el);
    railEl.classList.toggle('open', inRail);
    appEl.classList.toggle('nav-open', inRail);
    if (curView === 'home' && el._item && $('view-home').contains(el)) scheduleHero(el._item);
  });

  var views = {
    home: { el: $('view-home'), enter: enterHome },
    browse: { el: $('view-browse'), enter: enterBrowse },
    countries: { el: $('view-countries'), enter: enterCountries },
    search: { el: $('view-search'), enter: enterSearch },
    settings: { el: $('view-settings'), enter: enterSettings },
  };
  var curView = null, curOpts = {}, viewStack = [];
  function showView(name, opts, fromNav) {
    if (fromNav) viewStack = [];
    else if (curView && (curView !== name || JSON.stringify(curOpts) !== JSON.stringify(opts))) {
      viewStack.push({ name: curView, opts: curOpts, focus: Nav.cur && views[curView].el.contains(Nav.cur) ? Nav.cur : null });
    }
    switchTo(name, opts);
    var focusEl = views[name].enter(opts || {});
    setActiveNav(navIdFor(name, opts || {}));
    awaitingFocus = null;
    if (focusEl) Nav.focus(focusEl);
    else { awaitingFocus = name; Nav.blur(); railEl.classList.remove('open'); appEl.classList.remove('nav-open'); }
  }
  var awaitingFocus = null;
  function navIdFor(name, opts) {
    if (name !== 'browse') return name;
    if (opts.kind === 'fav') return 'fav';
    if (opts.kind === 'history') return 'home';
    if (opts.key === 'fas') return opts.group ? 'home' : 'live';
    if (opts.key === 'radio') return 'radio';
    if (TOPIC_FEEDS[opts.key]) return 'home';
    return 'countries';
  }
  function switchTo(name, opts) {
    for (var k in views) if (views.hasOwnProperty(k)) views[k].el.classList.toggle('shown', k === name);
    curView = name;
    curOpts = opts || {};
    Nav.setRoots([railEl, views[name].el]);
  }
  function goBackView() {
    if (!viewStack.length) return false;
    var prev = viewStack.pop();
    switchTo(prev.name, prev.opts);
    var f = views[prev.name].enter(prev.opts, true);
    if (prev.focus && document.body.contains(prev.focus)) f = prev.focus;
    setActiveNav(navIdFor(prev.name, prev.opts));
    if (f) Nav.focus(f);
    return true;
  }
  function focusRail() { Nav.focus(navEls[activeNav]); }

  function tickClock() {
    var now = new Date();
    var t = fmtTime(now.getTime());
    $('clockTime').textContent = t;
    $('osdClock').textContent = t;
    try {
      $('clockDate').textContent = now.toLocaleDateString(NUM_LOCALES[lang], { weekday: 'long', day: 'numeric', month: 'long' });
    } catch (e) { $('clockDate').textContent = ''; }
  }

  // ------------------------------------------------------------------
  // Home
  // ------------------------------------------------------------------
  var homeDirty = true, libDirty = false;
  var homeBuilt = false;
  var homeRails = $('homeRails');
  function railRow(id, title, countText) {
    var row = h('div', 'rail-row');
    row.setAttribute('data-sec', 'rail-' + id);
    var t = h('div', 'rail-title', title);
    if (countText) t.appendChild(h('span', 'count', countText));
    row.appendChild(t);
    var vp = h('div', 'hs-vp');
    var track = h('div', 'hs-track');
    track.setAttribute('data-list', 'h');
    vp.appendChild(track);
    row.appendChild(vp);
    row._track = track;
    row._title = t;
    return row;
  }
  function fillChannelRail(row, rows, title, openOpts, max, radio) {
    var track = row._track;
    track.innerHTML = '';
    var list = rows;
    var shown = rows.slice(0, max || 20);
    shown.forEach(function (c) { track.appendChild(channelCard(c, list, { radio: radio })); });
    if (openOpts && rows.length > shown.length) {
      track.appendChild(moreCard(S('seeAll'), S('channelsN', { n: num(rows.length) }), function () { openBrowse(openOpts); }));
    }
    if (row._title.querySelector('.count')) row._title.querySelector('.count').textContent = S('channelsN', { n: num(rows.length) });
    else if (rows.length > shown.length) row._title.appendChild(h('span', 'count', S('channelsN', { n: num(rows.length) })));
  }
  function lazyRail(id, title, key, opts) {
    var row = railRow(id, title);
    skeletonCards(row._track, 8, opts && opts.radio);
    var rows = cachedRows(key);
    var fill = function (rs) {
      if (!rs.length) { row.parentNode && row.parentNode.removeChild(row); return; }
      var hadFocus = Nav.cur && row.contains(Nav.cur);
      var ordered = opts && opts.keepOrder ? rs : railOrder(rs);
      fillChannelRail(row, ordered, title, { kind: 'feed', key: key }, opts && opts.max, opts && opts.radio);
      if (hadFocus) Nav.focus(row._track.querySelector('.f'));
    };
    if (rows) fill(rows);
    fetchFeed(key).then(function (rs) { if (!rows || rs.length !== rows.length) fill(rs); }, function () { if (!rows) row.parentNode && row.parentNode.removeChild(row); });
    return row;
  }
  function buildHome() {
    var keepSec = Nav.cur && homeRails.contains(Nav.cur) ? (Nav.cur.closest('[data-sec]') || {}).getAttribute && Nav.cur.closest('[data-sec]').getAttribute('data-sec') : null;
    homeRails.innerHTML = '';
    libSlot = h('div');
    homeRails.appendChild(libSlot);
    refreshLibraryRails();
    // Iran: the full feed, then its biggest groups as their own rails.
    var iran = railRow('fas', S('railIran'));
    skeletonCards(iran._track, 8);
    homeRails.appendChild(iran);
    var groupSlot = h('div');
    homeRails.appendChild(groupSlot);
    var fillIran = function (rows) {
      var hadFocus = (Nav.cur && iran.contains(Nav.cur)) || (!userInteracted && curView === 'home');
      fillChannelRail(iran, railOrder(rows), S('railIran'), { kind: 'feed', key: 'fas' }, 24);
      if (hadFocus) Nav.focus(iran._track.querySelector('.f'));
      groupSlot.innerHTML = '';
      groupsOf(rows).slice(0, 4).forEach(function (g) {
        var gr = railRow('g-' + g.name, g.name);
        fillChannelRail(gr, railOrder(g.rows), g.name, { kind: 'feed', key: 'fas', group: g.name }, 16);
        groupSlot.appendChild(gr);
      });
    };
    var cached = cachedRows('fas');
    if (cached) fillIran(cached);
    fetchFeed('fas').then(function (rows) { if (!cached || rows.length !== cached.length) fillIran(rows); updateFirstHero(); }, function () {
      if (!cached) {
        iran._track.innerHTML = '';
        var retry = h('div', 'btn f primary');
        retry.appendChild(icon('refresh'));
        retry.appendChild(h('span', '', S('retry')));
        retry._activate = function () { homeDirty = true; enterHome(); };
        retry._item = { type: 'msg', title: S('loadFail'), sub: S('loadFailSub') };
        iran._track.appendChild(retry);
      }
    });
    homeRails.appendChild(lazyRail('radio', S('railRadio'), 'radio', { radio: true, max: 20, keepOrder: false }));
    var cr = railRow('countries', S('railCountries'));
    POPULAR.filter(function (k) { return FEEDS[k]; }).slice(0, 16).forEach(function (k) { cr._track.appendChild(countryCard(k)); });
    cr._track.appendChild(moreCard(S('seeAll'), S('countriesSub'), function () { showView('countries', {}); }));
    homeRails.appendChild(cr);
    ['news', 'sports', 'movies', 'music', 'entertainment'].forEach(function (k) {
      if (FEEDS[k]) homeRails.appendChild(lazyRail(k, S(TOPIC_FEEDS[k]), k, { max: 20 }));
    });
    Nav.resetTrack(homeRails);
    homeBuilt = true;
    homeDirty = false;
    if (keepSec) {
      var sec = homeRails.querySelector('[data-sec="' + keepSec + '"]');
      if (sec && sec.querySelector('.f')) Nav.focus(sec.querySelector('.f'));
    }
  }
  // "Continue watching" + "My favorites" are rebuilt in place (the
  // other rails and their scroll positions are left untouched).
  var libSlot = null;
  function refreshLibraryRails() {
    if (!libSlot) return;
    var focusId = Nav.cur && libSlot.contains(Nav.cur) && Nav.cur._item && Nav.cur._item.c ? Nav.cur._item.c.id : null;
    var focusSec = focusId ? Nav.cur.closest('[data-sec]').getAttribute('data-sec') : null;
    libSlot.innerHTML = '';
    Nav.forget('rail-continue'); Nav.forget('rail-fav');
    if (history.length) {
      var r1 = railRow('continue', S('railContinue'));
      fillChannelRail(r1, history.slice(), null, { kind: 'history' }, 20);
      libSlot.appendChild(r1);
    }
    if (favorites.length) {
      var r2 = railRow('fav', S('railFav'));
      fillChannelRail(r2, favorites.slice(), null, { kind: 'fav' }, 20);
      libSlot.appendChild(r2);
    }
    libDirty = false;
    if (focusId) {
      var sec = libSlot.querySelector('[data-sec="' + focusSec + '"]');
      var t = sec && (sec.querySelector('[data-cid="' + cssEsc(focusId) + '"]') || sec.querySelector('.f'));
      Nav.focus(t || homeRails.querySelector('.f'));
    }
  }
  function groupsOf(rows) {
    var map = {}, order = [];
    rows.forEach(function (c) {
      var g = (c.group || '').trim();
      if (!g || /^(همه|all|undefined)$/i.test(g)) return;
      if (!map[g]) { map[g] = []; order.push(g); }
      map[g].push(c);
    });
    return order.map(function (g) { return { name: g, rows: map[g] }; })
      .filter(function (g) { return g.rows.length >= 4; })
      .sort(function (a, b) { return b.rows.length - a.rows.length; });
  }
  function enterHome(opts, restoring) {
    if (homeDirty || !homeBuilt) buildHome();
    else if (libDirty) refreshLibraryRails();
    if (restoring) return null;
    var first = Nav.recall('rail-fas') || homeRails.querySelector('.f');
    if (!first) { updateFirstHero(); return navEls.home; }
    return first;
  }
  function updateFirstHero() {
    if (curView !== 'home') return;
    if (Nav.cur && Nav.cur._item && homeRails.contains(Nav.cur)) { setHero(Nav.cur._item); return; }
    var f = homeRails.querySelector('.f');
    setHero(f && f._item ? f._item : null);
  }

  // Hero
  var heroTimer = null, heroItem = null;
  function scheduleHero(item) {
    if (item === heroItem) return;
    if (heroTimer) clearTimeout(heroTimer);
    heroTimer = setTimeout(function () { setHero(item); }, 140);
  }
  function setHero(item) {
    heroItem = item;
    var art = $('heroArt'), info = $('heroInfo');
    art.classList.add('swap'); info.classList.add('swap');
    setTimeout(function () {
      renderHero(item);
      art.classList.remove('swap'); info.classList.remove('swap');
    }, 160);
  }
  function renderHero(item) {
    var art = $('heroArt'), kicker = $('heroKicker'), title = $('heroTitle'), meta = $('heroMeta'), epg = $('heroEpg'), hint = $('heroHint');
    kicker.innerHTML = ''; meta.innerHTML = ''; epg.innerHTML = ''; hint.innerHTML = '';
    art.innerHTML = ''; art.style.background = ''; art.classList.remove('noart');
    art.hidden = false;
    var tint = $('heroTint');
    if (!item) {
      title.textContent = S('heroWelcome');
      epg.appendChild(h('div', 'hero-desc', S('heroWelcomeSub')));
      var logo = new Image(); logo.src = 'img/logo-512.png'; logo.style.maxWidth = '100%'; logo.style.maxHeight = '100%';
      art.appendChild(logo); art.style.background = 'none';
      tint.style.background = 'radial-gradient(ellipse at 30% 0%, rgba(200,16,46,0.55), rgba(0,0,0,0) 60%)';
      return;
    }
    if (item.type === 'channel') {
      var c = item.c;
      var hue = hashHue(c.name);
      tint.style.background = 'radial-gradient(ellipse at ' + (Nav.isRtl() ? '15%' : '85%') + ' 20%, hsla(' + hue + ',75%,45%,0.55), rgba(0,0,0,0) 60%)';
      var lp = h('span', 'live-pill'); lp.appendChild(h('i')); lp.appendChild(document.createTextNode(S('live')));
      kicker.appendChild(lp);
      kicker.appendChild(h('span', '', c.feed === 'radio' ? S('navRadio') : feedInfo(c.feed).name));
      title.textContent = displayChannelName(c);
      var qt = qualityTag(c); if (qt) meta.appendChild(qt);
      if (c.group) meta.appendChild(h('span', '', c.group));
      if (isFav(c)) { var st = icon('star'); st.style.color = 'var(--gold)'; meta.appendChild(st); }
      fillEpg(epg, c, true);
      if (!epg.firstChild) epg.appendChild(h('div', 'hero-desc', S('tagline')));
      artInto(art, c, true);
      hint.appendChild(h('span', 'kbd', 'OK')); hint.appendChild(h('span', '', S('hintPlay')));
    } else if (item.type === 'country') {
      tint.style.background = 'radial-gradient(ellipse at 20% 20%, hsla(' + hashHue(item.key) + ',70%,45%,0.5), rgba(0,0,0,0) 60%)';
      kicker.appendChild(h('span', '', S('kickerCountry')));
      title.textContent = item.info.name;
      var cr = cachedRows(item.key);
      epg.appendChild(h('div', 'hero-desc', cr ? S('channelsN', { n: num(cr.length) }) : S('countriesSub')));
      var flag = h('div', 'flag', item.info.flag || '🌐'); flag.style.fontSize = '10rem';
      art.style.background = 'linear-gradient(150deg, var(--surface3), var(--surface))';
      art.appendChild(flag);
      hint.appendChild(h('span', 'kbd', 'OK')); hint.appendChild(h('span', '', S('hintOpen')));
    } else {
      tint.style.background = 'radial-gradient(ellipse at 30% 0%, rgba(200,16,46,0.45), rgba(0,0,0,0) 60%)';
      title.textContent = item.title || '';
      if (item.sub) epg.appendChild(h('div', 'hero-desc', item.sub));
      art.hidden = true;
      hint.appendChild(h('span', 'kbd', 'OK')); hint.appendChild(h('span', '', S('hintOpen')));
    }
  }
  function fillEpg(box, c, withNext) {
    box.innerHTML = '';
    Epg.ensure();
    var nn = Epg.nowNext(c);
    if (!nn) return false;
    if (nn.now) {
      box.appendChild(h('div', 'epg-now-title', nn.now.title));
      var row = h('div', 'epg-row');
      row.appendChild(h('span', 'ltr', fmtTime(nn.now.start)));
      var pr = h('div', 'progress'), bar = h('i');
      var pct = Math.max(0, Math.min(100, (Date.now() - nn.now.start) / (nn.now.stop - nn.now.start) * 100));
      bar.style.width = pct.toFixed(1) + '%';
      pr.appendChild(bar);
      row.appendChild(pr);
      row.appendChild(h('span', 'ltr', fmtTime(nn.now.stop)));
      box.appendChild(row);
    }
    if (withNext && nn.next) {
      var nx = h('div', 'epg-next');
      nx.appendChild(h('b', '', S('epgNext') + ' · ' + fmtTime(nn.next.start) + '  '));
      nx.appendChild(document.createTextNode(nn.next.title));
      box.appendChild(nx);
    }
    return true;
  }
  Epg.onUpdate(function () {
    if (curView === 'home' && heroItem) renderHero(heroItem);
    if (Player.isOpen()) Player.refreshEpg();
  });

  // ------------------------------------------------------------------
  // Browse (feed / group / favorites / history)
  // ------------------------------------------------------------------
  var browse = { rows: [], filtered: [], rendered: 0, group: '', opts: null };
  var browseGrid = $('browseGrid'), browseTrack = $('browseTrack');
  browseGrid.setAttribute('data-list', 'grid');
  browseGrid.setAttribute('data-sec', 'browse-grid');
  browseGrid._onEnd = function () { renderBrowsePage(); };
  function openBrowse(opts, fromNav) { showView('browse', opts, fromNav); }
  function enterBrowse(opts, restoring) {
    browse.opts = opts;
    var kicker = $('browseKicker'), title = $('browseTitle'), sub = $('browseSub');
    if (restoring && browse.rendered) return null;
    browseGrid.innerHTML = '';
    browse.rendered = 0;
    Nav.resetTrack(browseTrack);
    Nav.forget('browse-grid');
    $('browseFiltersVp').hidden = true;
    $('browseBody').classList.remove('with-filters');
    browse.group = opts.group || '';
    if (opts.kind === 'fav') {
      kicker.textContent = S('kickerLibrary'); title.textContent = S('navFav');
      setBrowseRows(favorites.slice(), { empty: S('noFav'), emptySub: S('noFavSub'), emptyIcon: 'star' });
      return browseGrid.querySelector('.f');
    }
    if (opts.kind === 'history') {
      kicker.textContent = S('kickerLibrary'); title.textContent = S('railContinue');
      setBrowseRows(history.slice(), { empty: S('noHistory'), emptyIcon: 'history' });
      return browseGrid.querySelector('.f');
    }
    var info = feedInfo(opts.key);
    kicker.textContent = opts.key === 'fas' || opts.key === 'radio' ? S('kickerChannels') : TOPIC_FEEDS[opts.key] ? S('kickerCategory') : S('kickerCountry');
    title.textContent = (info.flag && opts.key !== 'fas' && opts.key !== 'radio' ? info.flag + '  ' : '') + info.name;
    sub.textContent = S('loading');
    var cached = cachedRows(opts.key);
    var apply = function (rows) {
      var hadFocus = (Nav.cur && $('view-browse').contains(Nav.cur)) || awaitingFocus === 'browse';
      setBrowseRows(rows, { groups: opts.key !== 'radio' });
      if (hadFocus) { awaitingFocus = null; var f = browseGrid.querySelector('.f') || firstFilter(); if (f) Nav.focus(f); }
    };
    if (cached) setBrowseRows(cached, { groups: opts.key !== 'radio' });
    else skeletonCards(browseGrid, 18);
    fetchFeed(opts.key).then(function (rows) {
      if (curView !== 'browse' || browse.opts !== opts) return;
      if (!cached || cached.length !== rows.length) apply(rows);
    }, function () {
      if (curView !== 'browse' || browse.opts !== opts || cached) return;
      browseGrid.innerHTML = '';
      sub.textContent = '';
      var es = emptyState('wifiOff', S('loadFail'), S('loadFailSub'));
      var btn = h('div', 'btn f primary'); btn.appendChild(icon('refresh')); btn.appendChild(h('span', '', S('retry')));
      btn._activate = function () { enterBrowse(opts); var f = browseGrid.querySelector('.f'); if (f) Nav.focus(f); };
      es.appendChild(btn);
      browseGrid.appendChild(es);
      if (awaitingFocus === 'browse' || !Nav.cur) { awaitingFocus = null; Nav.focus(btn); }
    });
    return cached ? (browseGrid.querySelector('.f') || firstFilter()) : null;
  }
  function firstFilter() { return $('browseFilters').querySelector('.chip.active') || $('browseFilters').querySelector('.f'); }
  function emptyState(ic, t, s) {
    var es = h('div', 'empty-state');
    es.style.width = '100%';
    es.appendChild(icon(ic));
    es.appendChild(h('div', 't', t));
    if (s) es.appendChild(h('div', 's', s));
    return es;
  }
  function setBrowseRows(rows, o) {
    o = o || {};
    browse.rows = rows;
    var groups = o.groups ? groupsOf(rows) : [];
    var fv = $('browseFiltersVp'), ft = $('browseFilters');
    if (groups.length >= 2) {
      fv.hidden = false;
      $('browseBody').classList.add('with-filters');
      ft.innerHTML = '';
      ft.setAttribute('data-list', 'h');
      ft.setAttribute('data-sec', 'browse-filters');
      Nav.resetTrack(ft);
      var mk = function (label, g) {
        var ch = h('div', 'chip f' + (browse.group === g ? ' active' : ''), label);
        ch._activate = function () {
          browse.group = g;
          var cs = ft.querySelectorAll('.chip');
          for (var i = 0; i < cs.length; i++) cs[i].classList.toggle('active', cs[i] === ch);
          applyBrowseFilter();
        };
        ft.appendChild(ch);
      };
      mk(S('allChannels') + ' · ' + num(rows.length), '');
      groups.slice(0, 30).forEach(function (g) { mk(g.name + ' · ' + num(g.rows.length), g.name); });
    } else {
      fv.hidden = true;
      $('browseBody').classList.remove('with-filters');
      if (!groups.some(function (g) { return g.name === browse.group; })) browse.group = '';
    }
    applyBrowseFilter(o);
  }
  function applyBrowseFilter(o) {
    o = o || {};
    var g = browse.group;
    browse.filtered = g ? browse.rows.filter(function (c) { return (c.group || '').trim() === g; }) : browse.rows;
    browseGrid.innerHTML = '';
    browse.rendered = 0;
    Nav.resetTrack(browseTrack);
    Nav.forget('browse-grid');
    $('browseSub').textContent = S('channelsN', { n: num(browse.filtered.length) }) + (g ? ' · ' + g : '');
    if (!browse.filtered.length) {
      browseGrid.appendChild(emptyState(o.emptyIcon || 'tv', o.empty || S('empty'), o.emptySub || ''));
      return;
    }
    renderBrowsePage();
  }
  function renderBrowsePage() {
    var list = browse.filtered;
    if (browse.rendered >= list.length) return;
    var next = list.slice(browse.rendered, browse.rendered + 48);
    var radio = browse.opts && browse.opts.key === 'radio';
    for (var i = 0; i < next.length; i++) {
      browseGrid.appendChild(channelCard(next[i], list, { num: browse.rendered + i + 1, radio: false, sub: radio ? '' : undefined }));
    }
    browse.rendered += next.length;
  }

  // ------------------------------------------------------------------
  // Countries
  // ------------------------------------------------------------------
  var countriesGrid = $('countriesGrid');
  countriesGrid.setAttribute('data-list', 'grid');
  countriesGrid.setAttribute('data-sec', 'countries');
  var countriesLang = null;
  function enterCountries(opts, restoring) {
    $('countriesKicker').textContent = S('kickerExplore');
    $('countriesTitle').textContent = S('countriesTitle');
    var keys = countryKeys();
    $('countriesSub').textContent = S('countriesSub');
    if (countriesLang !== lang) {
      countriesLang = lang;
      countriesGrid.innerHTML = '';
      Nav.resetTrack($('countriesTrack'));
      var pop = POPULAR.filter(function (k) { return FEEDS[k]; });
      var rest = keys.filter(function (k) { return pop.indexOf(k) < 0; }).map(function (k) { return { k: k, n: feedInfo(k).name }; })
        .sort(function (a, b) { return a.n.localeCompare(b.n, NUM_LOCALES[lang]); }).map(function (x) { return x.k; });
      pop.concat(rest).forEach(function (k) { countriesGrid.appendChild(countryCard(k)); });
    }
    if (restoring) return null;
    return Nav.recall('countries') || countriesGrid.querySelector('.f');
  }

  // ------------------------------------------------------------------
  // Search (on-screen keyboard)
  // ------------------------------------------------------------------
  var KB = {
    fa: ['ا', 'ب', 'پ', 'ت', 'ث', 'ج', 'چ', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'ژ', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ک', 'گ', 'ل', 'م', 'ن', 'و', 'ه', 'ی'],
    en: 'abcdefghijklmnopqrstuvwxyz-.&+\'!'.split(''),
    num: '1234567890-.:&+()/#@_!?'.split('').concat(['*']),
  };
  var kbLayout = 'fa', query = '', searchSeq = 0, searchTimer = null, searchResults = [];
  var searchGrid = $('searchGrid');
  searchGrid.setAttribute('data-list', 'grid');
  searchGrid.setAttribute('data-sec', 'search-results');
  function buildKeyboard() {
    var kb = $('kb');
    kb.innerHTML = '';
    kb.setAttribute('data-sec', 'kb');
    var keys = KB[kbLayout];
    for (var r = 0; r < keys.length; r += 8) {
      var row = h('div', 'kb-row');
      keys.slice(r, r + 8).forEach(function (ch) {
        var k = h('div', 'key f', ch);
        k._activate = function () { typeChar(ch); };
        row.appendChild(k);
      });
      kb.appendChild(row);
    }
    var act = h('div', 'kb-row');
    var mkKey = function (cls, content, fn) {
      var k = h('div', 'key f ' + cls);
      if (typeof content === 'string') k.textContent = content; else k.appendChild(content);
      k._activate = fn;
      act.appendChild(k);
      return k;
    };
    mkKey('', kbLayout === 'fa' ? S('kbLangEn') : S('kbLangFa'), function () { switchLayout(kbLayout === 'fa' ? 'en' : 'fa'); });
    mkKey('', kbLayout === 'num' ? (lang === 'fa' ? 'ابپ' : 'abc') : S('kbNum'), function () { switchLayout(kbLayout === 'num' ? (lang === 'fa' || lang === 'ar' ? 'fa' : 'en') : 'num'); });
    mkKey('w2', icon('space'), function () { typeChar(' '); });
    mkKey('', icon('backspace', 'flip-rtl'), function () { backspace(); });
    mkKey('w2', S('kbClear'), function () { setQuery(''); });
    kb.appendChild(act);
  }
  function switchLayout(l) {
    var before = $('kb').querySelectorAll('.f');
    var idx = Array.prototype.indexOf.call(before, Nav.cur);
    var fromEnd = idx >= 0 ? before.length - idx : 0;
    kbLayout = l;
    buildKeyboard();
    var all = $('kb').querySelectorAll('.f');
    // The 5 action keys are last: keep focus on the same one.
    Nav.focus(fromEnd > 0 && fromEnd <= 5 ? all[all.length - fromEnd] : all[0]);
  }
  function renderQuery() {
    var q = $('searchQ');
    q.innerHTML = '';
    if (query) q.appendChild(document.createTextNode(query));
    else q.appendChild(h('span', 'ph', S('searchPh')));
    q.appendChild(h('span', 'caret'));
  }
  function typeChar(ch) { if (query.length < 40) setQuery(query + ch); }
  function backspace() { if (query) setQuery(query.slice(0, -1)); }
  function setQuery(q) {
    query = q;
    renderQuery();
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(runSearch, 450);
  }
  function enterSearch(opts, restoring) {
    $('searchKicker').textContent = S('kickerFind');
    $('searchTitle').textContent = S('searchTitle');
    $('searchTip').textContent = S('searchTip');
    if (!$('kb').firstChild || $('kb')._lang !== lang) {
      kbLayout = (lang === 'fa' || lang === 'ar') ? 'fa' : 'en';
      buildKeyboard();
      $('kb')._lang = lang;
    }
    renderQuery();
    if (!query) renderResults([], '');
    if (restoring) return null;
    return Nav.recall('kb') || $('kb').querySelector('.f');
  }
  function runSearch() {
    var seq = ++searchSeq;
    var q = normText(query);
    if (q.length < 2) { renderResults([], q.length ? S('searchTip') : ''); return; }
    var seen = {}, results = [];
    var add = function (rows) {
      for (var i = 0; i < rows.length; i++) {
        var c = rows[i];
        if (seen[c.url]) continue;
        var n = normText(c.name);
        var at = n.indexOf(q);
        if (at < 0) continue;
        seen[c.url] = 1;
        results.push({ c: c, s: (at === 0 ? 0 : 10) + (c.feed === 'fas' ? 0 : 5) + (c.logo ? 0 : 3) + n.length / 100 });
      }
    };
    var publish = function (done) {
      if (seq !== searchSeq) return;
      results.sort(function (a, b) { return a.s - b.s; });
      var list = results.slice(0, 120).map(function (x) { return x.c; });
      renderResults(list, done ? (list.length ? num(list.length) + ' ' + S('results') : S('noResults')) : S('searching'));
    };
    var keys = ['fas', 'radio'].concat(fetchableFeeds().filter(function (k) { return k !== 'fas' && k !== 'radio'; }));
    keys.forEach(function (k) { var r = cachedRows(k); if (r) add(r); });
    publish(false);
    var pending = keys.filter(function (k) { return !feedCache[k]; });
    var idx = 0, lastPub = 0;
    var worker = function () {
      if (seq !== searchSeq || idx >= pending.length) return Promise.resolve();
      var k = pending[idx++];
      return fetchFeed(k).then(function (rows) { add(rows); }, function () { /* skip */ }).then(function () {
        if (Date.now() - lastPub > 900) { lastPub = Date.now(); publish(false); }
        return worker();
      });
    };
    var ws = [];
    for (var i = 0; i < 6; i++) ws.push(worker());
    Promise.all(ws).then(function () { publish(true); });
  }
  function renderResults(list, status) {
    $('searchStatus').textContent = status || '';
    var hadFocus = Nav.cur && searchGrid.contains(Nav.cur);
    var focusedId = hadFocus && Nav.cur._item && Nav.cur._item.c ? Nav.cur._item.c.id : null;
    searchResults = list;
    searchGrid.innerHTML = '';
    list.forEach(function (c, i) {
      var card = channelCard(c, list, { sub: feedInfo(c.feed).name });
      searchGrid.appendChild(card);
    });
    if (hadFocus) {
      var t = (focusedId && searchGrid.querySelector('[data-cid="' + cssEsc(focusedId) + '"]')) || searchGrid.querySelector('.f');
      if (t) Nav.focus(t); else Nav.focus(Nav.recall('kb') || $('kb').querySelector('.f'));
    } else Nav.resetTrack($('searchTrack'));
  }
  function cssEsc(s) { return String(s).replace(/["\\]/g, '\\$&'); }

  // ------------------------------------------------------------------
  // Settings
  // ------------------------------------------------------------------
  function enterSettings(opts, restoring) {
    $('settingsKicker').textContent = S('kickerPrefs');
    $('settingsTitle').textContent = S('settingsTitle');
    var list = $('settingsList');
    list.innerHTML = '';
    list.setAttribute('data-list', 'v');
    list.setAttribute('data-sec', 'settings');
    var item = function (ic, t, s, valueEl, fn) {
      var it = h('div', 'set-item f');
      it.appendChild(icon(ic));
      var tx = h('div', 'set-txt');
      tx.appendChild(h('div', 'set-t', t));
      tx.appendChild(h('div', 'set-s', s));
      it.appendChild(tx);
      if (valueEl) it.appendChild(valueEl);
      it._activate = fn;
      list.appendChild(it);
      return it;
    };
    var curLang = LANGS.filter(function (l) { return l.code === lang; })[0];
    var first = item('lang', S('setLang'), S('setLangSub'), h('span', 'set-v', curLang.flag + '  ' + curLang.name), function () {
      openDialog({
        title: S('setLang'),
        options: LANGS.map(function (l) { return { label: l.flag + '   ' + l.name, checked: l.code === lang, action: function () { applyLang(l.code); showView('settings', {}, true); } }; }),
      });
    });
    var tg = h('div', 'toggle' + (settings.autoplay ? ' on' : '')); tg.appendChild(h('i'));
    item('autoplay', S('setAutoplay'), S('setAutoplaySub'), tg, function () {
      settings.autoplay = !settings.autoplay; store(SET_KEY, settings); tg.classList.toggle('on', !!settings.autoplay);
    });
    var fitLabel = function () { return S(settings.fit === 'fill' ? 'fitFill' : settings.fit === 'cover' ? 'fitZoom' : 'fitContain'); };
    var fv = h('span', 'set-v', fitLabel());
    item('fit', S('setFit'), S('setFitSub'), fv, function () {
      openFitDialog(function () { fv.textContent = fitLabel(); });
    });
    item('history', S('setClearHist'), S('setClearHistSub'), null, function () {
      confirmDialog(S('setClearHist'), S('setClearHistSub'), function () { history = []; store(HIST_KEY, history); libDirty = true; toast(S('histCleared'), 'check'); });
    });
    item('trash', S('setClearFav'), S('setClearFavSub'), null, function () {
      confirmDialog(S('setClearFav'), S('setClearFavSub'), function () { favorites = []; store(FAV_KEY, favorites); libDirty = true; refreshFavMarks(); toast(S('favCleared'), 'check'); });
    });
    var about = $('aboutCard');
    about.innerHTML = '';
    var logo = new Image(); logo.src = 'img/logo-512.png'; about.appendChild(logo);
    about.appendChild(h('div', 't', S('appName')));
    about.appendChild(h('div', 's', S('aboutSub')));
    var stats = h('div', 'about-stats');
    [['۲۰٬۰۰۰+', '20,000+', 'statChannels'], ['۱۸۵+', '185+', 'statCountries'], ['۵', '5', 'statLangs']].forEach(function (x) {
      var d = h('div'); d.appendChild(h('b', '', lang === 'fa' ? x[0] : x[1])); d.appendChild(h('span', '', S(x[2]))); stats.appendChild(d);
    });
    about.appendChild(stats);
    var ver = h('div', 's', S('version') + ' ' + digits(Platform.version()) + ' · ' + Platform.model());
    ver.style.marginTop = '1.5rem';
    about.appendChild(ver);
    if (restoring) return null;
    return Nav.recall('settings') || first;
  }
  function openFitDialog(after) {
    openDialog({
      title: S('setFit'),
      options: [['contain', 'fitContain'], ['fill', 'fitFill'], ['cover', 'fitZoom']].map(function (f) {
        return { label: S(f[1]), icon: 'fit', checked: settings.fit === f[0], action: function () { settings.fit = f[0]; store(SET_KEY, settings); Player.applyFit(); if (after) after(); } };
      }),
    });
  }

  // ------------------------------------------------------------------
  // Dialog + toast
  // ------------------------------------------------------------------
  var dialogWrap = $('dialogWrap'), dialogEl = $('dialog');
  var dialogState = null;
  function openDialog(o) {
    var prevFocus = Nav.cur;
    var prevRoots = null;
    dialogEl.innerHTML = '';
    if (o.logo) { var lg = new Image(); lg.src = 'img/logo-512.png'; lg.className = 'dialog-icon'; dialogEl.appendChild(lg); }
    dialogEl.appendChild(h('div', 'dialog-title', o.title || ''));
    if (o.text) dialogEl.appendChild(h('div', 'dialog-text', o.text));
    var opts = h('div', 'dialog-opts');
    opts.setAttribute('data-list', 'v');
    opts.setAttribute('data-trap', '');
    var focusEl = null;
    (o.options || []).forEach(function (op) {
      var row = h('div', 'dialog-opt f' + (op.danger ? ' danger' : ''));
      if (op.icon) row.appendChild(icon(op.icon));
      row.appendChild(h('span', 'ot', op.label));
      if (op.checked) { row.appendChild(icon('check', 'ck')); focusEl = row; }
      row._activate = function () { closeDialog(); if (op.action) op.action(); };
      opts.appendChild(row);
      if (!focusEl && op.focus) focusEl = row;
    });
    dialogEl.appendChild(opts);
    dialogWrap.hidden = false;
    dialogState = { prevFocus: prevFocus, onCancel: o.onCancel };
    Nav.setRoots([dialogEl]);
    Nav.focus(focusEl || opts.querySelector('.f'));
    // Scroll long option lists into view.
    var track = opts;
    track.classList.add('vs-track');
  }
  function closeDialog(cancelled) {
    if (!dialogState) return;
    var st = dialogState;
    dialogState = null;
    dialogWrap.hidden = true;
    if (Player.isOpen()) { Player.restoreRoots(); Player.bump(); }
    else if (curView) Nav.setRoots([railEl, views[curView].el]);
    if (st.prevFocus && document.body.contains(st.prevFocus)) Nav.focus(st.prevFocus);
    if (cancelled && st.onCancel) st.onCancel();
  }
  function confirmDialog(title, text, fn) {
    openDialog({ title: title, text: text, options: [
      { label: S('confirm'), icon: 'check', action: fn, danger: true },
      { label: S('cancel'), icon: 'back', focus: true },
    ] });
  }
  function exitDialog() {
    openDialog({ logo: true, title: S('exitTitle'), text: S('exitText'), options: [
      { label: S('exitNo'), icon: 'back', focus: true },
      { label: S('exitYes'), icon: 'power', danger: true, action: function () { Platform.exit(); } },
    ] });
  }
  var toastTimer = null;
  function toast(text, ic) {
    var t = $('toast');
    t.innerHTML = '';
    if (ic) t.appendChild(icon(ic));
    t.appendChild(h('span', '', text));
    t.classList.add('on');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('on'); }, 2600);
  }

  // ------------------------------------------------------------------
  // Player
  // ------------------------------------------------------------------
  var Player = (function () {
    var el = $('player'), osd = $('osd'), ctrls = $('osdCtrls'), spinner = $('spinner'), errCard = $('errCard');
    var open = false, cur = null, plist = [], pidx = -1, seq = 0, hls = null, osdTimer = null;
    var triedUrls = {}, levels = [], levelSel = -1, variantUrls = [], usingNative = false, triedOtherEngine = false;
    var stallTimer = null, startTimer = null, sleepAt = 0, sleepTimer = null, zapTimer = null;
    var numBuf = '', numTimer = null;
    var btn = {};
    ctrls.setAttribute('data-list', 'h');
    ctrls.setAttribute('data-sec', 'osd');

    function mkCtrl(id, ic, label, fn, cls) {
      var b = h('div', 'ctrl f' + (cls ? ' ' + cls : ''));
      b.appendChild(icon(ic));
      if (label) b.appendChild(h('span', '', label));
      b._activate = function () { fn(); bumpOsd(); };
      btn[id] = b;
      return b;
    }
    function buildCtrls() {
      ctrls.innerHTML = '';
      ctrls.appendChild(mkCtrl('play', 'pause', '', togglePause, 'big'));
      ctrls.appendChild(mkCtrl('up', 'chUp', '', function () { zap(1); }));
      ctrls.appendChild(mkCtrl('down', 'chDown', '', function () { zap(-1); }));
      ctrls.appendChild(h('span', 'osd-sep'));
      ctrls.appendChild(mkCtrl('fav', 'starO', S('ctrlFav'), function () { if (cur) { toggleFav(cur); syncCtrls(); } }));
      ctrls.appendChild(mkCtrl('list', 'list', S('ctrlList'), function () { openZapList(); }));
      ctrls.appendChild(mkCtrl('quality', 'hd', S('ctrlQuality'), openQuality));
      ctrls.appendChild(mkCtrl('fit', 'fit', S('ctrlFit'), function () { openFitDialog(); }));
      ctrls.appendChild(mkCtrl('sleep', 'moon', S('ctrlSleep'), openSleep));
      ctrls.appendChild(mkCtrl('alt', 'swap', S('ctrlAlt'), tryAlternate));
      var hint = $('osdHint');
      hint.innerHTML = '';
      [['▲ ▼', 'hintZap'], ['◀ ▶', 'channelList'], ['OK', 'hintMenu']].forEach(function (x) {
        hint.appendChild(h('span', 'kbd ltr', x[0]));
        hint.appendChild(h('span', '', S(x[1])));
      });
    }
    function syncCtrls() {
      if (!btn.play) return;
      var fav = cur && isFav(cur);
      var fb = btn.fav;
      fb.replaceChild(icon(fav ? 'star' : 'starO'), fb.firstChild);
      fb.classList.toggle('on', !!fav);
      btn.play.replaceChild(icon(video.paused ? 'play' : 'pause'), btn.play.firstChild);
      btn.quality.hidden = qualityOptions().length < 2;
      var sl = btn.sleep.querySelector('span');
      sl.textContent = sleepAt ? digits(Math.max(1, Math.round((sleepAt - Date.now()) / 60000))) + ' ' + S('sleepMin') : S('ctrlSleep');
      btn.sleep.classList.toggle('on', !!sleepAt);
      var multi = plist.length > 1;
      btn.up.hidden = !multi; btn.down.hidden = !multi; btn.list.hidden = !multi;
    }
    function restoreRoots() {
      if (!errCard.hidden) Nav.setRoots([errCard]);
      else Nav.setRoots([ctrls]);
    }

    // --- OSD ---
    function showOsd(focusId) {
      el.classList.add('osd-on');
      syncCtrls();
      restoreRoots();
      if (errCard.hidden) {
        var target = focusId ? btn[focusId] : (Nav.cur && ctrls.contains(Nav.cur) ? Nav.cur : btn.play);
        Nav.focus(target);
      }
      bumpOsd();
    }
    function bumpOsd() {
      if (osdTimer) clearTimeout(osdTimer);
      osdTimer = setTimeout(function () { if (errCard.hidden && !zapOpen && !dialogState) hideOsd(); }, 6000);
    }
    function hideOsd() { el.classList.remove('osd-on'); if (osdTimer) clearTimeout(osdTimer); }
    function osdOn() { return el.classList.contains('osd-on'); }
    function setStatus(t, err) { var s = $('osdStatus'); s.textContent = t || ''; s.classList.toggle('err', !!err); }

    function fillInfo() {
      var c = cur;
      artInto($('osdLogo'), c);
      $('osdNum').textContent = pidx >= 0 && plist.length > 1 ? digits(pidx + 1) : '';
      $('osdName').textContent = displayChannelName(c);
      var meta = $('osdMeta');
      meta.innerHTML = '';
      var lp = h('span', 'live-pill'); lp.appendChild(h('i')); lp.appendChild(document.createTextNode(S('live')));
      meta.appendChild(lp);
      var qt = qualityTag(c); if (qt) meta.appendChild(qt);
      meta.appendChild(h('span', '', c.feed === 'radio' ? S('navRadio') : feedInfo(c.feed).name));
      if (c.group) meta.appendChild(h('span', '', c.group));
      refreshEpg();
      var radio = c.feed === 'radio';
      $('radioStage').hidden = !radio;
      if (radio) { artInto($('radioDisc'), c); $('radioName').textContent = displayChannelName(c); }
    }
    function refreshEpg() { if (cur) fillEpg($('osdEpg'), cur, true); }

    // --- engine ---
    function destroyEngine() {
      if (hls) { try { hls.destroy(); } catch (e) { /* gone */ } hls = null; }
      try { video.pause(); } catch (e) { /* ignore */ }
      video.removeAttribute('src');
      try { video.load(); } catch (e) { /* ignore */ }
      if (stallTimer) { clearTimeout(stallTimer); stallTimer = null; }
      if (startTimer) { clearTimeout(startTimer); startTimer = null; }
    }
    function isHlsUrl(u) { return /\.m3u8(\?|#|$)/i.test(u) || /\/hls\//i.test(u) || /m3u8/i.test(u); }
    function wantNative(url) {
      if (!isHlsUrl(url)) return true;
      if (!HLSJS) return true;
      if (!NATIVE_HLS) return false;
      // Native is the most robust on Tizen and needed for no-CORS hosts.
      if (Platform.name === 'tizen' || isNoCorsUrl(url)) return true;
      return false;
    }
    function startEngine(url, native, s) {
      destroyEngine();
      usingNative = native;
      levels = []; levelSel = -1;
      if (native) {
        video.src = url;
        try { video.load(); } catch (e) { /* ignore */ }
        var pr = video.play();
        if (pr && pr.catch) pr.catch(function () { /* autoplay errors surface as 'error' */ });
      } else {
        hls = new window.Hls({ maxBufferLength: 30, backBufferLength: 30, enableWorker: true, manifestLoadingMaxRetry: 2, levelLoadingMaxRetry: 2, fragLoadingMaxRetry: 4 });
        var inst = hls, mediaRecovered = false;
        hls.on(window.Hls.Events.MANIFEST_PARSED, function (ev, data) {
          if (s !== seq) return;
          levels = (inst.levels || []).map(function (l, i) { return { i: i, height: l.height || 0 }; }).filter(function (l) { return l.height > 0; });
          var pr2 = video.play(); if (pr2 && pr2.catch) pr2.catch(function () {});
          syncCtrls();
        });
        hls.on(window.Hls.Events.ERROR, function (ev, data) {
          if (s !== seq || !data.fatal) return;
          if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR && !mediaRecovered) { mediaRecovered = true; try { inst.recoverMediaError(); } catch (e) { /* ignore */ } return; }
          failEngine(s);
        });
        hls.loadSource(url);
        hls.attachMedia(video);
      }
      startTimer = setTimeout(function () { if (s === seq && video.readyState < 3) failEngine(s); }, 25000);
    }
    function failEngine(s) {
      if (s !== seq) return;
      // One retry with the other engine before giving up.
      var url = curUrl();
      if (!triedOtherEngine && isHlsUrl(url) && ((usingNative && HLSJS && !isNoCorsUrl(url)) || (!usingNative && NATIVE_HLS))) {
        triedOtherEngine = true;
        startEngine(url, !usingNative, s);
        return;
      }
      showError();
    }
    function curUrl() {
      if (levelSel >= 0 && usingNative && variantUrls[levelSel]) return variantUrls[levelSel].url;
      return cur.url;
    }
    video.addEventListener('playing', function () {
      if (!open) return;
      spinner.hidden = true;
      if (startTimer) { clearTimeout(startTimer); startTimer = null; }
      if (stallTimer) { clearTimeout(stallTimer); stallTimer = null; }
      setStatus('');
      errCard.hidden = true;
      el.classList.remove('err');
      if (cur) { pushHistory(cur); playingId = cur.id; refreshPlayingMarks(); }
      Platform.screenSaver(false);
      syncCtrls();
    });
    video.addEventListener('waiting', function () {
      if (!open || !errCard.hidden) return;
      spinner.hidden = false;
      var s = seq;
      if (stallTimer) clearTimeout(stallTimer);
      stallTimer = setTimeout(function () { if (s === seq && video.readyState < 3) failEngine(s); }, 30000);
    });
    video.addEventListener('pause', function () { syncCtrls(); Platform.screenSaver(true); });
    video.addEventListener('error', function () { if (open && (usingNative || !hls)) failEngine(seq); });

    function play(c, list, keepTried) {
      if (!c) return;
      seq++;
      cur = c;
      plist = list && list.length ? list : [c];
      pidx = -1;
      for (var i = 0; i < plist.length; i++) if (plist[i].id === c.id || plist[i].url === c.url) { pidx = i; break; }
      if (pidx < 0) { plist = [c]; pidx = 0; }
      if (!keepTried) triedUrls = {};
      triedUrls[c.url] = 1;
      triedOtherEngine = false;
      variantUrls = [];
      levelSel = -1;
      if (!open) {
        open = true;
        el.hidden = false;
        el.className = 'player fit-' + (settings.fit === 'fill' ? 'fill' : settings.fit === 'cover' ? 'zoom' : 'contain');
        buildCtrls();
      }
      errCard.hidden = true;
      el.classList.remove('err');
      spinner.hidden = false;
      setStatus(S('connecting'));
      fillInfo();
      showOsd('play');
      showBanner();
      startEngine(c.url, wantNative(c.url), seq);
      if (isHlsUrl(c.url)) fetchVariants(c.url, seq);
    }
    function fetchVariants(url, s) {
      xhrText(url, 6000).then(function (text) {
        if (s !== seq) return;
        var out = [], lines = String(text).split('\n'), seen = {};
        for (var i = 0; i < lines.length; i++) {
          var line = lines[i].trim();
          if (line.indexOf('#EXT-X-STREAM-INF') !== 0) continue;
          var m = /RESOLUTION=\d+x(\d+)/.exec(line);
          if (!m) continue;
          var hgt = parseInt(m[1], 10);
          if (!hgt || seen[hgt]) continue;
          for (var j = i + 1; j < lines.length; j++) {
            var t = lines[j].trim();
            if (!t || t.charAt(0) === '#') continue;
            try { out.push({ height: hgt, url: new URL(t, url).href }); seen[hgt] = 1; } catch (e) { /* bad uri */ }
            break;
          }
        }
        variantUrls = out.sort(function (a, b) { return b.height - a.height; });
        syncCtrls();
      }, function () { /* no CORS on the master — quality menu stays hidden for native */ });
    }
    function qualityOptions() {
      if (!usingNative && hls && levels.length > 1) return levels.slice().sort(function (a, b) { return b.height - a.height; }).map(function (l) { return { height: l.height, key: l.i }; });
      if (usingNative && variantUrls.length > 1) return variantUrls.map(function (v, i) { return { height: v.height, key: i }; });
      return [];
    }
    function openQuality() {
      var opts = qualityOptions();
      if (opts.length < 2) return;
      var curKey = usingNative ? levelSel : (hls ? hls.manualLevel : -1);
      if (curKey === undefined || curKey === null) curKey = -1;
      openDialog({
        title: S('qualityTitle'),
        options: [{ label: S('qualityAuto'), checked: curKey === -1, action: function () { setQuality(-1); } }].concat(opts.map(function (o) {
          return { label: (o.height >= 2160 ? '4K' : o.height + 'p') + (o.height >= 720 ? '  HD' : ''), checked: curKey === o.key, action: function () { setQuality(o.key); } };
        })),
      });
    }
    function setQuality(key) {
      if (!usingNative && hls) { hls.currentLevel = key; return; }
      levelSel = key;
      var url = key >= 0 && variantUrls[key] ? variantUrls[key].url : cur.url;
      spinner.hidden = false;
      startEngine(url, true, seq);
    }
    function openSleep() {
      var mins = [0, 15, 30, 60, 90, 120];
      openDialog({
        title: S('sleepTitle'),
        options: mins.map(function (m) {
          return { label: m ? digits(m) + ' ' + S('sleepMin') : S('off'), icon: 'moon', checked: (!m && !sleepAt), action: function () { setSleep(m); } };
        }),
      });
    }
    function setSleep(m) {
      if (sleepTimer) { clearTimeout(sleepTimer); sleepTimer = null; }
      sleepAt = 0;
      if (m) {
        sleepAt = Date.now() + m * 60000;
        sleepTimer = setTimeout(function () { sleepAt = 0; close(); toast(S('sleepDone'), 'moon'); }, m * 60000);
        toast(S('sleepSet') + ' · ' + digits(m) + ' ' + S('sleepMin'), 'moon');
      }
      syncCtrls();
    }
    function togglePause() {
      if (!cur) return;
      if (video.paused) {
        // Live: resume from the live edge by restarting the stream.
        spinner.hidden = false;
        startEngine(curUrl(), usingNative, seq);
      } else {
        try { video.pause(); } catch (e) { /* ignore */ }
      }
      syncCtrls();
    }
    function zap(d) {
      if (plist.length < 2) return;
      var n = (pidx + d + plist.length) % plist.length;
      play(plist[n], plist);
      hideOsd();
      showBanner();
    }
    function showBanner() {
      var b = $('zapBanner');
      $('zapNum').textContent = plist.length > 1 ? digits(pidx + 1) : '';
      $('zapName').textContent = displayChannelName(cur);
      b.classList.add('on');
      if (zapTimer) clearTimeout(zapTimer);
      zapTimer = setTimeout(function () { b.classList.remove('on'); }, 3500);
    }
    function showError() {
      destroyEngine();
      spinner.hidden = true;
      setStatus('');
      errCard.innerHTML = '';
      errCard.appendChild(icon('error', 'big'));
      errCard.appendChild(h('div', 't', S('playFail')));
      errCard.appendChild(h('div', 's', S('playFailSub')));
      var row = h('div');
      row.setAttribute('data-list', 'h');
      var mk = function (ic, label, fn, primary) {
        var b = h('div', 'btn f' + (primary ? ' primary' : ''));
        b.appendChild(icon(ic)); b.appendChild(h('span', '', label));
        b._activate = fn;
        row.appendChild(b);
        return b;
      };
      var first = mk('swap', S('tryOther'), tryAlternate, true);
      mk('refresh', S('retry'), function () { play(cur, plist, true); });
      if (plist.length > 1) mk('list', S('channelList'), function () { openZapList(); });
      mk('back', S('back'), close);
      errCard.appendChild(row);
      errCard.hidden = false;
      el.classList.add('osd-on', 'err');
      if (osdTimer) clearTimeout(osdTimer);
      Nav.setRoots([errCard]);
      Nav.focus(first);
    }
    function tryAlternate() {
      if (!cur) return;
      var name = normText(displayChannelName(cur));
      var base = name.replace(/\s*\((سرور|جایگزین)[^)]*\)\s*/g, ' ').replace(/\b(hd|fhd|sd)\b/g, '').trim();
      var pick = function (rows) {
        for (var i = 0; i < rows.length; i++) {
          var r = rows[i];
          if (triedUrls[r.url] || r.url === cur.url) continue;
          var n = normText(displayChannelName(r)).replace(/\s*\((سرور|جایگزین)[^)]*\)\s*/g, ' ').replace(/\b(hd|fhd|sd)\b/g, '').trim();
          if (n === base || (base.length >= 4 && n.indexOf(base) === 0)) return r;
        }
        return null;
      };
      setStatus(S('altSearching'));
      var found = null;
      for (var k in feedCache) if (feedCache.hasOwnProperty(k)) { found = pick(feedCache[k].rows); if (found) break; }
      if (!found && persisted.fas) found = pick(persisted.fas.rows);
      if (found) { play(found, plist, true); return; }
      Promise.all(['fas', 'news', 'us', 'uk', 'tr', 'ae', 'sa', 'af', 'de'].filter(function (k) { return FEEDS[k]; }).map(function (k) { return fetchFeed(k).then(null, function () { return []; }); }))
        .then(function (lists) {
          var f = null;
          for (var i = 0; i < lists.length && !f; i++) f = pick(lists[i]);
          if (f) play(f, plist, true);
          else { setStatus(S('altNone'), true); toast(S('altNone'), 'info'); }
        });
    }
    function close() {
      if (!open) return;
      open = false;
      seq++;
      destroyEngine();
      closeZapList();
      el.hidden = true;
      hideOsd();
      Platform.screenSaver(true);
      var id = cur && cur.id;
      playingId = null;
      refreshPlayingMarks();
      Nav.setRoots([railEl, views[curView].el]);
      var keep = returnFocus && document.body.contains(returnFocus) && views[curView].el.contains(returnFocus) ? returnFocus : null;
      if (curView === 'home' && libDirty) {
        refreshLibraryRails();
        if (keep && !document.body.contains(keep)) keep = null;
      }
      var card = id ? views[curView].el.querySelector('.card[data-cid="' + cssEsc(id) + '"]') : null;
      if (keep && keep._item && keep._item.c && keep._item.c.id !== id && card) keep = null;
      Nav.focus(keep || card || views[curView].el.querySelector('.f') || navEls[activeNav]);
    }
    var returnFocus = null;
    function applyFit() {
      if (!open) return;
      el.classList.remove('fit-contain', 'fit-fill', 'fit-zoom');
      el.classList.add('fit-' + (settings.fit === 'fill' ? 'fill' : settings.fit === 'cover' ? 'zoom' : 'contain'));
    }

    // --- zapping list ---
    var zapOpen = false, zlIdx = 0, ROWS = 9;
    function openZapList() {
      if (plist.length < 2) return;
      zapOpen = true;
      zlIdx = pidx;
      $('zlTitle').textContent = S('channelList');
      $('zlSub').textContent = S('channelsN', { n: num(plist.length) });
      $('zapList').classList.add('on');
      hideOsd();
      renderZap();
    }
    function closeZapList() {
      zapOpen = false;
      $('zapList').classList.remove('on');
    }
    function renderZap() {
      var box = $('zlRows');
      box.innerHTML = '';
      var start = Math.max(0, Math.min(zlIdx - 4, plist.length - ROWS));
      for (var i = start; i < Math.min(plist.length, start + ROWS); i++) {
        var c = plist[i];
        var row = h('div', 'zl-row' + (i === zlIdx ? ' focused' : '') + (i === pidx ? ' cur' : ''));
        row.appendChild(h('span', 'n ltr', digits(i + 1)));
        row.appendChild(artInto(h('div', 'lg'), c));
        var tx = h('div', 'tx');
        tx.appendChild(h('div', 'nm', displayChannelName(c)));
        var nn = Epg.nowNext(c);
        tx.appendChild(h('div', 'ep', nn && nn.now ? nn.now.title : (c.group || '')));
        row.appendChild(tx);
        box.appendChild(row);
      }
    }
    function zapKey(k) {
      if (k === 'Up') { zlIdx = (zlIdx - 1 + plist.length) % plist.length; renderZap(); }
      else if (k === 'Down') { zlIdx = (zlIdx + 1) % plist.length; renderZap(); }
      else if (k === 'ChUp') { zlIdx = Math.max(0, zlIdx - ROWS); renderZap(); }
      else if (k === 'ChDown') { zlIdx = Math.min(plist.length - 1, zlIdx + ROWS); renderZap(); }
      else if (k === 'Enter') { closeZapList(); if (zlIdx !== pidx) play(plist[zlIdx], plist); }
      else if (k === 'Back' || k === 'Left' || k === 'Right' || k === 'List') closeZapList();
    }

    // --- number entry ---
    function numKey(d) {
      numBuf = (numBuf + d).slice(0, 4);
      var ne = $('numEntry');
      ne.textContent = digits(numBuf);
      ne.hidden = false;
      if (numTimer) clearTimeout(numTimer);
      numTimer = setTimeout(function () {
        var n = parseInt(numBuf, 10);
        numBuf = ''; ne.hidden = true;
        if (n >= 1 && n <= plist.length && n - 1 !== pidx) play(plist[n - 1], plist);
      }, 1500);
    }

    function key(k, e) {
      if (zapOpen) { zapKey(k); return; }
      if (!errCard.hidden) {
        if (k === 'Back') close();
        else if (k === 'Left' || k === 'Right' || k === 'Up' || k === 'Down') Nav.move(k.toLowerCase());
        else if (k === 'Enter') { if (Nav.cur && Nav.cur._activate) Nav.cur._activate(); }
        else if (k === 'ChUp') zap(1);
        else if (k === 'ChDown') zap(-1);
        return;
      }
      if (/^\d$/.test(k)) { numKey(k); return; }
      switch (k) {
        case 'ChUp': zap(1); return;
        case 'ChDown': zap(-1); return;
        case 'PlayPause': togglePause(); showOsd('play'); return;
        case 'Play': if (video.paused) togglePause(); return;
        case 'Pause': if (!video.paused) togglePause(); return;
        case 'Stop': close(); return;
        case 'List': case 'Green': openZapList(); return;
        case 'Red': if (cur) { toggleFav(cur); syncCtrls(); } return;
        case 'Info': if (osdOn()) hideOsd(); else showOsd(); return;
      }
      if (osdOn()) {
        if (k === 'Back') { hideOsd(); return; }
        if (k === 'Left' || k === 'Right') { Nav.move(k.toLowerCase()); bumpOsd(); return; }
        if (k === 'Up') { zap(1); return; }
        if (k === 'Down') { zap(-1); return; }
        if (k === 'Enter') { if (Nav.cur && Nav.cur._activate) Nav.cur._activate(); return; }
        return;
      }
      if (k === 'Back') { close(); return; }
      if (k === 'Enter') { showOsd('play'); return; }
      if (k === 'Up') { zap(1); return; }
      if (k === 'Down') { zap(-1); return; }
      if (k === 'Left' || k === 'Right') { openZapList(); return; }
    }

    // Backgrounded (Home button / input switch): stop the stream, and
    // restart it at the live edge when the app comes back. Android calls
    // these from the Activity AND fires visibilitychange — the flag makes
    // the pair idempotent.
    var bgPaused = false;
    function onHidden() {
      if (!open || bgPaused) return;
      bgPaused = true;
      try { video.pause(); } catch (e) { /* ignore */ }
    }
    function onVisible() {
      if (!bgPaused) return;
      bgPaused = false;
      if (!open || !cur || !errCard.hidden) return;
      spinner.hidden = false;
      startEngine(curUrl(), usingNative, seq);
    }

    return {
      play: function (c, list, keep) { if (!open) returnFocus = Nav.cur; play(c, list, keep); },
      close: close, key: key, isOpen: function () { return open; }, refreshEpg: refreshEpg,
      restoreRoots: restoreRoots, applyFit: applyFit, bump: bumpOsd, onHidden: onHidden, onVisible: onVisible,
    };
  })();

  // ------------------------------------------------------------------
  // Keys
  // ------------------------------------------------------------------
  function activate(el) { if (el && el._activate) el._activate(); }
  function handle(k, ch) {
    if (dialogState) {
      if (k === 'Back') closeDialog(true);
      else if (k === 'Up' || k === 'Down' || k === 'Left' || k === 'Right') Nav.move(k.toLowerCase());
      else if (k === 'Enter') activate(Nav.cur);
      return;
    }
    if (Player.isOpen()) { Player.key(k); return; }
    // Typing into search with a physical keyboard / remote digits.
    if (curView === 'search' && !(Nav.cur && railEl.contains(Nav.cur))) {
      if (k === 'Char' && ch) { typeChar(ch); return; }
      if (/^\d$/.test(k)) { typeChar(k); return; }
      if (k === 'Backspace') { backspace(); return; }
    }
    switch (k) {
      case 'Up': case 'Down': case 'Left': case 'Right': Nav.move(k.toLowerCase()); return;
      case 'Enter': case 'PlayPause': case 'Play': activate(Nav.cur); return;
      case 'Back': onBack(); return;
      case 'Red': onNav('fav'); return;
      case 'Blue': onNav('search'); return;
    }
  }
  function onBack() {
    var inRail = Nav.cur && railEl.contains(Nav.cur);
    if (!inRail) {
      if (goBackView()) return;
      if (curView === 'search' && query) { setQuery(''); return; }
      focusRail();
      return;
    }
    if (curView !== 'home') { showView('home', {}, true); return; }
    exitDialog();
  }
  var lastKeyAt = 0, lastKeyCode = -1, userInteracted = false;
  document.addEventListener('keydown', function (e) {
    var key = Platform.keyOf(e);
    if (!key) return;
    // Old Tizen engines can deliver the same key twice in one tick.
    var now = Date.now();
    if (e.keyCode === lastKeyCode && now - lastKeyAt < 25) { e.preventDefault(); return; }
    lastKeyAt = now; lastKeyCode = e.keyCode;
    e.preventDefault();
    if ($('splash').hidden) userInteracted = true;
    handle(key.name, key.ch);
  });
  // Android shell entry points (MainActivity forwards Back and the
  // channel/media keys that WebView does not deliver as DOM events).
  window.TVApp = {
    back: function () { handle('Back'); },
    key: function (name) { handle(name); },
    pause: function () { Player.onHidden(); },
    resume: function () { Player.onVisible(); },
  };
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) Player.onHidden(); else Player.onVisible();
  });
  // Pointer support (Android TV with an air-mouse, PC preview).
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('.f') : null;
    if (t) { Nav.focus(t); activate(t); }
  });

  // ------------------------------------------------------------------
  // Language
  // ------------------------------------------------------------------
  function applyLang(l) {
    if (!I18N[l]) l = 'fa';
    lang = l;
    regionNames = null;
    document.documentElement.lang = l;
    document.documentElement.dir = RTL_LANGS[l] ? 'rtl' : 'ltr';
    document.title = S('appName');
    $('splashTitle').textContent = S('appName');
    $('splashSub').textContent = S('tagline');
    try { localStorage.setItem(LANG_KEY, l); } catch (e) { /* ignore */ }
    buildRail();
    homeDirty = true;
    countriesLang = null;
    $('kb')._lang = null;
    tickClock();
  }
  function detectLang() {
    try { var s = localStorage.getItem(LANG_KEY); if (s && I18N[s]) return s; } catch (e) { /* ignore */ }
    try {
      var nl = (navigator.language || 'fa').slice(0, 2);
      if (I18N[nl] && nl !== 'en') return nl;
    } catch (e) { /* ignore */ }
    return 'fa';
  }

  // ------------------------------------------------------------------
  // Init
  // ------------------------------------------------------------------
  function sendOpen() {
    try {
      var sid = load('msat_user_tv', null);
      if (!sid) { sid = 's' + Math.random().toString(36).slice(2) + Date.now().toString(36); store('msat_user_tv', sid); }
      var x = new XMLHttpRequest();
      x.open('POST', 'https://mahvareh-online.reza-shakeri.workers.dev/event', true);
      x.setRequestHeader('Content-Type', 'application/json');
      x.send(JSON.stringify({ event: 'app_open', session: sid }));
    } catch (e) { /* analytics must never break the app */ }
  }
  function setOnline() {
    var on = navigator.onLine !== false;
    $('netDot').classList.toggle('off', !on);
    if (!on) toast(S('offline'), 'wifiOff');
  }
  window.addEventListener('online', setOnline);
  window.addEventListener('offline', setOnline);

  function init() {
    Platform.init();
    applyLang(detectLang());
    setInterval(tickClock, 10000);
    setOnline();
    Promise.all([
      xhrText('hidden.json', 4000).then(function (t) {
        var d = JSON.parse(t); var list = Array.isArray(d) ? d : (d.hidden || []);
        list.forEach(function (x) { hiddenSet[(x.feed || '') + '|' + (x.url || '')] = 1; });
      }, function () {}),
      xhrText('quality.json', 4000).then(function (t) { setQualityMap(JSON.parse(t)); }, function () {}),
    ]).then(start, start);
  }
  var started = false;
  function start() {
    if (started) return;
    started = true;
    showView('home', {}, true);
    updateFirstHero();
    var hideSplash = function () {
      var sp = $('splash');
      sp.classList.add('out');
      setTimeout(function () { sp.hidden = true; }, 700);
      if (settings.autoplay) {
        var last = load(LAST_KEY, null);
        if (last && last.url) {
          var rows = cachedRows(last.feed) || [last];
          Player.play(last, rows);
        }
      }
    };
    if (cachedRows('fas')) setTimeout(hideSplash, 900);
    else fetchFeed('fas').then(function () { setTimeout(hideSplash, 200); }, hideSplash);
    setTimeout(function () { if (!$('splash').classList.contains('out')) hideSplash(); }, 9000);
    sendOpen();
  }

  window.__tv = { Nav: Nav, Player: Player, showView: showView, openBrowse: openBrowse, handle: handle };
  init();
})();
