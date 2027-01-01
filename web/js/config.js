(function () {
  'use strict';

  var I18N = window.CONFIG_I18N || {};
  var THEMES = ['neon', 'minimal', 'amber', 'ocean', 'matrix', 'sunset', 'nord', 'sakura', 'crimson', 'custom'];
  var THEME_STYLE = {
    neon: ['#04060f', '#0d142c', '#38f2ff'],
    minimal: ['#eef2f8', '#ffffff', '#2563eb'],
    amber: ['#0a0602', '#221608', '#ffb000'],
    ocean: ['#03131e', '#06344a', '#34d399'],
    matrix: ['#020a04', '#0a2612', '#00ff66'],
    sunset: ['#140618', '#3a1240', '#ff8a4c'],
    nord: ['#1b222c', '#2e3440', '#88c0d0'],
    sakura: ['#fff3f7', '#ffffff', '#db2777'],
    crimson: ['#0f0306', '#2a0a12', '#ef4444'],
    custom: ['#05060d', '#0d1222', '#38f2ff']
  };
  var THEME_KEYS = { neon: 'Neon', minimal: 'Minimal', amber: 'Amber', ocean: 'Ocean', matrix: 'Matrix', sunset: 'Sunset', nord: 'Nord', sakura: 'Sakura', crimson: 'Crimson', custom: 'Custom' };
  var REGION_LABELS = {
    pt: { BR: 'Brasil', PT: 'Portugal', US: 'Estados Unidos', GB: 'Reino Unido', CA: 'Canadá', AU: 'Austrália', IN: 'Índia', IE: 'Irlanda', ES: 'Espanha', AR: 'Argentina', MX: 'México', CL: 'Chile', CO: 'Colômbia', FR: 'França', DE: 'Alemanha', IT: 'Itália', JP: 'Japão' },
    en: { BR: 'Brazil', PT: 'Portugal', US: 'United States', GB: 'United Kingdom', CA: 'Canada', AU: 'Australia', IN: 'India', IE: 'Ireland', ES: 'Spain', AR: 'Argentina', MX: 'Mexico', CL: 'Chile', CO: 'Colombia', FR: 'France', DE: 'Germany', IT: 'Italy', JP: 'Japan' },
    it: { BR: 'Brasile', PT: 'Portogallo', US: 'Stati Uniti', GB: 'Regno Unito', CA: 'Canada', AU: 'Australia', IN: 'India', IE: 'Irlanda', ES: 'Spagna', AR: 'Argentina', MX: 'Messico', CL: 'Cile', CO: 'Colombia', FR: 'Francia', DE: 'Germania', IT: 'Italia', JP: 'Giappone' }
  };
  var REGIONS_DATA = [];

  var state = { config: null, selectedCity: null, selectedTheme: null, lang: 'pt', status: null };

  function $(id) { return document.getElementById(id); }

  function t(key) {
    var pack = I18N[state.lang] || I18N.pt;
    return pack[key] !== undefined ? pack[key] : I18N.pt[key];
  }

  function applyLanguage(lang) {
    if (!I18N[lang]) lang = 'pt';
    state.lang = lang;
    document.documentElement.lang = t('htmlLang');
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      if (I18N[lang][key] !== undefined) nodes[i].textContent = I18N[lang][key];
    }
    var phs = document.querySelectorAll('[data-i18n-placeholder]');
    for (var j = 0; j < phs.length; j++) {
      var pkey = phs[j].getAttribute('data-i18n-placeholder');
      if (I18N[lang][pkey] !== undefined) phs[j].setAttribute('placeholder', I18N[lang][pkey]);
    }
    if (state.status) updateStatus(state.status);
    if (REGIONS_DATA.length) {
      var current = state.config ? state.config.news.region : $('region').value;
      fillRegions(REGIONS_DATA);
      $('region').value = current;
    }
    renderThemes();
  }

  function msg(text, isError) {
    var el = $('save-msg');
    el.textContent = text || '';
    el.className = 'save-msg' + (isError ? ' error' : '');
    if (text) setTimeout(function () { if (el.textContent === text) el.textContent = ''; }, 4000);
  }

  function fmtTime(ts) {
    if (!ts) return t('never');
    var d = new Date(ts * 1000);
    return d.toLocaleTimeString(t('htmlLang'), { hour: '2-digit', minute: '2-digit' });
  }

  function renderThemes() {
    var box = $('themes');
    box.innerHTML = '';
    THEMES.forEach(function (id) {
      var key = THEME_KEYS[id];
      var style = THEME_STYLE[id];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-card' + (state.selectedTheme === id ? ' active' : '');
      var sw = document.createElement('div');
      sw.className = 'swatch';
      sw.style.background = 'linear-gradient(135deg,' + style[0] + ',' + style[1] + ')';
      sw.style.color = style[2];
      sw.style.border = '1px solid ' + style[2];
      sw.textContent = 'Aa 12:45';
      var b = document.createElement('b');
      b.textContent = t('theme' + key);
      var s = document.createElement('small');
      s.textContent = t('theme' + key + 'Desc');
      btn.appendChild(sw);
      btn.appendChild(b);
      btn.appendChild(s);
      btn.addEventListener('click', function () {
        state.selectedTheme = id;
        renderThemes();
        $('custom-colors').className = 'colors' + (id === 'custom' ? '' : ' disabled');
      });
      box.appendChild(btn);
    });
  }

  function fillConfig(cfg) {
    state.config = cfg;
    state.selectedTheme = cfg.theme;
    state.lang = I18N[cfg.language] ? cfg.language : 'pt';
    $('language').value = state.lang;
    applyLanguage(state.lang);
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
    $('news-font').value = cfg.news_font_size || 12;
    $('news-font-label').textContent = cfg.news_font_size || 12;
    $('card-font').value = cfg.card_font_scale || 100;
    $('card-font-label').textContent = cfg.card_font_scale || 100;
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
    REGIONS_DATA = regions;
    var names = REGION_LABELS[state.lang] || REGION_LABELS.pt;
    var sel = $('region');
    sel.innerHTML = '';
    regions.forEach(function (r) {
      var opt = document.createElement('option');
      opt.value = r.code;
      opt.textContent = (names[r.code] || r.label) + ' (' + r.hl + ')';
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
      state.status = data.status;
      updateStatus(data.status);
    }).catch(function (e) {
      msg(t('loadError') + e, true);
    });
  }

  function updateStatus(status) {
    state.status = status;
    if (!status) return;
    $('clients-pill').textContent = status.clients === 1 ? t('clientsOne') : t('clientsMany').replace('{n}', status.clients);
    var ws = t('weatherLabel') + ': ' + (status.weather_error ? t('errorShort') + status.weather_error + ')' : t('updatedAt') + fmtTime(status.weather_updated));
    var ns = t('newsLabel') + ': ' + (status.news_error ? t('errorShort') + status.news_error + ')' : t('updatedAtF') + fmtTime(status.news_updated));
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
      box.innerHTML = '<p class="hint">' + t('minChars') + '</p>';
      return;
    }
    box.innerHTML = '<p class="hint">' + t('searching') + '</p>';
    fetch('/api/geocode?q=' + encodeURIComponent(q)).then(function (r) { return r.json(); }).then(function (data) {
      box.innerHTML = '';
      if (!data.ok) {
        box.innerHTML = '<p class="hint">' + t('searchError') + data.error + '</p>';
        return;
      }
      if (!data.results.length) {
        box.innerHTML = '<p class="hint">' + t('noCity') + '</p>';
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
          $('city-meta').textContent = r.country + ' · ' + r.latitude.toFixed(3) + ', ' + r.longitude.toFixed(3) + ' · ' + t('clickSave');
          var all = box.querySelectorAll('.result');
          for (var i = 0; i < all.length; i++) all[i].className = 'result';
          btn.className = 'result selected';
        });
        box.appendChild(btn);
      });
    }).catch(function (e) {
      box.innerHTML = '<p class="hint">' + t('searchError') + e + '</p>';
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
    cfg.language = $('language').value;
    cfg.theme = state.selectedTheme;
    cfg.ticker_speed = parseInt($('ticker-speed').value, 10);
    cfg.news_font_size = parseInt($('news-font').value, 10);
    cfg.card_font_scale = parseInt($('card-font').value, 10);
    cfg.custom_theme = {
      bg: $('c-bg').value,
      panel: $('c-panel').value,
      accent: $('c-accent').value,
      accent2: $('c-accent2').value,
      text: $('c-text').value,
      muted: $('c-muted').value
    };
    msg(t('saving'));
    fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cfg)
    }).then(function (r) { return r.json(); }).then(function (data) {
      if (!data.ok) throw new Error(data.error || 'error');
      state.config = data.config;
      state.selectedCity = null;
      fillConfig(data.config);
      msg(t('saveOk'));
      setTimeout(refreshStatus, 1500);
    }).catch(function (e) {
      msg(t('saveError') + e, true);
    });
  }

  $('city-btn').addEventListener('click', searchCity);
  $('city-search').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); searchCity(); } });
  $('ticker-speed').addEventListener('input', function () { $('speed-label').textContent = this.value; });
  $('news-font').addEventListener('input', function () { $('news-font-label').textContent = this.value; });
  $('card-font').addEventListener('input', function () { $('card-font-label').textContent = this.value; });
  $('save-btn').addEventListener('click', save);
  $('language').addEventListener('change', function () {
    applyLanguage(this.value);
    if (state.config) state.config.language = this.value;
  });

  load();
  setInterval(refreshStatus, 8000);
})();
