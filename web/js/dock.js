/* iPhone6 Dock client. ES2017 only: must run on Safari 12 (iOS 12). */
(function () {
  'use strict';

  var THEMES = ['neon', 'minimal', 'amber', 'ocean', 'matrix', 'sunset', 'nord', 'sakura', 'crimson', 'custom'];
  var theme = 'neon';
  var offset = 0; // server clock minus phone clock, in ms
  var ws = null;
  var retry = 0;
  var retryTimer = null;
  var tickerSig = '';
  var currentConfig = null;
  var newsItems = [];
  var lang = 'pt';
  var newsFont = 12;

  var I18N = {
    pt: {
      locale: 'pt-BR', mem: 'MEMÓRIA', sys: 'SISTEMA', news: 'NOTÍCIAS',
      emptyTicker: 'Sem notícias. Verifique a internet no PC e a configuração de notícias.'
    },
    en: {
      locale: 'en-US', mem: 'MEMORY', sys: 'SYSTEM', news: 'NEWS',
      emptyTicker: 'No news. Check the internet on the PC and the news settings.'
    },
    it: {
      locale: 'it-IT', mem: 'MEMORIA', sys: 'SISTEMA', news: 'NOTIZIE',
      emptyTicker: 'Nessuna notizia. Controlla internet sul PC e le impostazioni delle notizie.'
    }
  };
  var dateFmt = null;
  var connected = false;

  function $(id) { return document.getElementById(id); }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function t(key) {
    var pack = I18N[lang] || I18N.pt;
    return pack[key];
  }

  function setText(id, text) {
    var el = $(id);
    if (el && el.textContent !== text) el.textContent = text;
  }

  function widgets() { return window.DockWidgets || null; }

  function setLanguage(code) {
    if (!I18N[code]) code = 'pt';
    if (code === lang && dateFmt) return;
    lang = code;
    setText('mem-label', t('mem'));
    setText('sys-label', t('sys'));
    setText('ticker-label', t('news'));
    try {
      dateFmt = new Intl.DateTimeFormat(t('locale'), { weekday: 'long', day: 'numeric', month: 'long' });
    } catch (e) { dateFmt = null; }
    tickerSig = '';
    if (widgets()) widgets().setLang(lang);
    if (currentConfig) buildTicker(newsItems, currentConfig.ticker_speed, newsFont);
  }

  // Theme ---------------------------------------------------------------
  function applyTheme(name) {
    if (THEMES.indexOf(name) < 0) name = 'neon';
    theme = name;
    document.body.setAttribute('data-theme', name);
    var root = document.documentElement;
    var custom = currentConfig && currentConfig.custom_theme;
    if (name === 'custom' && custom) {
      root.style.setProperty('--bg', custom.bg);
      root.style.setProperty('--bg2', custom.panel);
      root.style.setProperty('--panel', custom.panel);
      root.style.setProperty('--accent', custom.accent);
      root.style.setProperty('--accent2', custom.accent2);
      root.style.setProperty('--text', custom.text);
      root.style.setProperty('--muted', custom.muted);
      root.style.setProperty('--border', custom.accent);
      root.style.setProperty('--track', 'rgba(255,255,255,0.10)');
      root.style.setProperty('--up', custom.accent2);
    } else {
      ['--bg', '--bg2', '--panel', '--accent', '--accent2', '--text', '--muted', '--border', '--track', '--up'].forEach(function (p) {
        root.style.removeProperty(p);
      });
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      var cssBg = getComputedStyle(document.body).getPropertyValue('--bg');
      if (cssBg) meta.setAttribute('content', cssBg.trim());
    }
  }

  var themeBtn = $('theme-btn');
  themeBtn.addEventListener('click', function () {
    var idx = THEMES.indexOf(theme);
    var next = THEMES[(idx + 1) % THEMES.length];
    applyTheme(next);
    currentConfig = currentConfig || {};
    currentConfig.theme = next;
    fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme: next })
    }).catch(function () {});
  });

  // Clock ---------------------------------------------------------------
  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function tickClock() {
    var d = new Date(Date.now() + offset);
    $('clock-hm').textContent = pad(d.getHours()) + ':' + pad(d.getMinutes());
    $('clock-sec').textContent = pad(d.getSeconds());
    var text;
    try {
      text = dateFmt ? dateFmt.format(d) : d.toLocaleDateString();
    } catch (e) { text = d.toLocaleDateString(); }
    $('date').textContent = text;
  }
  setInterval(tickClock, 200);

  // Ticker --------------------------------------------------------------
  function buildTicker(items, speed, font) {
    var track = $('ticker-track');
    var sig = (items || []).map(function (i) { return i.title; }).join('|') + '#' + speed + '#' + lang + '#' + font;
    if (sig === tickerSig) return;
    tickerSig = sig;
    track.innerHTML = '';
    if (!items || !items.length) {
      var empty = document.createElement('span');
      empty.className = 'ticker-empty';
      empty.textContent = t('emptyTicker');
      track.appendChild(empty);
      track.style.webkitAnimation = 'none';
      track.style.animation = 'none';
      return;
    }
    var group = document.createElement('span');
    group.className = 'ticker-group';
    items.forEach(function (item) {
      var span = document.createElement('span');
      span.className = 'news-item';
      if (item.source) {
        var src = document.createElement('span');
        src.className = 'news-src';
        src.textContent = item.source;
        span.appendChild(src);
      }
      span.appendChild(document.createTextNode(item.title));
      group.appendChild(span);
    });
    var clone = group.cloneNode(true);
    track.appendChild(group);
    track.appendChild(clone);
    // Measure after layout, then apply duration.
    var width = group.offsetWidth || 1;
    var seconds = Math.max(20, width / Math.max(15, speed || 55));
    track.style.webkitAnimation = 'none';
    track.style.animation = 'none';
    /* force reflow so the animation restarts with the new duration */
    void track.offsetWidth;
    track.style.webkitAnimation = 'ticker-scroll ' + seconds.toFixed(1) + 's linear infinite';
    track.style.animation = 'ticker-scroll ' + seconds.toFixed(1) + 's linear infinite';
  }

  // State ---------------------------------------------------------------
  function render(state) {
    if (!state) return;
    if (state.server_time) offset = state.server_time * 1000 - Date.now();
    if (state.config) {
      var cfg = state.config;
      currentConfig = cfg;
      applyTheme(cfg.theme);
      setLanguage(cfg.language || 'pt');
      newsFont = parseInt(cfg.news_font_size, 10) || 12;
      if (widgets()) widgets().onConfig(cfg);
      newsItems = (state.news && state.news.items) || [];
      buildTicker(newsItems, cfg.ticker_speed, newsFont);
    }
    if (widgets()) {
      widgets().onMetrics(state.metrics, state.history);
      widgets().onWeather(state.weather);
    }
  }

  // WebSocket -----------------------------------------------------------
  function setConn(online) {
    connected = online;
    var el = $('conn');
    el.className = 'conn ' + (online ? 'online' : 'offline');
  }

  function connect() {
    var proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
    try {
      ws = new WebSocket(proto + location.host + '/ws');
    } catch (e) {
      scheduleReconnect();
      return;
    }
    ws.onopen = function () {
      retry = 0;
      setConn(true);
    };
    ws.onmessage = function (ev) {
      try {
        var msg = JSON.parse(ev.data);
        if (msg && msg.t === 'state') render(msg);
      } catch (e) {}
    };
    ws.onclose = function () {
      setConn(false);
      scheduleReconnect();
    };
    ws.onerror = function () {
      try { ws.close(); } catch (e) {}
    };
  }

  function scheduleReconnect() {
    if (retryTimer) return;
    retry = Math.min(retry + 1, 6);
    var delay = retry === 1 ? 500 : Math.min(5000, retry * 1000);
    retryTimer = setTimeout(function () {
      retryTimer = null;
      connect();
    }, delay);
  }

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && (!ws || ws.readyState > 1)) {
      if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
      connect();
    }
  });

  // Re-evaluate the Safari landscape offset on rotation / resize.
  window.addEventListener('resize', function () {
    if (window.__dockLayout) window.__dockLayout();
  });
  window.addEventListener('orientationchange', function () {
    setTimeout(function () {
      if (window.__dockLayout) window.__dockLayout();
      tickClock();
    }, 150);
  });

  tickClock();
  connect();
})();
