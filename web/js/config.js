(function () {
  'use strict';

  var THEME_META = [
    { id: 'neon', label: 'Neon', desc: 'escuro, ciano e rosa', bg: '#04060f', panel: '#0d142c', accent: '#38f2ff', text: '#eaf4ff' },
    { id: 'minimal', label: 'Minimal', desc: 'claro e limpo', bg: '#eef2f8', panel: '#ffffff', accent: '#2563eb', text: '#0f172a' },
    { id: 'amber', label: 'Âmbar', desc: 'retrô, laranja', bg: '#0a0602', panel: '#221608', accent: '#ffb000', text: '#ffe9c4' },
    { id: 'ocean', label: 'Ocean', desc: 'azul profundo, verde', bg: '#03131e', panel: '#06344a', accent: '#34d399', text: '#e6fbff' },
    { id: 'custom', label: 'Personalizado', desc: 'suas cores', bg: '#05060d', panel: '#0d1222', accent: '#38f2ff', text: '#eaf4ff' }
  ];

  var state = { config: null, selectedCity: null, selectedTheme: null };

  function $(id) { return document.getElementById(id); }

  function msg(text, isError) {
    var el = $('save-msg');
    el.textContent = text || '';
    el.className = 'save-msg' + (isError ? ' error' : '');
    if (text) setTimeout(function () { if (el.textContent === text) el.textContent = ''; }, 4000);
  }

  function fmtTime(ts) {
    if (!ts) return 'nunca';
    var d = new Date(ts * 1000);
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function renderThemes() {
    var box = $('themes');
    box.innerHTML = '';
    THEME_META.forEach(function (t) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-card' + (state.selectedTheme === t.id ? ' active' : '');
      var sw = document.createElement('div');
      sw.className = 'swatch';
      sw.style.background = 'linear-gradient(135deg,' + t.bg + ',' + t.panel + ')';
      sw.style.color = t.accent;
      sw.style.border = '1px solid ' + t.accent;
      sw.textContent = 'Aa 12:45';
      var b = document.createElement('b');
      b.textContent = t.label;
      var s = document.createElement('small');
      s.textContent = t.desc;
      btn.appendChild(sw);
      btn.appendChild(b);
      btn.appendChild(s);
      btn.addEventListener('click', function () {
        state.selectedTheme = t.id;
        renderThemes();
        $('custom-colors').className = 'colors' + (t.id === 'custom' ? '' : ' disabled');
      });
      box.appendChild(btn);
    });
  }

  function fillConfig(cfg) {
    state.config = cfg;
    state.selectedTheme = cfg.theme;
    var city = cfg.city;
    $('city-current').textContent = city.name + (city.admin1 ? ', ' + city.admin1 : '');
    $('city-meta').textContent = city.country + ' · ' + city.latitude.toFixed(3) + ', ' + city.longitude.toFixed(3);
    $('units').value = cfg.weather_units;
    var radios = document.querySelectorAll('input[name="mode"]');
    for (var i = 0; i < radios.length; i++) radios[i].checked = radios[i].value === cfg.news.mode;
    $('region').value = cfg.news.region;
    $('news-query').value = cfg.news.query || '';
    $('ticker-speed').value = cfg.ticker_speed;
    $('speed-label').textContent = cfg.ticker_speed;
    var c = cfg.custom_theme;
    $('c-bg').value = c.bg;
    $('c-panel').value = c.panel;
    $('c-accent').value = c.accent;
    $('c-accent2').value = c.accent2;
    $('c-text').value = c.text;
    $('c-muted').value = c.muted;
    $('custom-colors').className = 'colors' + (cfg.theme === 'custom' ? '' : ' disabled');
    renderThemes();
  }

  function fillRegions(regions) {
    var sel = $('region');
    sel.innerHTML = '';
    regions.forEach(function (r) {
      var opt = document.createElement('option');
      opt.value = r.code;
      opt.textContent = r.label + ' (' + r.hl + ')';
      sel.appendChild(opt);
    });
  }

  function load() {
    fetch('/api/config').then(function (r) { return r.json(); }).then(function (data) {
      fillRegions(data.regions || []);
      fillConfig(data.config);
      $('ver-pill').textContent = 'v' + data.version;
      if (data.urls && data.urls.dock && data.urls.dock.length) $('url-dock').textContent = data.urls.dock[0];
      $('url-config').textContent = data.urls ? data.urls.config : '';
      updateStatus(data.status);
    }).catch(function (e) {
      msg('Erro ao carregar configuração: ' + e, true);
    });
  }

  function updateStatus(status) {
    if (!status) return;
    $('clients-pill').textContent = status.clients === 1 ? '1 tela conectada' : status.clients + ' telas conectadas';
    var ws = 'Clima: ' + (status.weather_error ? 'erro (' + status.weather_error + ')' : 'atualizado às ' + fmtTime(status.weather_updated));
    var ns = 'Notícias: ' + (status.news_error ? 'erro (' + status.news_error + ')' : 'atualizadas às ' + fmtTime(status.news_updated));
    $('weather-status').textContent = ws;
    $('news-status').textContent = ns;
  }

  function refreshStatus() {
    fetch('/api/config').then(function (r) { return r.json(); }).then(function (data) {
      updateStatus(data.status);
      $('ver-pill').textContent = 'v' + data.version;
    }).catch(function () {});
  }

  function searchCity() {
    var q = $('city-search').value.trim();
    var box = $('city-results');
    if (q.length < 2) {
      box.innerHTML = '<p class="hint">Digite pelo menos 2 letras.</p>';
      return;
    }
    box.innerHTML = '<p class="hint">Buscando…</p>';
    fetch('/api/geocode?q=' + encodeURIComponent(q)).then(function (r) { return r.json(); }).then(function (data) {
      box.innerHTML = '';
      if (!data.ok) {
        box.innerHTML = '<p class="hint">Erro na busca: ' + data.error + '</p>';
        return;
      }
      if (!data.results.length) {
        box.innerHTML = '<p class="hint">Nenhuma cidade encontrada.</p>';
        return;
      }
      data.results.forEach(function (r) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'result';
        var left = document.createElement('span');
        left.textContent = r.name + (r.admin1 ? ', ' + r.admin1 : '') + (r.country ? ' — ' + r.country : '');
        var right = document.createElement('small');
        right.textContent = r.latitude.toFixed(2) + ', ' + r.longitude.toFixed(2);
        btn.appendChild(left);
        btn.appendChild(right);
        btn.addEventListener('click', function () {
          state.selectedCity = r;
          $('city-current').textContent = r.name + (r.admin1 ? ', ' + r.admin1 : '') + '  ✓';
          $('city-meta').textContent = r.country + ' · ' + r.latitude.toFixed(3) + ', ' + r.longitude.toFixed(3) + ' · clique em Salvar';
          var all = box.querySelectorAll('.result');
          for (var i = 0; i < all.length; i++) all[i].className = 'result';
          btn.className = 'result selected';
        });
        box.appendChild(btn);
      });
    }).catch(function (e) {
      box.innerHTML = '<p class="hint">Erro na busca: ' + e + '</p>';
    });
  }

  function save() {
    if (!state.config) return;
    var cfg = JSON.parse(JSON.stringify(state.config));
    if (state.selectedCity) {
      cfg.city = {
        name: state.selectedCity.name,
        admin1: state.selectedCity.admin1 || '',
        country: state.selectedCity.country || '',
        country_code: state.selectedCity.country_code || '',
        latitude: state.selectedCity.latitude,
        longitude: state.selectedCity.longitude
      };
    }
    var radios = document.querySelectorAll('input[name="mode"]');
    for (var i = 0; i < radios.length; i++) if (radios[i].checked) cfg.news.mode = radios[i].value;
    cfg.news.region = $('region').value;
    cfg.news.query = $('news-query').value.trim();
    cfg.weather_units = $('units').value;
    cfg.theme = state.selectedTheme;
    cfg.ticker_speed = parseInt($('ticker-speed').value, 10);
    cfg.custom_theme = {
      bg: $('c-bg').value,
      panel: $('c-panel').value,
      accent: $('c-accent').value,
      accent2: $('c-accent2').value,
      text: $('c-text').value,
      muted: $('c-muted').value
    };
    msg('Salvando…');
    fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cfg)
    }).then(function (r) { return r.json(); }).then(function (data) {
      if (!data.ok) throw new Error(data.error || 'erro');
      state.config = data.config;
      state.selectedCity = null;
      fillConfig(data.config);
      msg('Configuração salva. O iPhone já está atualizado.');
      setTimeout(refreshStatus, 1500);
    }).catch(function (e) {
      msg('Erro ao salvar: ' + e, true);
    });
  }

  $('city-btn').addEventListener('click', searchCity);
  $('city-search').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); searchCity(); } });
  $('ticker-speed').addEventListener('input', function () { $('speed-label').textContent = this.value; });
  $('save-btn').addEventListener('click', save);

  load();
  setInterval(refreshStatus, 8000);
})();
