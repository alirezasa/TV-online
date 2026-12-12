// Platform adapter: one UI, three hosts.
//  - 'tizen'   Samsung Smart TV web app (window.tizen + webapis).
//  - 'android' Android TV shell (window.AndroidTV, a @JavascriptInterface
//              injected by MainActivity; Back and the channel keys are
//              forwarded from Java into window.TVApp).
//  - 'web'     any other browser (development / PC preview).
// Everything else in the app talks to the device only through here.
var Platform = (function () {
  var name = 'web';
  try {
    if (typeof window.tizen !== 'undefined' && window.tizen.tvinputdevice) name = 'tizen';
    else if (typeof window.AndroidTV !== 'undefined') name = 'android';
  } catch (e) { name = 'web'; }

  // Logical key names used by the app.
  var CODE = {
    37: 'Left', 38: 'Up', 39: 'Right', 40: 'Down', 13: 'Enter', 29443: 'Enter', 65376: 'Enter',
    27: 'Back', 10009: 'Back', 461: 'Back', 166: 'Back',
    8: 'Backspace',
    10252: 'PlayPause', 179: 'PlayPause', 415: 'Play', 19: 'Pause', 413: 'Stop', 178: 'Stop',
    427: 'ChUp', 428: 'ChDown', 33: 'ChUp', 34: 'ChDown', 176: 'ChUp', 177: 'ChDown',
    457: 'Info', 10073: 'List', 403: 'Red', 404: 'Green', 405: 'Yellow', 406: 'Blue',
    412: 'Rewind', 417: 'FastForward',
  };
  var KEYNAME = {
    ArrowLeft: 'Left', ArrowUp: 'Up', ArrowRight: 'Right', ArrowDown: 'Down', Left: 'Left', Up: 'Up', Right: 'Right', Down: 'Down',
    Enter: 'Enter', NumpadEnter: 'Enter', Accept: 'Enter', Select: 'Enter',
    Escape: 'Back', Esc: 'Back', BrowserBack: 'Back', GoBack: 'Back', XF86Back: 'Back',
    Backspace: 'Backspace',
    MediaPlayPause: 'PlayPause', MediaPlay: 'Play', MediaPause: 'Pause', MediaStop: 'Stop',
    ChannelUp: 'ChUp', ChannelDown: 'ChDown', PageUp: 'ChUp', PageDown: 'ChDown',
    MediaTrackNext: 'ChUp', MediaTrackPrevious: 'ChDown',
    Info: 'Info', ColorF0Red: 'Red', ColorF1Green: 'Green', ColorF2Yellow: 'Yellow', ColorF3Blue: 'Blue',
  };

  function keyOf(e) {
    var kc = e.keyCode || e.which || 0;
    if (kc >= 48 && kc <= 57 && !e.shiftKey) return { name: String(kc - 48) };
    if (kc >= 96 && kc <= 105) return { name: String(kc - 96) };
    if (CODE[kc]) {
      // On a PC keyboard Backspace edits search text; on TVs 8 is rare.
      return { name: CODE[kc] };
    }
    if (e.key && KEYNAME[e.key]) return { name: KEYNAME[e.key] };
    if (e.key && e.key.length === 1) return { name: 'Char', ch: e.key };
    return null;
  }

  function registerTizenKeys() {
    var keys = ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaRewind', 'MediaFastForward',
      'ChannelUp', 'ChannelDown', 'Info', 'ChannelList', 'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue',
      '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    for (var i = 0; i < keys.length; i++) {
      try { window.tizen.tvinputdevice.registerKey(keys[i]); } catch (e) { /* key not on this model */ }
    }
  }

  function screenSaver(on) {
    try {
      if (name === 'tizen' && window.webapis && window.webapis.appcommon) {
        var st = window.webapis.appcommon.AppCommonScreenSaverState;
        window.webapis.appcommon.setScreenSaver(on ? st.SCREEN_SAVER_ON : st.SCREEN_SAVER_OFF);
      } else if (name === 'android' && window.AndroidTV.keepScreenOn) {
        window.AndroidTV.keepScreenOn(!on);
      }
    } catch (e) { /* not available */ }
  }

  function exit() {
    try {
      if (name === 'tizen') { window.tizen.application.getCurrentApplication().exit(); return; }
      if (name === 'android') { window.AndroidTV.exit(); return; }
    } catch (e) { /* fall through */ }
    try { window.close(); } catch (e2) { /* browsers may refuse */ }
  }

  function version() {
    try {
      if (name === 'tizen') return window.tizen.application.getCurrentApplication().appInfo.version;
      if (name === 'android' && window.AndroidTV.version) return window.AndroidTV.version();
    } catch (e) { /* ignore */ }
    return document.documentElement.getAttribute('data-version') || '2.0.0';
  }

  function model() {
    try {
      if (name === 'tizen' && window.webapis && window.webapis.productinfo) return 'Samsung ' + window.webapis.productinfo.getModel();
      if (name === 'android' && window.AndroidTV.model) return window.AndroidTV.model();
    } catch (e) { /* ignore */ }
    return 'Web';
  }

  function init() {
    if (name === 'tizen') registerTizenKeys();
    document.documentElement.className += ' pf-' + name;
  }

  return { name: name, keyOf: keyOf, init: init, exit: exit, screenSaver: screenSaver, version: version, model: model };
})();
