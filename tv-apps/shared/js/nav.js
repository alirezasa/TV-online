// Spatial D-pad navigation.
//
// Focusable elements carry class "f". The engine moves a single
// .focused ring between them:
//  1. Ordered lists first: a container with data-list="h" (a rail of
//     cards, a chip row) moves to the previous/next item; data-list=
//     "grid" moves by item and by row (row size is measured from the
//     layout, so it follows the CSS). RTL is respected: in Persian the
//     "next" item is on the left.
//  2. At a list edge, or outside lists, a geometric search picks the
//     nearest element in that direction among the active roots.
//  3. Entering another section (data-sec) restores the element that
//     was focused there last (per-rail memory, like native TV UIs).
// Scrolling is done with transforms on .hs-track / .vs-track (no
// scrollLeft: RTL scroll offsets differ between old TV engines).
var Nav = (function () {
  var cur = null;
  var roots = [];
  var memory = {};
  var listeners = [];
  var lastMoveAt = 0;

  function isRtl() { return document.documentElement.dir === 'rtl'; }
  function remPx() {
    var fs = parseFloat(window.getComputedStyle(document.documentElement).fontSize);
    return fs > 0 ? fs : 16;
  }
  function visible(el) { return !!(el && el.offsetParent !== null && el.offsetWidth > 0); }
  function secOf(el) { var s = el && el.closest ? el.closest('[data-sec]') : null; return s ? s.getAttribute('data-sec') : ''; }
  function inRoots(el) {
    for (var i = 0; i < roots.length; i++) if (roots[i] && roots[i].contains(el)) return true;
    return false;
  }

  function candidates() {
    var out = [];
    for (var i = 0; i < roots.length; i++) {
      if (!roots[i]) continue;
      var list = roots[i].querySelectorAll('.f');
      for (var j = 0; j < list.length; j++) if (visible(list[j]) && !list[j].hasAttribute('data-nofocus')) out.push(list[j]);
    }
    return out;
  }

  function setRoots(list) {
    roots = list.filter(function (r) { return !!r; });
  }

  function offsetWithin(el, anc) {
    var x = 0, y = 0, n = el;
    while (n && n !== anc) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x: x, y: y };
  }

  function setTransform(track, tx, ty) {
    var v = 'translate3d(' + Math.round(tx) + 'px,' + Math.round(ty) + 'px,0)';
    track.style.webkitTransform = v;
    track.style.transform = v;
  }

  function scrollH(track, el) {
    var vp = track.parentNode;
    var vpW = vp.clientWidth, trackW = track.offsetWidth, base = track.offsetLeft;
    var tx = track._tx || 0;
    if (trackW <= vpW + 1) tx = 0;
    else {
      var o = offsetWithin(el, track);
      var pad = remPx() * 6;
      var vx = base + tx + o.x;
      if (vx < pad) tx = pad - base - o.x;
      else if (vx + el.offsetWidth > vpW - pad) tx = vpW - pad - base - o.x - el.offsetWidth;
      var minTx = vpW - trackW - base, maxTx = -base;
      if (tx < minTx) tx = minTx;
      if (tx > maxTx) tx = maxTx;
    }
    if (tx !== track._tx) { track._tx = tx; setTransform(track, tx, 0); }
  }

  function scrollV(track, el) {
    var vp = track.parentNode;
    var vpH = vp.clientHeight, trackH = track.offsetHeight;
    var ty = track._ty || 0;
    if (track.getAttribute('data-snap') === 'rail') {
      var row = el.closest('.rail-row');
      if (row) ty = -offsetWithin(row, track).y;
      if (ty > 0) ty = 0;
    } else {
      var o = offsetWithin(el, track);
      var r = remPx();
      var padTop = r * 2, padBottom = r * 4;
      if (o.y + ty < padTop) ty = padTop - o.y;
      else if (o.y + ty + el.offsetHeight > vpH - padBottom) ty = vpH - padBottom - o.y - el.offsetHeight;
      var minTy = Math.min(0, vpH - trackH);
      if (ty < minTy) ty = minTy;
      if (ty > 0) ty = 0;
      // Fits without scrolling: snap fully back to the top.
      if (o.y + el.offsetHeight + padBottom <= vpH) ty = 0;
    }
    if (ty !== track._ty) { track._ty = ty; setTransform(track, 0, ty); }
  }

  function ensureVisible(el) {
    var n = el.parentNode;
    while (n && n !== document.body) {
      if (n.classList) {
        if (n.classList.contains('hs-track')) scrollH(n, el);
        else if (n.classList.contains('vs-track')) scrollV(n, el);
      }
      n = n.parentNode;
    }
  }

  function resetTrack(track) {
    if (!track) return;
    track._tx = 0; track._ty = 0; setTransform(track, 0, 0);
  }

  function focus(el, opts) {
    if (!el) return;
    var prev = cur;
    if (prev && prev !== el && prev.classList) prev.classList.remove('focused');
    cur = el;
    el.classList.add('focused');
    var s = secOf(el);
    if (s) memory[s] = el;
    if (!(opts && opts.noScroll)) ensureVisible(el);
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](el, prev); } catch (e) { if (window.console) console.error(e); }
    }
  }

  function blur() {
    if (cur && cur.classList) cur.classList.remove('focused');
    cur = null;
  }

  // Ordered-list move. Returns the target element, null (edge — fall
  // through to geometry) or false (handled, stay).
  function listMove(dir) {
    var list = cur.closest('[data-list]');
    if (!list) return null;
    var kind = list.getAttribute('data-list');
    var items = Array.prototype.filter.call(list.querySelectorAll('.f'), visible);
    var idx = items.indexOf(cur);
    if (idx < 0) return null;
    var fwd = isRtl() ? 'left' : 'right';
    var back = isRtl() ? 'right' : 'left';
    if (kind === 'h' || kind === 'v') {
      var nextKey = kind === 'h' ? fwd : 'down';
      var prevKey = kind === 'h' ? back : 'up';
      if (dir === nextKey) {
        if (idx + 1 < items.length) return items[idx + 1];
        if (list._onEnd) { list._onEnd(); items = Array.prototype.filter.call(list.querySelectorAll('.f'), visible); if (idx + 1 < items.length) return items[idx + 1]; }
        return list.hasAttribute('data-trap') ? false : null;
      }
      if (dir === prevKey) return idx > 0 ? items[idx - 1] : (list.hasAttribute('data-trap') ? false : null);
      return null;
    }
    if (kind === 'grid') {
      var top0 = items[0].offsetTop, cols = 0;
      while (cols < items.length && items[cols].offsetTop === top0) cols++;
      if (cols < 1) cols = 1;
      var col = idx % cols;
      if (dir === fwd) return (col < cols - 1 && idx + 1 < items.length) ? items[idx + 1] : false;
      if (dir === back) return col > 0 ? items[idx - 1] : null;
      if (dir === 'up') return idx - cols >= 0 ? items[idx - cols] : null;
      if (dir === 'down') {
        if (idx + cols * 3 >= items.length && list._onEnd) {
          list._onEnd();
          items = Array.prototype.filter.call(list.querySelectorAll('.f'), visible);
        }
        if (idx + cols < items.length) return items[idx + cols];
        var lastRow = Math.floor((items.length - 1) / cols);
        if (Math.floor(idx / cols) < lastRow) return items[items.length - 1];
        return false;
      }
    }
    return null;
  }

  function geoMove(dir) {
    var c = cur.getBoundingClientRect();
    var cx = (c.left + c.right) / 2, cy = (c.top + c.bottom) / 2;
    var best = null, bestScore = Infinity;
    var all = candidates();
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el === cur) continue;
      var r = el.getBoundingClientRect();
      var ex = (r.left + r.right) / 2, ey = (r.top + r.bottom) / 2;
      var primary, secondary;
      if (dir === 'right') { if (r.left < c.right - 4 && ex <= cx + 4) continue; primary = Math.max(0, r.left - c.right); secondary = Math.max(0, Math.max(r.top - c.bottom, c.top - r.bottom)) * 4 + Math.abs(ey - cy) * 0.5; }
      else if (dir === 'left') { if (r.right > c.left + 4 && ex >= cx - 4) continue; primary = Math.max(0, c.left - r.right); secondary = Math.max(0, Math.max(r.top - c.bottom, c.top - r.bottom)) * 4 + Math.abs(ey - cy) * 0.5; }
      else if (dir === 'down') { if (r.top < c.bottom - 4 && ey <= cy + 4) continue; primary = Math.max(0, r.top - c.bottom); secondary = Math.abs(ex - cx); }
      else { if (r.bottom > c.top + 4 && ey >= cy - 4) continue; primary = Math.max(0, c.top - r.bottom); secondary = Math.abs(ex - cx); }
      var score = primary + secondary;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    if (!best) return null;
    var s = secOf(best);
    if (s && s !== secOf(cur)) {
      var m = memory[s];
      if (m && document.body.contains(m) && visible(m) && inRoots(m)) return m;
    }
    return best;
  }

  function move(dir) {
    var now = Date.now();
    if (now - lastMoveAt < 55) return true;
    lastMoveAt = now;
    if (!cur || !document.body.contains(cur) || !visible(cur) || !inRoots(cur)) {
      var all = candidates();
      if (all.length) focus(all[0]);
      return true;
    }
    if (cur._nav && cur._nav(dir) === true) return true;
    var t = listMove(dir);
    if (t === false) return true;
    if (!t) t = geoMove(dir);
    if (t) { focus(t); return true; }
    var list = cur.closest('[data-list]');
    if (list && list._onEdge) list._onEdge(dir);
    return false;
  }

  function remember(sec, el) { memory[sec] = el; }
  function recall(sec) {
    var m = memory[sec];
    return (m && document.body.contains(m) && visible(m)) ? m : null;
  }
  function forget(sec) { delete memory[sec]; }

  return {
    get cur() { return cur; },
    focus: focus, blur: blur, move: move, setRoots: setRoots,
    remember: remember, recall: recall, forget: forget,
    ensureVisible: ensureVisible, resetTrack: resetTrack,
    onChange: function (fn) { listeners.push(fn); },
    isRtl: isRtl, remPx: remPx,
  };
})();
