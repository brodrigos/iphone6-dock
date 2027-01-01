/* iPhone6 Dock client. ES2017 only: must run on Safari 12 (iOS 12). */
(function () {
  'use strict';

  var THEMES = ['neon', 'minimal', 'amber', 'ocean', 'custom'];
  var theme = 'neon';
  var offset = 0; // server clock minus phone clock, in ms
  var ws = null;
  var retry = 0;
  var retryTimer = null;
  var tickerSig = '';
  var currentConfig = null;
  var newsItems = [];
  var lang = 'pt';
  var lastWeather = null;

  var I18N = {
    pt: {
      locale: 'pt-BR', mem: 'MEMÓRIA', sys: 'SISTEMA', news: 'NOTÍCIAS', live: 'AO VIVO', off: 'OFF',
      noGpu: 'sem GPU', weather: 'Clima', setupPc: 'Configure no PC',
      emptyTicker: 'Sem notícias. Verifique a internet no PC e a configuração de notícias.'
    },
    en: {
      locale: 'en-US', mem: 'MEMORY', sys: 'SYSTEM', news: 'NEWS', live: 'LIVE', off: 'OFF',
      noGpu: 'no GPU', weather: 'Weather', setupPc: 'Set up on the PC',
      emptyTicker: 'No news. Check the internet on the PC and the news settings.'
    },
    it: {
      locale: 'it-IT', mem: 'MEMORIA', sys: 'SISTEMA', news: 'NOTIZIE', live: 'LIVE', off: 'OFF',
      noGpu: 'senza GPU', weather: 'Meteo', setupPc: 'Configura sul PC',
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
    setConn(connected);
    tickerSig = '';
    if (lastWeather) renderWeather(lastWeather);
    if (currentConfig) buildTicker(newsItems, currentConfig.ticker_speed);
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

  // Formatting ----------------------------------------------------------
  function fmtGb(gb) {
    if (gb === null || gb === undefined) return '—';
    return gb >= 10 ? Math.round(gb) + ' GB' : gb.toFixed(1) + ' GB';
  }

  function fmtUptime(sec) {
    if (sec === null || sec === undefined) return '—';
    var d = Math.floor(sec / 86400);
    var h = Math.floor((sec % 86400) / 3600);
    var m = Math.floor((sec % 3600) / 60);
    if (d > 0) return 'ON ' + d + 'd ' + h + 'h';
    if (h > 0) return 'ON ' + h + 'h ' + m + 'm';
    return 'ON ' + m + 'm';
  }

  function fmtRate(mbps) {
    if (mbps >= 1) return mbps.toFixed(1);
    var kbps = mbps * 1000;
    if (kbps >= 10) return Math.round(kbps) + 'K';
    return kbps.toFixed(1) + 'K';
  }

  function sparkPoints(values, maxY, height) {
    if (!values || values.length < 2) return '';
    var top = maxY && maxY > 0 ? maxY : 100;
    var n = values.length;
    var out = [];
    for (var i = 0; i < n; i++) {
      var x = (i / (n - 1)) * 120;
      var y = height - 1 - (clamp(values[i], 0, top) / top) * (height - 2);
      out.push(x.toFixed(1) + ',' + y.toFixed(1));
    }
    return out.join(' ');
  }

  function setText(id, text) {
    var el = $(id);
    if (el && el.textContent !== text) el.textContent = text;
  }

  // Metrics -------------------------------------------------------------
  function renderMetrics(m, h) {
    if (!m) return;
    h = h || {};

    // CPU
    var cpu = m.cpu || {};
    setText('cpu-val', Math.round(cpu.percent || 0));
    var bits = [];
    if (cpu.temp !== null && cpu.temp !== undefined) bits.push(Math.round(cpu.temp) + '°C');
    if (cpu.freq_mhz) bits.push((cpu.freq_mhz / 1000).toFixed(1) + ' GHz');
    setText('cpu-sub', bits.join(' · ') || (cpu.cores || 0) + ' threads');
    $('cpu-spark').setAttribute('points', sparkPoints(h.cpu, 100, 28));

    var cores = $('cores');
    var per = cpu.per_core || [];
    if (cores.childNodes.length !== per.length) {
      cores.innerHTML = '';
      for (var i = 0; i < per.length; i++) {
        var bar = document.createElement('div');
        bar.className = 'core';
        bar.appendChild(document.createElement('i'));
        cores.appendChild(bar);
      }
    }
    for (var k = 0; k < per.length; k++) {
      var fill = cores.childNodes[k].firstChild;
      fill.style.height = clamp(per[k], 2, 100) + '%';
    }

    // GPU
    var gpu = m.gpu;
    if (gpu) {
      setText('gpu-val', gpu.util === null || gpu.util === undefined ? '--' : Math.round(gpu.util));
      setText('gpu-name', gpu.temp !== null && gpu.temp !== undefined ? Math.round(gpu.temp) + '°C' : 'NVIDIA');
      $('gpu-spark').setAttribute('points', sparkPoints(h.gpu, 100, 28));
      $('gpu-bar').style.width = clamp(gpu.mem_percent || 0, 0, 100) + '%';
      if (gpu.mem_used_mb !== null && gpu.mem_used_mb !== undefined && gpu.mem_total_mb) {
        setText('gpu-sub', 'VRAM ' + (gpu.mem_used_mb / 1024).toFixed(1) + ' / ' + (gpu.mem_total_mb / 1024).toFixed(0) + ' GB');
      } else {
        setText('gpu-sub', 'VRAM —');
      }
    } else {
      setText('gpu-val', '--');
      setText('gpu-name', t('noGpu'));
      setText('gpu-sub', 'VRAM —');
      $('gpu-bar').style.width = '0%';
      $('gpu-spark').setAttribute('points', '');
    }

    // Memory
    var ram = m.ram || {};
    setText('mem-val', Math.round(ram.percent || 0));
    setText('mem-sub', fmtGb(ram.used_gb) + ' / ' + fmtGb(ram.total_gb));
    $('mem-spark').setAttribute('points', sparkPoints(h.ram, 100, 28));
    $('swap-bar').style.width = clamp(ram.swap_percent || 0, 0, 100) + '%';
    setText('swap-sub', 'Swap ' + Math.round(ram.swap_percent || 0) + '%');

    // Network + disks + uptime
    var net = m.net || {};
    setText('net-down', fmtRate(net.down_mbps || 0));
    setText('net-up', fmtRate(net.up_mbps || 0));
    var downH = h.down || [];
    var upH = h.up || [];
    var maxNet = 0.01;
    downH.concat(upH).forEach(function (v) { if (v > maxNet) maxNet = v; });
    $('net-down-line').setAttribute('points', sparkPoints(downH, maxNet, 24));
    $('net-up-line').setAttribute('points', sparkPoints(upH, maxNet, 24));
    setText('uptime', fmtUptime(m.uptime));

    var disks = m.disks || [];
    var diskBox = $('disks');
    var sig = disks.map(function (d) { return d.mount; }).join('|');
    if (diskBox.getAttribute('data-sig') !== sig) {
      diskBox.setAttribute('data-sig', sig);
      diskBox.innerHTML = '';
      disks.forEach(function (d) {
        var row = document.createElement('div');
        row.className = 'disk';
        var name = document.createElement('span');
        name.className = 'disk-name';
        name.textContent = d.mount === '/' ? 'ROOT' : d.mount.replace(/^\//, '').toUpperCase();
        var bar = document.createElement('div');
        bar.className = 'bar';
        var fill = document.createElement('i');
        bar.appendChild(fill);
        var pct = document.createElement('span');
        pct.className = 'disk-pct';
        row.appendChild(name);
        row.appendChild(bar);
        row.appendChild(pct);
        diskBox.appendChild(row);
      });
    }
    disks.forEach(function (d, idx) {
      var row = diskBox.childNodes[idx];
      if (!row) return;
      row.childNodes[1].firstChild.style.width = clamp(d.percent, 0, 100) + '%';
      row.childNodes[2].textContent = Math.round(d.percent) + '%';
    });
  }

  // Weather -------------------------------------------------------------
  function localDesc(desc) {
    if (!desc) return t('weather');
    if (typeof desc === 'string') return desc;
    return desc[lang] || desc.pt || desc.en || t('weather');
  }

  function renderWeather(w) {
    lastWeather = w;
    if (!w) {
      setText('w-emoji', '☁️');
      setText('w-temp', '--°');
      setText('w-desc', t('weather'));
      setText('w-city', t('setupPc'));
      return;
    }
    setText('w-emoji', w.emoji || '🌡️');
    var unit = w.units === 'imperial' ? '°F' : '°C';
    setText('w-temp', (w.temp === null || w.temp === undefined ? '--' : Math.round(w.temp)) + unit);
    setText('w-desc', localDesc(w.desc));
    setText('w-city', w.city + (w.region ? ', ' + w.region : ''));
  }

  // Ticker --------------------------------------------------------------
  function buildTicker(items, speed) {
    var track = $('ticker-track');
    var sig = (items || []).map(function (i) { return i.title; }).join('|') + '#' + speed + '#' + lang;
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
      newsItems = (state.news && state.news.items) || [];
      buildTicker(newsItems, cfg.ticker_speed);
    }
    renderMetrics(state.metrics, state.history);
    renderWeather(state.weather);
  }

  // WebSocket -----------------------------------------------------------
  function setConn(online) {
    connected = online;
    var el = $('conn');
    el.className = 'conn ' + (online ? 'online' : 'offline');
    setText('conn-label', online ? t('live') : t('off'));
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
