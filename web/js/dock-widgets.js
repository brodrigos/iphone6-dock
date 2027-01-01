/* Metrics and weather widgets for iPhone6 Dock. ES2017: must run on Safari 12. */
(function () {
  'use strict';

  var L = {
    pt: { weather: 'Clima', setupPc: 'Configure no PC', noGpu: 'sem GPU', tomorrow: 'AMANHÃ', net: 'rede', usb: 'USB' },
    en: { weather: 'Weather', setupPc: 'Set up on the PC', noGpu: 'no GPU', tomorrow: 'TOMORROW', net: 'network', usb: 'USB' },
    it: { weather: 'Meteo', setupPc: 'Configura sul PC', noGpu: 'senza GPU', tomorrow: 'DOMANI', net: 'rete', usb: 'USB' }
  };
  var lang = 'pt';
  var weatherLoaded = false;
  var lastWeather = null;

  function $(id) { return document.getElementById(id); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function pack() { return L[lang] || L.pt; }

  function setText(id, text) {
    var el = $(id);
    if (el && el.textContent !== text) el.textContent = text;
  }

  function setDonut(id, pct) {
    var el = $(id);
    if (!el) return;
    var v = clamp(pct || 0, 0, 100);
    el.style.strokeDasharray = v.toFixed(1) + ' 100';
  }

  function level(p) {
    p = clamp(p || 0, 0, 100);
    if (p <= 25) return 0;
    if (p <= 50) return 1;
    if (p <= 75) return 2;
    return 3;
  }

  function setCenterLevel(id, pct) {
    var el = $(id);
    if (!el) return;
    var cls = 'donut-center lv' + level(pct);
    if (el.className !== cls) el.className = cls;
  }

  function fmtGb(gb) {
    if (gb === null || gb === undefined) return '—';
    return gb >= 10 ? Math.round(gb) + ' GB' : gb.toFixed(1) + ' GB';
  }

  function fmtSize(gb) {
    if (gb === null || gb === undefined) return '';
    if (gb >= 1000) return (gb / 1000).toFixed(1) + 'T';
    if (gb >= 10) return Math.round(gb) + 'G';
    return gb.toFixed(1) + 'G';
  }

  function fmtWatts(w) {
    if (w === null || w === undefined) return '—';
    return Math.round(w) + ' W';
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
    if (mbps >= 1) return { v: mbps.toFixed(1), u: 'MB/s' };
    var kbps = mbps * 1000;
    if (kbps >= 10) return { v: String(Math.round(kbps)), u: 'KB/s' };
    return { v: kbps.toFixed(1), u: 'KB/s' };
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

  function renderSlots(slots) {
    var box = $('ram-slots');
    if (!box) return;
    if (!slots || !slots.length) {
      box.style.display = 'none';
      return;
    }
    box.style.display = '';
    var sig = slots.map(function (s) { return (s.used ? '1' : '0') + (s.size_gb || ''); }).join('|');
    if (box.getAttribute('data-sig') === sig) return;
    box.setAttribute('data-sig', sig);
    box.innerHTML = '';
    slots.forEach(function (s) {
      var slot = document.createElement('div');
      slot.className = 'ram-slot' + (s.used ? ' used' : '');
      if (s.used) {
        var stick = document.createElement('span');
        stick.className = 'ram-stick';
        slot.appendChild(stick);
      }
      box.appendChild(slot);
    });
  }

  function renderDisks(disks) {
    var box = $('disks');
    if (!box) return;
    var p = pack();
    var sig = disks.map(function (d) {
      return (d.mount || '') + ':' + (d.kind || '') + ':' + (d.name || '') + ':' + (d.total_gb || 0);
    }).join('|');
    if (box.getAttribute('data-sig') !== sig) {
      box.setAttribute('data-sig', sig);
      box.innerHTML = '';
      disks.forEach(function (d) {
        var row = document.createElement('div');
        row.className = 'disk' + (d.kind === 'net' ? ' net' : d.kind === 'usb' ? ' usb' : '');
        var name = document.createElement('span');
        name.className = 'disk-name';
        name.textContent = d.name || d.mount;
        name.setAttribute('title', d.mount + (d.kind === 'net' ? ' (' + p.net + ')' : d.kind === 'usb' ? ' (' + p.usb + ')' : ''));
        var size = document.createElement('span');
        size.className = 'disk-size';
        size.textContent = fmtSize(d.total_gb);
        var bar = document.createElement('div');
        bar.className = 'bar';
        bar.appendChild(document.createElement('i'));
        var pct = document.createElement('span');
        pct.className = 'disk-pct';
        row.appendChild(name);
        row.appendChild(size);
        row.appendChild(bar);
        row.appendChild(pct);
        box.appendChild(row);
      });
    }
    disks.forEach(function (d, idx) {
      var row = box.childNodes[idx];
      if (!row) return;
      var lvl = level(d.percent);
      var fill = row.childNodes[2].firstChild;
      fill.className = 'lv' + lvl;
      fill.style.width = clamp(d.percent, 0, 100) + '%';
      var pct = row.childNodes[3];
      pct.className = 'disk-pct lv' + lvl;
      pct.textContent = Math.round(d.percent) + '%';
    });
  }

  function onMetrics(m, h) {
    if (!m) return;
    h = h || {};

    // CPU
    var cpu = m.cpu || {};
    var cpuPct = Math.round(cpu.percent || 0);
    setText('cpu-val', cpuPct);
    setDonut('cpu-ring', cpuPct);
    setCenterLevel('cpu-center', cpuPct);
    var bits = [];
    if (cpu.temp !== null && cpu.temp !== undefined) bits.push(Math.round(cpu.temp) + '°C');
    if (cpu.freq_mhz) bits.push((cpu.freq_mhz / 1000).toFixed(1) + ' GHz');
    setText('cpu-sub', bits.join(' · ') || (cpu.cores || 0) + ' threads');
    var temp = cpu.temp === null || cpu.temp === undefined ? null : cpu.temp;
    setText('cpu-temp-label', 'TEMP ' + (temp === null ? '—' : Math.round(temp) + '°C'));
    setText('cpu-power-label', 'PWR ' + fmtWatts(cpu.power));
    var mark = $('cpu-temp-mark');
    if (mark) {
      if (temp === null) {
        mark.style.display = 'none';
      } else {
        mark.style.display = 'block';
        mark.style.left = clamp(temp, 0, 100) + '%';
      }
    }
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
      var util = gpu.util === null || gpu.util === undefined ? null : Math.round(gpu.util);
      setText('gpu-val', util === null ? '--' : util);
      setDonut('gpu-ring', util || 0);
      setCenterLevel('gpu-center', util || 0);
      setText('gpu-name', gpu.temp !== null && gpu.temp !== undefined ? Math.round(gpu.temp) + '°C' : 'NVIDIA');
      $('gpu-bar').style.width = clamp(gpu.mem_percent || 0, 0, 100) + '%';
      var gpuPwr = 'PWR ' + fmtWatts(gpu.power);
      if (gpu.power !== null && gpu.power !== undefined && gpu.power_limit) {
        gpuPwr += ' / ' + Math.round(gpu.power_limit) + ' W';
      }
      setText('gpu-power', gpuPwr);
      if (gpu.mem_used_mb !== null && gpu.mem_used_mb !== undefined && gpu.mem_total_mb) {
        setText('gpu-sub', 'VRAM ' + (gpu.mem_used_mb / 1024).toFixed(1) + ' / ' + (gpu.mem_total_mb / 1024).toFixed(0) + ' GB');
      } else {
        setText('gpu-sub', 'VRAM —');
      }
    } else {
      setText('gpu-val', '--');
      setDonut('gpu-ring', 0);
      setCenterLevel('gpu-center', 0);
      setText('gpu-name', pack().noGpu);
      setText('gpu-sub', 'VRAM —');
      setText('gpu-power', 'PWR —');
      $('gpu-bar').style.width = '0%';
    }

    // Memory
    var ram = m.ram || {};
    var ramPct = Math.round(ram.percent || 0);
    setText('mem-sub', ramPct + '%');
    setDonut('mem-ring', ramPct);
    setCenterLevel('mem-center', ramPct);
    var used = ram.used_gb;
    var total = ram.total_gb;
    if (used === null || used === undefined) {
      setText('mem-val', '--');
      setText('mem-total', '');
    } else {
      setText('mem-val', used >= 10 ? String(Math.round(used)) : used.toFixed(1));
      setText('mem-total', total ? '/' + Math.round(total) + 'G' : '');
    }
    renderSlots(ram.slots);

    // Network + uptime + drives
    var net = m.net || {};
    var rDown = fmtRate(net.down_mbps || 0);
    var rUp = fmtRate(net.up_mbps || 0);
    setText('net-down', rDown.v);
    setText('net-down-unit', rDown.u);
    setText('net-up', rUp.v);
    setText('net-up-unit', rUp.u);
    var downH = h.down || [];
    var upH = h.up || [];
    var maxNet = 0.01;
    downH.concat(upH).forEach(function (v) { if (v > maxNet) maxNet = v; });
    $('net-down-line').setAttribute('points', sparkPoints(downH, maxNet, 24));
    $('net-up-line').setAttribute('points', sparkPoints(upH, maxNet, 24));
    setText('uptime', fmtUptime(m.uptime));
    renderDisks(m.disks || []);
  }

  function localDesc(desc, p) {
    if (!desc) return p.weather;
    if (typeof desc === 'string') return desc;
    return desc[lang] || desc.pt || desc.en || p.weather;
  }

  function renderWeather(w) {
    var p = pack();
    if (!w) {
      setText('w-emoji', '☁️');
      setText('w-temp', '--°');
      setText('w-desc', p.weather);
      setText('w-city', p.setupPc);
      setText('w-t-label', p.tomorrow);
      setText('w-t-emoji', '');
      setText('w-t-min', '--°');
      setText('w-t-max', '--°');
      return;
    }
    setText('w-emoji', w.emoji || '🌡️');
    var unit = w.units === 'imperial' ? '°F' : '°C';
    setText('w-temp', (w.temp === null || w.temp === undefined ? '--' : Math.round(w.temp)) + unit);
    setText('w-desc', localDesc(w.desc, p));
    setText('w-city', w.city + (w.region ? ', ' + w.region : ''));
    setText('w-t-label', p.tomorrow);
    var day = w.days && w.days.length > 1 ? w.days[1] : null;
    if (day) {
      setText('w-t-emoji', day.emoji || '');
      setText('w-t-min', day.min === null || day.min === undefined ? '--°' : Math.round(day.min) + '°');
      setText('w-t-max', day.max === null || day.max === undefined ? '--°' : Math.round(day.max) + '°');
    } else {
      setText('w-t-emoji', '');
      setText('w-t-min', '--°');
      setText('w-t-max', '--°');
    }
  }

  function onWeather(w) {
    weatherLoaded = true;
    lastWeather = w;
    renderWeather(w);
  }

  function onConfig(cfg) {
    if (!cfg) return;
    var size = parseInt(cfg.news_font_size, 10) || 12;
    document.documentElement.style.setProperty('--news-fs', size + 'px');
    var scale = parseInt(cfg.card_font_scale, 10) || 100;
    document.documentElement.style.setProperty('--card-fs', (scale / 100).toFixed(2));
  }

  function setLang(code) {
    if (!L[code]) code = 'pt';
    if (code === lang) return;
    lang = code;
    if (weatherLoaded) renderWeather(lastWeather);
  }

  window.DockWidgets = {
    onMetrics: onMetrics,
    onWeather: onWeather,
    onConfig: onConfig,
    setLang: setLang
  };
})();
