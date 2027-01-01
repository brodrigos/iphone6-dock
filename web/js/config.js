(function () {
  'use strict';

  var I18N = {
    pt: {
      htmlLang: 'pt-BR',
      subtitle: 'Configuração do servidor no PC. As mudanças vão para o iPhone na hora.',
      clientsOne: '1 tela conectada', clientsMany: '{n} telas conectadas',
      languageTitle: 'Idioma', languageLabel: 'Idioma do app (dock e configuração)',
      languageHint: 'Muda os textos do dock e desta página. As notícias seguem a região escolhida abaixo.',
      addressesTitle: 'Endereços', iphoneTag: 'iPhone', configTag: 'Config no PC',
      addressesHint: 'No Safari do iPhone, abra o endereço do iPhone, toque em Compartilhar → Adicionar à Tela de Início. O iPhone precisa estar na mesma rede Wi-Fi do PC.',
      cityTitle: 'Cidade do clima',
      cityPlaceholder: 'Digite a cidade, ex.: Brookfield, Lisboa, Roma',
      searchBtn: 'Buscar',
      unitsLabel: 'Unidade', unitsMetric: 'Celsius (°C, km/h)', unitsImperial: 'Fahrenheit (°F, mph)',
      noCity: 'Nenhuma cidade encontrada.', searching: 'Buscando…', minChars: 'Digite pelo menos 2 letras.',
      searchError: 'Erro na busca: ', clickSave: 'clique em Salvar',
      newsTitle: 'Notícias', modeLocal: 'Local', modeInternational: 'Internacional', regionLabel: 'Região',
      queryLabel: 'Busca personalizada (opcional)',
      queryPlaceholder: 'Ex.: inteligência artificial, futebol, economia',
      newsHint: 'Local usa as manchetes principais da região escolhida. Internacional usa as principais notícias do mundo na língua da região. Se preencher a busca, ela substitui o modo.',
      visualTitle: 'Visual', speedLabel: 'Velocidade do banner',
      colorBg: 'Fundo', colorPanel: 'Painel', colorAccent: 'Destaque', colorAccent2: 'Destaque 2', colorText: 'Texto', colorMuted: 'Suave',
      visualHint: 'No iPhone, o botão ◐ troca de tema na hora. O tema escolhido fica salvo para todas as telas.',
      saveBtn: 'Salvar configuração', saving: 'Salvando…',
      saveOk: 'Configuração salva. O iPhone já está atualizado.',
      saveError: 'Erro ao salvar: ', loadError: 'Erro ao carregar configuração: ',
      weatherLabel: 'Clima', newsLabel: 'Notícias', updatedAt: 'atualizado às ', updatedAtF: 'atualizadas às ',
      errorShort: 'erro (', never: 'nunca',
      themeNeon: 'Neon', themeNeonDesc: 'escuro, ciano e rosa',
      themeMinimal: 'Minimal', themeMinimalDesc: 'claro e limpo',
      themeAmber: 'Âmbar', themeAmberDesc: 'retrô, laranja',
      themeOcean: 'Ocean', themeOceanDesc: 'azul profundo, verde',
      themeCustom: 'Personalizado', themeCustomDesc: 'suas cores'
    },
    en: {
      htmlLang: 'en-US',
      subtitle: 'PC server settings. Changes reach the iPhone right away.',
      clientsOne: '1 screen connected', clientsMany: '{n} screens connected',
      languageTitle: 'Language', languageLabel: 'App language (dock and settings)',
      languageHint: 'Changes the dock and this page texts. News follows the region selected below.',
      addressesTitle: 'Addresses', iphoneTag: 'iPhone', configTag: 'PC settings',
      addressesHint: 'In iPhone Safari, open the iPhone address, tap Share → Add to Home Screen. The iPhone must be on the same Wi-Fi network as the PC.',
      cityTitle: 'Weather city',
      cityPlaceholder: 'Type the city, e.g.: Brookfield, Lisbon, Rome',
      searchBtn: 'Search',
      unitsLabel: 'Units', unitsMetric: 'Celsius (°C, km/h)', unitsImperial: 'Fahrenheit (°F, mph)',
      noCity: 'No city found.', searching: 'Searching…', minChars: 'Type at least 2 letters.',
      searchError: 'Search error: ', clickSave: 'click Save',
      newsTitle: 'News', modeLocal: 'Local', modeInternational: 'International', regionLabel: 'Region',
      queryLabel: 'Custom search (optional)',
      queryPlaceholder: 'E.g.: artificial intelligence, football, economy',
      newsHint: 'Local uses the top headlines of the chosen region. International uses the top world news in the region language. A custom search replaces the mode.',
      visualTitle: 'Look', speedLabel: 'Banner speed',
      colorBg: 'Background', colorPanel: 'Panel', colorAccent: 'Accent', colorAccent2: 'Accent 2', colorText: 'Text', colorMuted: 'Muted',
      visualHint: 'On the iPhone, the ◐ button changes the theme at once. The chosen theme is saved for all screens.',
      saveBtn: 'Save settings', saving: 'Saving…',
      saveOk: 'Settings saved. The iPhone is already updated.',
      saveError: 'Save error: ', loadError: 'Error loading settings: ',
      weatherLabel: 'Weather', newsLabel: 'News', updatedAt: 'updated at ', updatedAtF: 'updated at ',
      errorShort: 'error (', never: 'never',
      themeNeon: 'Neon', themeNeonDesc: 'dark, cyan and pink',
      themeMinimal: 'Minimal', themeMinimalDesc: 'light and clean',
      themeAmber: 'Amber', themeAmberDesc: 'retro, orange',
      themeOcean: 'Ocean', themeOceanDesc: 'deep blue, green',
      themeCustom: 'Custom', themeCustomDesc: 'your colors'
    },
    it: {
      htmlLang: 'it-IT',
      subtitle: 'Impostazioni del server sul PC. Le modifiche arrivano subito all\'iPhone.',
      clientsOne: '1 schermo collegato', clientsMany: '{n} schermi collegati',
      languageTitle: 'Lingua', languageLabel: 'Lingua dell\'app (dock e impostazioni)',
      languageHint: 'Cambia i testi del dock e di questa pagina. Le notizie seguono la regione scelta qui sotto.',
      addressesTitle: 'Indirizzi', iphoneTag: 'iPhone', configTag: 'Config sul PC',
      addressesHint: 'Su Safari dell\'iPhone apri l\'indirizzo dell\'iPhone, tocca Condividi → Aggiungi alla schermata Home. L\'iPhone deve essere sulla stessa rete Wi-Fi del PC.',
      cityTitle: 'Città del meteo',
      cityPlaceholder: 'Scrivi la città, es.: Brookfield, Lisbona, Roma',
      searchBtn: 'Cerca',
      unitsLabel: 'Unità', unitsMetric: 'Celsius (°C, km/h)', unitsImperial: 'Fahrenheit (°F, mph)',
      noCity: 'Nessuna città trovata.', searching: 'Ricerca…', minChars: 'Scrivi almeno 2 lettere.',
      searchError: 'Errore di ricerca: ', clickSave: 'clicca Salva',
      newsTitle: 'Notizie', modeLocal: 'Locale', modeInternational: 'Internazionale', regionLabel: 'Regione',
      queryLabel: 'Ricerca personalizzata (opzionale)',
      queryPlaceholder: 'Es.: intelligenza artificiale, calcio, economia',
      newsHint: 'Locale usa i titoli principali della regione scelta. Internazionale usa le principali notizie del mondo nella lingua della regione. Una ricerca personalizzata sostituisce la modalità.',
      visualTitle: 'Aspetto', speedLabel: 'Velocità del banner',
      colorBg: 'Sfondo', colorPanel: 'Pannello', colorAccent: 'Accento', colorAccent2: 'Accento 2', colorText: 'Testo', colorMuted: 'Tenue',
      visualHint: 'Sull\'iPhone, il pulsante ◐ cambia tema subito. Il tema scelto viene salvato per tutti gli schermi.',
      saveBtn: 'Salva impostazioni', saving: 'Salvataggio…',
      saveOk: 'Impostazioni salvate. L\'iPhone è già aggiornato.',
      saveError: 'Errore di salvataggio: ', loadError: 'Errore nel caricamento: ',
      weatherLabel: 'Meteo', newsLabel: 'Notizie', updatedAt: 'aggiornato alle ', updatedAtF: 'aggiornate alle ',
      errorShort: 'errore (', never: 'mai',
      themeNeon: 'Neon', themeNeonDesc: 'scuro, ciano e rosa',
      themeMinimal: 'Minimal', themeMinimalDesc: 'chiaro e pulito',
      themeAmber: 'Ambra', themeAmberDesc: 'retrò, arancione',
      themeOcean: 'Ocean', themeOceanDesc: 'blu profondo, verde',
      themeCustom: 'Personalizzato', themeCustomDesc: 'i tuoi colori'
    }
  };

  var THEMES = ['neon', 'minimal', 'amber', 'ocean', 'custom'];
  var THEME_STYLE = {
    neon: ['#04060f', '#0d142c', '#38f2ff'],
    minimal: ['#eef2f8', '#ffffff', '#2563eb'],
    amber: ['#0a0602', '#221608', '#ffb000'],
    ocean: ['#03131e', '#06344a', '#34d399'],
    custom: ['#05060d', '#0d1222', '#38f2ff']
  };
  var THEME_KEYS = { neon: 'Neon', minimal: 'Minimal', amber: 'Amber', ocean: 'Ocean', custom: 'Custom' };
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
  $('save-btn').addEventListener('click', save);
  $('language').addEventListener('change', function () {
    applyLanguage(this.value);
    if (state.config) state.config.language = this.value;
  });

  load();
  setInterval(refreshStatus, 8000);
})();
