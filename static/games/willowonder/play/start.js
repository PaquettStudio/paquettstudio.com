// Loads the game, shows how far it is, and says plainly when it cannot run here.
(function () {
  'use strict';
  var files = document.currentScript.dataset;
  var canvas = document.getElementById('unity-canvas');
  var load = document.getElementById('load'), bar = document.getElementById('bar'), say = document.getElementById('say'), again = document.getElementById('again');
  var MEMORY = 'There is not enough free memory for the game. Close some other tabs or apps, then try again.';
  var failed = false;

  function fail(text, canTryAgain) {
    if (failed) return;
    failed = true;
    load.className = 'failed';
    say.textContent = text;
    again.hidden = !canTryAgain;
  }
  function explain(error) {
    var text = String(error && error.message || error);
    console.error(text);
    if (/memory|allocat|table index|unreachable/i.test(text)) fail(MEMORY, true);
    else fail('The game could not be loaded. Check your connection, then try again.', true);
  }
  function show(part) {
    var percent = Math.round(part * 100);
    bar.firstElementChild.style.width = percent + '%';
    bar.setAttribute('aria-valuenow', percent);
  }
  again.addEventListener('click', function () { location.reload(); });

  // ---------------------------------------------------------------- the page around the game

  // Unity would keep the wheel for itself; the game does not use it, so the page may scroll.
  window.addEventListener('wheel', function (e) { e.stopImmediatePropagation(); }, { capture: true, passive: true });

  // Quiet while nobody sees the game. The site also says "hidden" when its game box is scrolled out of view.
  var contexts = [], quiet = [];
  ['AudioContext', 'webkitAudioContext'].forEach(function (name) {
    var Real = window[name];
    if (!Real) return;
    window[name] = function (options) {
      var context = options ? new Real(options) : new Real();
      contexts.push(context);
      return context;
    };
    window[name].prototype = Real.prototype;
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      quiet = contexts.filter(function (c) { return c.state === 'running'; });
      quiet.forEach(function (c) { c.suspend(); });
    } else {
      quiet.forEach(function (c) { c.resume(); });
      quiet = [];
    }
  });

  // ---------------------------------------------------------------- can it run here

  function hasWebGL2() {
    try {
      var gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return false;
      var lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return true;
    } catch (e) { return false; }
  }
  if (typeof WebAssembly !== 'object') return fail('This browser is too old for the game. Please try a newer one.');
  if (!hasWebGL2()) return fail('The game needs WebGL 2, which is missing or switched off in this browser. Please try another browser or device.');

  canvas.addEventListener('webglcontextlost', function () { if (load.hidden) { load.hidden = false; fail(MEMORY, true); } });

  var loader = document.createElement('script');
  loader.src = files.loader;
  loader.onerror = function () { explain('loader missing'); };
  loader.onload = function () {
    window.createUnityInstance(canvas, {
      dataUrl: files.data,
      frameworkUrl: files.framework,
      codeUrl: files.code,
      streamingAssetsUrl: 'StreamingAssets',
      companyName: 'Paquett Studio',
      productName: 'Willowonder',
      productVersion: files.version,
      // The progress is written to the browser's storage as soon as the game saves.
      autoSyncPersistentDataPath: true,
      // At least 720 pixels wide, so that small pictures stay smooth; more than twice the size on the page only costs memory.
      devicePixelRatio: Math.min(Math.max(window.devicePixelRatio || 1, 720 / canvas.clientWidth), 2),
      showBanner: function (text, type) { if (type === 'error') explain(text); else console.warn(text); },
    }, show).then(function () {
      if (failed) return;
      load.className = 'done';
      setTimeout(function () { load.hidden = true; }, 450);
    }).catch(explain);
  };
  document.body.appendChild(loader);
})();
