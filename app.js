'use strict';

// Shogi (Japanese Chess) Application Controller
// Aligned with xiangqi baseline UI + Shogi Komadai (hand racks), Promotion modal,
// Nyugyoku Impasse Declaration, Study/Tsume-Shogi, Endgame Setup, SFEN/KIF/CSA I/O,
// Online P2P + Spectators, and opponentLevel-aware Evaluation.

(() => {
  const E = ShogiEngine;
  const AI = ShogiAI;
  const C = ShogiClassics;
  const CFG = typeof ShogiConfig !== 'undefined' ? ShogiConfig : {
    id: 'shogi', publicUrl: 'https://peterkuo.github.io/shogi/', shortUrlLabel: 'peterkuo.github.io/shogi',
    downloadPrefix: 'shogi', levels: [1, 2, 3, 4, 5, 6], defaultLevel: 2
  };
  const STORAGE_KEY = 'taione:' + CFG.id + ':v1';
  const MISTAKES_KEY = CFG.id + '.mistakes';
  const SCHEMA_VERSION = 1;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // R163: Eye-care background + functional chrome palettes
  const BG_PRESETS = {
    warm: { bg: '#f4f1e8', surface: '#fbf9f3', alt: '#ece6d8', btn: '#e7e2d5', active: '#dcd5c4', ink: '#2c2a26', muted: '#5b564c', line: '#d8d0be', accent: '#38574a', accentInk: '#ffffff', red: '#b52b27', dark: false },
    parchment: { bg: '#dfd9cb', surface: '#e8e2d5', alt: '#dcd4c4', btn: '#d5cebe', active: '#c8c0ae', ink: '#27231e', muted: '#524b41', line: '#c4bba8', accent: '#355245', accentInk: '#ffffff', red: '#a82622', dark: false },
    sage: { bg: '#d3dfd4', surface: '#dfe9e0', alt: '#d1ded2', btn: '#c8d6c9', active: '#bacab9', ink: '#1e2820', muted: '#465448', line: '#b4c6b6', accent: '#2c5540', accentInk: '#ffffff', red: '#a42622', dark: false },
    slate: { bg: '#d4dce3', surface: '#e0e7ed', alt: '#d0dae3', btn: '#c8d2dc', active: '#b9c5d1', ink: '#1d252d', muted: '#47535f', line: '#b2beca', accent: '#2b4f6e', accentInk: '#ffffff', red: '#a42622', dark: false },
    walnut: { bg: '#231f1b', surface: '#2e2923', alt: '#373028', btn: '#3a332b', active: '#473e34', ink: '#f3ece0', muted: '#c2b6a3', line: '#4d443a', accent: '#7da68d', accentInk: '#141c17', red: '#ff8c82', dark: true },
    charcoal: { bg: '#161918', surface: '#202523', alt: '#272e2b', btn: '#2a312e', active: '#353e3a', ink: '#eef1ed', muted: '#b1bbb5', line: '#3b4440', accent: '#7bb396', accentInk: '#111814', red: '#ff8c82', dark: true }
  };
  let bgTheme = 'warm';
  let bgCustom = '#f4f1e8';
  function hexToRgb(hex) {
    const clean = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!clean) return null;
    const n = parseInt(clean[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    const clamp = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return '#' + clamp(r) + clamp(g) + clamp(b);
  }
  function relLum([r, g, b]) {
    const f = c => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function shiftRgb(rgb, delta) { return [rgb[0] + delta, rgb[1] + delta, rgb[2] + delta]; }
  function deriveCustomPalette(hex) {
    const rgb = hexToRgb(hex) || [244, 241, 232];
    const dark = relLum(rgb) < 0.32;
    return {
      bg: rgbToHex(...rgb),
      surface: rgbToHex(...shiftRgb(rgb, dark ? 14 : 11)),
      alt: rgbToHex(...shiftRgb(rgb, dark ? 22 : -10)),
      btn: rgbToHex(...shiftRgb(rgb, dark ? 26 : -14)),
      active: rgbToHex(...shiftRgb(rgb, dark ? 38 : -26)),
      line: rgbToHex(...shiftRgb(rgb, dark ? 44 : -32)),
      ink: dark ? '#f2f0eb' : '#1f1d1a',
      muted: dark ? '#c2beb5' : '#4a4640',
      accent: dark ? '#7cb396' : '#2f5242',
      accentInk: dark ? '#101814' : '#ffffff',
      red: dark ? '#ff8c82' : '#a82622',
      dark
    };
  }
  function applyBgTheme(themeKey, customHex) {
    const p = themeKey === 'custom' ? deriveCustomPalette(customHex) : (BG_PRESETS[themeKey] || BG_PRESETS.warm);
    const root = document.documentElement.style;
    root.setProperty('--bg', p.bg);
    root.setProperty('--surface', p.surface);
    root.setProperty('--surface-alt', p.alt);
    root.setProperty('--btn', p.btn);
    root.setProperty('--btn-active', p.active);
    root.setProperty('--ink', p.ink);
    root.setProperty('--muted', p.muted);
    root.setProperty('--line', p.line);
    root.setProperty('--border', p.line);
    root.setProperty('--accent', p.accent);
    root.setProperty('--accent-ink', p.accentInk);
    root.setProperty('--red', p.red);
    root.setProperty('--danger', p.red);
    root.setProperty('--danger-bg', '#a83c32');
    root.setProperty('--dialog-bg', p.surface);
    root.setProperty('--warn-bg', p.dark ? '#3d301d' : '#fff8e6');
    root.setProperty('--warn-border', p.dark ? '#695232' : '#d9b86c');
    root.setProperty('--warn-fg', p.dark ? '#f2cf95' : '#5a4218');
    root.setProperty('--confirm-bg', p.dark ? '#422624' : '#fdf3f1');
    root.setProperty('--confirm-border', p.dark ? '#6e3a36' : '#d99b94');
    document.body.dataset.bgDark = p.dark ? '1' : '0';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', p.bg);
    for (const sw of document.querySelectorAll('.bg-swatch')) {
      sw.setAttribute('aria-checked', sw.dataset.bgTheme === themeKey ? 'true' : 'false');
    }
    const picker = $('bgColorPicker');
    if (picker) picker.value = themeKey === 'custom' && /^#[0-9a-f]{6}$/i.test(customHex || '') ? customHex : p.bg;
  }
  function loadMistakes() {
    try {
      const arr = JSON.parse(localStorage.getItem(MISTAKES_KEY) || '[]');
      return Array.isArray(arr) ? arr.filter(x => x && typeof x.sfen === 'string' && Array.isArray(x.moves)).slice(0, 50) : [];
    } catch { return []; }
  }
  function saveMistakeEntry(entry) {
    try {
      const list = loadMistakes();
      const key = `${entry.sfen}|${entry.moves[0] || ''}`;
      const filtered = list.filter(x => `${x.sfen}|${x.moves[0] || ''}` !== key);
      filtered.unshift({ ...entry, ts: Date.now() });
      localStorage.setItem(MISTAKES_KEY, JSON.stringify(filtered.slice(0, 50)));
    } catch {}
  }

  const LANG_NAMES = {
    en: 'English', 'zh-TW': '繁體中文', 'zh-CN': '简体中文', ja: '日本語', ko: '한국어',
    es: 'Español', pt: 'Português', fr: 'Français', de: 'Deutsch', it: 'Italiano',
    ru: 'Русский', tr: 'Türkçe', ar: 'العربية', hi: 'हिन्दी', bn: 'বাংলা',
    id: 'Bahasa Indonesia', vi: 'Tiếng Việt', th: 'ไทย'
  };

  // Board SVG geometry (460 x 500, 9x9 rectangular Shogi cells 44 x 48)
  const CELL_W = 44;
  const CELL_H = 48;
  const BOARD_X = 24;
  const BOARD_Y = 34;
  const BOARD_W = CELL_W * 9; // 396
  const BOARD_H = CELL_H * 9; // 432

  // App state
  let langPref = 'auto';
  let currentLang = 'en';
  let level = CFG.defaultLevel || 2;
  let pieceStyle = 'kanji'; // 'kanji' | 'intl'
  let mode = 'ai'; // 'ai' | 'local' | 'online' | 'spectate' | 'study' | 'setup'
  let humanSide = 'b'; // 'b' (Sente) or 'w' (Gote)
  let flipped = false; // true = Gote at bottom
  let localOrient = 'same'; // 'same' | 'face' | 'flip'

  // Game timeline (supports full Undo / Forward / click-to-jump / branching)
  let initialSfen = E.INITIAL_SFEN;
  let states = [E.createInitialState()];
  let moves = []; // array of move objects, length = states.length - 1
  let viewPly = 0; // index into `states`

  // Selection & pending promotion
  let selectedSq = -1;
  let selectedHandPt = 0;
  let legalMovesCache = [];
  let pendingPromo = null; // { from, to, moves: [proMove, unproMove] }

  // AI & Evaluation state
  let aiBusy = false;
  let aiToken = 0;
  let aiDelay = null;
  function cancelAiMove() {
    aiToken++;
    aiBusy = false;
    if (aiDelay) {
      clearTimeout(aiDelay.timer);
      aiDelay.resolve();
      aiDelay = null;
    }
  }
  let evalActive = false;
  let evalToken = 0;
  let evalProfile = 'fast';
  let evalOppOverride = 'auto'; // 'auto' | '1'..'6'
  let lastEval = null;

  // Study state
  let studyGame = null;
  let studyReturnSnapshot = null;
  let studyAutoTimer = null;
  let studyGuessMode = false;
  let evalWasActiveBeforeGuess = false;
  let studyGuessHintLevel = 0; // 0: none, 1: origin ring, 2: full dashed arrow / drop target
  let studyGuessHintUsedPly = false;
  let studyGuessStats = { pure: 0, wrong: 0, hinted: 0, hints: 0 };
  let studyCategory = 'all';

  // Setup state
  let setupBoard = null;
  let setupHands = null;
  let setupTurn = 'b';
  let setupSelectedPiece = 1; // signed piece code, or 0 for erase, or 'flip'
  let setupTool = 'place'; // 'place' | 'erase' | 'flip'

  // Online P2P state
  let pvpSession = null;
  let pvpRole = null; // 'host' | 'guest' | 'spectator'
  let pvpMySide = 'b';
  let pvpRoomCode = '';
  let pvpRules = BoardPvP.defaultRules();
  let pvpPendingRequest = null; // { type: 'undo'|'draw'|'rules', payload }
  let pvpWaitingConsent = false;
  let pvpSpectatorCount = 0;

  // DOM helpers
  const $ = id => document.getElementById(id);

  function t(key, vars = null) {
    const pack = messages[currentLang] || messages.en;
    let str = pack[key] || messages.en[key] || '';
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replaceAll('{' + k + '}', String(v));
      }
    }
    return str;
  }

  function currentState() {
    return states[viewPly];
  }

  function isViewingLatest() {
    return viewPly === states.length - 1;
  }

  // Toast near trigger button (Top-layer popover="manual", non-shifting, 1.8s fade-out)
  let toastTimer = null;
  let toastHideTimer = null;
  function hideToast() {
    clearTimeout(toastTimer);
    clearTimeout(toastHideTimer);
    const el = $('appToast');
    if (!el) return;
    el.classList.remove('is-visible');
    toastHideTimer = setTimeout(() => {
      try { if (el.matches(':popover-open')) el.hidePopover(); } catch {}
      el.style.display = '';
    }, 180);
  }

  function showToast(text, anchorEl = null) {
    const el = $('appToast');
    if (!el) return;
    clearTimeout(toastTimer);
    clearTimeout(toastHideTimer);
    el.textContent = text;
    try {
      if (el.matches(':popover-open')) el.hidePopover();
      el.showPopover();
    } catch {
      el.style.display = 'block';
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let x = vw / 2 - el.offsetWidth / 2;
    let y = vh - 70;
    if (anchorEl && anchorEl.getBoundingClientRect) {
      const r = anchorEl.getBoundingClientRect();
      x = Math.max(10, Math.min(vw - el.offsetWidth - 10, r.left + r.width / 2 - el.offsetWidth / 2));
      y = r.top - el.offsetHeight - 8;
      if (y < 10) y = Math.min(vh - el.offsetHeight - 10, r.bottom + 8);
    }
    el.style.left = Math.round(x) + 'px';
    el.style.top = Math.round(y) + 'px';
    el.classList.add('is-visible');
    toastTimer = setTimeout(hideToast, 1800);
  }

  async function copyText(text, anchorEl = null) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast(t('shareCopied'), anchorEl);
        return true;
      }
    } catch {}
    // Legacy synchronous fallback for HTTP LAN previews / restricted WebViews
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      const dlgIds = ['shareDialog', 'ioDialog', 'pvpDialog', 'studyDialog', 'menuDialog', 'newGameDialog', 'promoDialog', 'helpDialog'];
      const openHost = dlgIds.map($).find(d => d && d.open);
      const host = openHost || document.body;
      host.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) {
        showToast(t('shareCopied'), anchorEl);
        return true;
      }
    } catch {}
    // Last-resort manual copy row (close blocking share modal so input is reachable)
    const shareDlg = $('shareDialog');
    if (shareDlg && shareDlg.open) shareDlg.close();
    const row = $('copyFallbackRow');
    const inp = $('copyFallbackInput');
    if (row && inp) {
      $('copyFallbackLabel').textContent = t('copyFallbackLabel');
      inp.value = text;
      row.hidden = false;
      inp.focus();
      inp.select();
    }
    return false;
  }

  function buildCleanPublicUrl() {
    if (typeof location === 'undefined' || location.protocol === 'file:') return CFG.publicUrl;
    return location.origin + location.pathname;
  }

  async function shareCleanApp(anchorEl = null) {
    const cleanUrl = buildCleanPublicUrl();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: t('appTitle'),
          text: t('shareAppText'),
          url: cleanUrl
        });
        return true;
      } catch (err) {
        if (err && err.name === 'AbortError') return false;
      }
    }
    return copyText(cleanUrl, anchorEl);
  }

  async function shareCurrentPosition(anchorEl = null) {
    const url = $('shareUrlLabel') ? $('shareUrlLabel').textContent : buildCleanPublicUrl();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: t('appTitle'),
          text: t('shareAppText'),
          url
        });
        return true;
      } catch (err) {
        if (err && err.name === 'AbortError') return false;
      }
    }
    return copyText(url, anchorEl);
  }

  function updatePromoDialogLabels(proMove) {
    const yesBtn = $('promoYesBtn');
    const noBtn = $('promoNoBtn');
    if (!yesBtn || !noBtn || !proMove) return;
    const basePt = E.pieceType(proMove.piece);
    const proPt = E.promoteType(basePt);
    const unproLbl = pieceStyle === 'intl' ? (E.INTL_LABEL[basePt] || '?') : (E.KANJI_ONE[basePt] || '?');
    const proLbl = pieceStyle === 'intl' ? (E.INTL_LABEL[proPt] || '?') : (E.KANJI_ONE[proPt] || '?');

    yesBtn.textContent = t('promoteYes');
    const proBadge = document.createElement('span');
    proBadge.className = 'promo-badge';
    proBadge.textContent = proLbl;
    yesBtn.appendChild(proBadge);

    noBtn.textContent = t('promoteNo');
    const unproBadge = document.createElement('span');
    unproBadge.className = 'promo-badge is-unpro';
    unproBadge.textContent = unproLbl;
    noBtn.appendChild(unproBadge);
  }

  // Global error escape hatch (never white-screen, never interferes with normal play)
  let errorShown = false;
  function showErrorBanner() {
    if (errorShown) return;
    errorShown = true;
    const banner = $('errorBanner');
    if (banner) banner.hidden = false;
  }

  window.addEventListener('error', event => {
    const msg = String((event && event.message) || '');
    if (/ResizeObserver loop/i.test(msg)) return;
    showErrorBanner();
  });

  window.addEventListener('unhandledrejection', () => {
    showErrorBanner();
  });

  function renderQrInto(container, url) {
    if (!container) return;
    container.innerHTML = '';
    if (typeof QrEncode === 'function') {
      try {
        const svgStr = QrEncode(url, 'svg', { border: 2 });
        container.innerHTML = svgStr;
      } catch {}
    }
  }

  // Persistence (schema-versioned, safe degradation on corrupted JSON or blocked storage)
  function saveLocal() {
    try {
      const payload = {
        schemaVersion: SCHEMA_VERSION,
        langPref, level, pieceStyle, localOrient, bgTheme, bgCustom,
        mode: (mode === 'online' || mode === 'spectate' || mode === 'setup') ? 'ai' : mode,
        humanSide, initialSfen,
        movesUsi: moves.map(m => E.moveToUsi(m)),
        viewPly
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {}
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object' || Array.isArray(d)) return;
      // Legacy v001 payloads lacked schemaVersion; accept and upgrade on next save.
      const ver = d.schemaVersion === undefined ? 1 : Number(d.schemaVersion);
      if (!Number.isInteger(ver) || ver < 1 || ver > SCHEMA_VERSION) return;
      if (d.langPref === 'auto' || (typeof d.langPref === 'string' && Object.hasOwn(messages, d.langPref))) {
        langPref = d.langPref;
      }
      const parsedLevel = Number(d.level);
      if (Number.isInteger(parsedLevel) && parsedLevel >= 1 && parsedLevel <= 6) level = parsedLevel;
      if (d.pieceStyle === 'kanji' || d.pieceStyle === 'intl') pieceStyle = d.pieceStyle;
      if (d.localOrient === 'same' || d.localOrient === 'face' || d.localOrient === 'flip') localOrient = d.localOrient;
      if (d.bgTheme === 'custom' || (typeof d.bgTheme === 'string' && Object.hasOwn(BG_PRESETS, d.bgTheme))) bgTheme = d.bgTheme;
      if (typeof d.bgCustom === 'string' && /^#[0-9a-f]{6}$/i.test(d.bgCustom)) bgCustom = d.bgCustom;
      if (d.humanSide === 'b' || d.humanSide === 'w') humanSide = d.humanSide;
      if (d.mode === 'ai' || d.mode === 'local') mode = d.mode;
      if (typeof d.initialSfen === 'string' && Array.isArray(d.movesUsi) && d.movesUsi.every(u => typeof u === 'string')) {
        const parsed = loadFromSfenAndUsi(d.initialSfen, d.movesUsi);
        if (parsed) {
          viewPly = Math.max(0, Math.min(states.length - 1, Number(d.viewPly) || states.length - 1));
        }
      }
    } catch {}
  }

  function loadFromSfenAndUsi(sfen, usiList) {
    try {
      let st = E.fromSfen(sfen);
      const newStates = [st];
      const newMoves = [];
      for (const u of usiList) {
        const m = E.usiToMove(st, u);
        if (!m) break;
        newMoves.push(m);
        st = E.applyMove(st, m, { trusted: true });
        newStates.push(st);
      }
      cancelAiMove();
      initialSfen = sfen;
      states = newStates;
      moves = newMoves;
      viewPly = states.length - 1;
      return true;
    } catch {
      return false;
    }
  }

  // Language & UI labels
  function resolveLanguage() {
    const urlLang = new URLSearchParams(location.search).get('lang');
    if (urlLang && messages[urlLang]) return urlLang;
    if (langPref !== 'auto' && messages[langPref]) return langPref;
    return detectLanguage(navigator.languages, navigator.language);
  }

  function populateSelectors() {
    const langSel = $('language');
    if (langSel) {
      langSel.innerHTML = '';
      const autoOpt = document.createElement('option');
      autoOpt.value = 'auto';
      autoOpt.textContent = t('autoLang');
      langSel.appendChild(autoOpt);
      for (const code of Object.keys(messages)) {
        const opt = document.createElement('option');
        opt.value = code;
        opt.textContent = LANG_NAMES[code] || code;
        langSel.appendChild(opt);
      }
      langSel.value = langPref;
    }

    const lvSel = $('levelSelect');
    if (lvSel) {
      lvSel.innerHTML = '';
      for (const lv of CFG.levels) {
        const opt = document.createElement('option');
        opt.value = String(lv);
        opt.textContent = t('level' + lv);
        lvSel.appendChild(opt);
      }
      lvSel.value = String(level);
    }

    const evalSelfSel = $('evalSelfSelect');
    if (evalSelfSel) {
      evalSelfSel.innerHTML = '';
      for (const [k, tk] of [['fast', 'evalFast'], ['deep', 'evalDeep'], ['ultra', 'evalUltra']]) {
        const opt = document.createElement('option');
        opt.value = k;
        opt.textContent = t(tk);
        evalSelfSel.appendChild(opt);
      }
      evalSelfSel.value = evalProfile;
    }

    const evalOppSel = $('evalOpponentSelect');
    if (evalOppSel) {
      evalOppSel.innerHTML = '';
      const autoOpt = document.createElement('option');
      autoOpt.value = 'auto';
      autoOpt.textContent = mode === 'ai'
        ? t('evalOpponentPrefix', { lv: 'Lv.' + level })
        : t('evalObjective');
      evalOppSel.appendChild(autoOpt);
      for (let i = 1; i <= 6; i++) {
        const opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = i === 6 ? t('evalObjective') : t('evalOpponentPrefix', { lv: 'Lv.' + i });
        evalOppSel.appendChild(opt);
      }
      evalOppSel.value = evalOppOverride;
    }

    const psSel = $('pieceStyleSelect');
    if (psSel) psSel.value = pieceStyle;
  }

  function applyTexts() {
    currentLang = resolveLanguage();
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    document.title = t('appTitle');
    document.querySelectorAll('[data-text]').forEach(el => {
      const key = el.getAttribute('data-text');
      if (key) el.textContent = t(key);
    });
    document.querySelectorAll('[data-html]').forEach(el => {
      const key = el.getAttribute('data-html');
      if (key) el.innerHTML = t(key);
    });
    document.querySelectorAll('[data-placeholder]').forEach(el => {
      const key = el.getAttribute('data-placeholder');
      if (key) el.setAttribute('placeholder', t(key));
    });
    if ($('version') && typeof RELEASE !== 'undefined') $('version').textContent = RELEASE;
    if ($('quickShareBtn')) { $('quickShareBtn').setAttribute('aria-label', t('share')); $('quickShareBtn').title = t('share'); }
    if ($('help')) { $('help').setAttribute('aria-label', t('help')); $('help').title = t('help'); }
    if ($('copyFallbackClose')) $('copyFallbackClose').setAttribute('aria-label', t('close'));
    if ($('errorDismissBtn')) $('errorDismissBtn').setAttribute('aria-label', t('close'));
    document.querySelectorAll('[data-close-dialog]').forEach(btn => btn.setAttribute('aria-label', t('close')));
    populateSelectors();
    renderAll();
  }

  // Piece display label
  function pieceLabel(p) {
    const pt = E.pieceType(p);
    if (pieceStyle === 'intl') return E.INTL_LABEL[pt] || '?';
    if (pt === E.KING && p < 0) return E.KANJI_GOTE_KING;
    return E.KANJI_ONE[pt] || '?';
  }

  function formatMoveLabel(stateBefore, m, prevToSq) {
    return pieceStyle === 'intl' ? E.moveToIntl(stateBefore, m) : E.moveToKif(stateBefore, m, prevToSq);
  }

  // Coordinate mapping respecting `flipped`
  function sqToDisplayRC(sq) {
    const r = (sq / 9) | 0;
    const c = sq % 9;
    return flipped ? { dr: 8 - r, dc: 8 - c } : { dr: r, dc: c };
  }

  function displayRCToSq(dr, dc) {
    const r = flipped ? 8 - dr : dr;
    const c = flipped ? 8 - dc : dc;
    return r * 9 + c;
  }

  function effectiveOpponentLevel() {
    if (evalOppOverride !== 'auto') return Number(evalOppOverride);
    if (mode === 'ai') return level;
    return 6;
  }

  // Render SVG Board
  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function renderBoard() {
    const svg = $('boardSvg');
    if (!svg) return;
    svg.innerHTML = '';

    const st = mode === 'setup'
      ? { board: setupBoard, hands: setupHands, turn: setupTurn, lastMove: null, winner: null }
      : currentState();

    // Background wood gradient
    const defs = svgEl('defs');
    const grad = svgEl('linearGradient', { id: 'woodGrad', x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
    grad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#edd29c' }));
    grad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#d6ae6c' }));
    defs.appendChild(grad);

    // Arrowhead marker for Eval best move
    const marker = svgEl('marker', { id: 'evalArrow', markerWidth: '6', markerHeight: '6', refX: '4.5', refY: '3', orient: 'auto' });
    marker.appendChild(svgEl('path', { d: 'M0,0 L6,3 L0,6 Z', fill: 'rgba(56, 87, 74, 0.85)' }));
    defs.appendChild(marker);
    // Arrowhead marker for Study Guess 2-stage hint
    const hintMarker = svgEl('marker', { id: 'hintArrow', markerWidth: '6', markerHeight: '6', refX: '4.5', refY: '3', orient: 'auto' });
    hintMarker.appendChild(svgEl('path', { d: 'M0,0 L6,3 L0,6 Z', fill: 'rgba(180, 83, 9, 0.92)' }));
    defs.appendChild(hintMarker);
    svg.appendChild(defs);

    // Outer wood slab
    svg.appendChild(svgEl('rect', { x: 0, y: 0, width: 460, height: 500, fill: 'url(#woodGrad)' }));
    svg.appendChild(svgEl('rect', { x: BOARD_X - 2, y: BOARD_Y - 2, width: BOARD_W + 4, height: BOARD_H + 4, fill: 'none', stroke: '#5a4222', 'stroke-width': 2.2 }));

    // Coordinates: Files 9..1 along top, Ranks 一..九 along right
    for (let dc = 0; dc < 9; dc++) {
      const fileNum = flipped ? (dc + 1) : (9 - dc);
      const tx = svgEl('text', {
        x: BOARD_X + dc * CELL_W + CELL_W / 2,
        y: BOARD_Y - 10,
        'text-anchor': 'middle',
        'font-size': '13',
        'font-weight': '600',
        fill: '#3c2c15'
      });
      tx.textContent = String(fileNum);
      svg.appendChild(tx);
    }
    for (let dr = 0; dr < 9; dr++) {
      const rankIdx = flipped ? (8 - dr) : dr;
      const tx = svgEl('text', {
        x: BOARD_X + BOARD_W + 17,
        y: BOARD_Y + dr * CELL_H + CELL_H / 2 + 5,
        'text-anchor': 'middle',
        'font-size': '13',
        'font-weight': '600',
        fill: '#3c2c15'
      });
      tx.textContent = pieceStyle === 'intl' ? String.fromCharCode(97 + rankIdx) : E.RANK_KANJI[rankIdx];
      svg.appendChild(tx);
    }

    // Last move highlight
    if (st.lastMove) {
      const squares = st.lastMove.drop ? [st.lastMove.to] : [st.lastMove.from, st.lastMove.to];
      for (const sq of squares) {
        if (sq < 0) continue;
        const { dr, dc } = sqToDisplayRC(sq);
        svg.appendChild(svgEl('rect', {
          x: BOARD_X + dc * CELL_W + 1,
          y: BOARD_Y + dr * CELL_H + 1,
          width: CELL_W - 2,
          height: CELL_H - 2,
          fill: 'rgba(218, 165, 32, 0.34)'
        }));
      }
    }

    // Selected square highlight
    if (selectedSq >= 0 && mode !== 'setup') {
      const { dr, dc } = sqToDisplayRC(selectedSq);
      svg.appendChild(svgEl('rect', {
        x: BOARD_X + dc * CELL_W + 1,
        y: BOARD_Y + dr * CELL_H + 1,
        width: CELL_W - 2,
        height: CELL_H - 2,
        fill: 'rgba(56, 87, 74, 0.32)'
      }));
    }

    // King in check glow
    if (mode !== 'setup' && E.isInCheck(st.board, st.turn)) {
      const ksq = E.findKing(st.board, st.turn);
      if (ksq >= 0) {
        const { dr, dc } = sqToDisplayRC(ksq);
        svg.appendChild(svgEl('rect', {
          x: BOARD_X + dc * CELL_W + 1,
          y: BOARD_Y + dr * CELL_H + 1,
          width: CELL_W - 2,
          height: CELL_H - 2,
          fill: 'rgba(181, 43, 39, 0.32)'
        }));
      }
    }

    // Grid lines
    for (let i = 0; i <= 9; i++) {
      const x = BOARD_X + i * CELL_W;
      const y = BOARD_Y + i * CELL_H;
      svg.appendChild(svgEl('line', { x1: x, y1: BOARD_Y, x2: x, y2: BOARD_Y + BOARD_H, stroke: '#5a4222', 'stroke-width': 1 }));
      svg.appendChild(svgEl('line', { x1: BOARD_X, y1: y, x2: BOARD_X + BOARD_W, y2: y, stroke: '#5a4222', 'stroke-width': 1 }));
    }

    // 4 Star points (Hoshi)
    for (const [sc, sr] of [[3, 3], [6, 3], [3, 6], [6, 6]]) {
      svg.appendChild(svgEl('circle', {
        cx: BOARD_X + sc * CELL_W,
        cy: BOARD_Y + sr * CELL_H,
        r: 3,
        fill: '#4d3a1f'
      }));
    }

    // Legal destination markers
    const destSqs = new Set();
    if (mode !== 'setup') {
      if (selectedSq >= 0) {
        for (const m of legalMovesCache) if (!m.drop && m.from === selectedSq) destSqs.add(m.to);
      } else if (selectedHandPt > 0) {
        for (const m of legalMovesCache) if (m.drop === selectedHandPt) destSqs.add(m.to);
      }
    }

    // Pieces
    for (let sq = 0; sq < 81; sq++) {
      const p = st.board[sq];
      const { dr, dc } = sqToDisplayRC(sq);
      const cx = BOARD_X + dc * CELL_W + CELL_W / 2;
      const cy = BOARD_Y + dr * CELL_H + CELL_H / 2;

      if (p !== 0) {
        const isBottomOwner = (p > 0) !== flipped;
        const g = svgEl('g', {
          transform: isBottomOwner
            ? `translate(${cx},${cy})`
            : `translate(${cx},${cy}) rotate(180)`
        });

        // Pentagonal Shogi Koma polygon
        const poly = svgEl('polygon', {
          points: '0,-20 15,-12 18,19 -18,19 -15,-12',
          fill: '#f7edd4',
          stroke: '#6e5229',
          'stroke-width': 1.35,
          'stroke-linejoin': 'round'
        });
        g.appendChild(poly);

        const pt = E.pieceType(p);
        const promoted = E.isPromoted(pt);
        const txt = svgEl('text', {
          x: 0,
          y: pieceStyle === 'intl' ? 7 : 8,
          'text-anchor': 'middle',
          'font-size': pieceStyle === 'intl' ? (promoted ? '14' : '17') : '21',
          'font-weight': '700',
          fill: promoted ? '#b52b27' : '#241f1a',
          'pointer-events': 'none'
        });
        txt.textContent = pieceLabel(p);
        g.appendChild(txt);
        svg.appendChild(g);
      }

      if (destSqs.has(sq)) {
        if (p === 0) {
          svg.appendChild(svgEl('circle', {
            cx, cy, r: 6.5,
            fill: 'rgba(56, 87, 74, 0.55)',
            'pointer-events': 'none'
          }));
        } else {
          svg.appendChild(svgEl('rect', {
            x: BOARD_X + dc * CELL_W + 2,
            y: BOARD_Y + dr * CELL_H + 2,
            width: CELL_W - 4,
            height: CELL_H - 4,
            fill: 'none',
            stroke: '#38574a',
            'stroke-width': 3,
            rx: 4,
            'pointer-events': 'none'
          }));
        }
      }

      // Transparent click hitbox
      const hit = svgEl('rect', {
        x: BOARD_X + dc * CELL_W,
        y: BOARD_Y + dr * CELL_H,
        width: CELL_W,
        height: CELL_H,
        fill: 'transparent',
        cursor: 'pointer'
      });
      hit.addEventListener('click', () => handleSquareClick(sq));
      svg.appendChild(hit);
    }

    // Evaluation best move arrow or drop ring (hidden in Guess Mode to prevent spoilers)
    if (evalActive && !(mode === 'study' && studyGuessMode) && lastEval && lastEval.topMoves && lastEval.topMoves.length > 0 && mode !== 'setup') {
      const bm = lastEval.topMoves[0].move;
      if (bm) {
        const toRC = sqToDisplayRC(bm.to);
        const tx = BOARD_X + toRC.dc * CELL_W + CELL_W / 2;
        const ty = BOARD_Y + toRC.dr * CELL_H + CELL_H / 2;
        if (bm.drop) {
          svg.appendChild(svgEl('circle', {
            cx: tx, cy: ty, r: 17,
            fill: 'none',
            stroke: 'rgba(56, 87, 74, 0.85)',
            'stroke-width': 3.5,
            'stroke-dasharray': '5 3',
            'pointer-events': 'none'
          }));
        } else {
          const frRC = sqToDisplayRC(bm.from);
          const fx = BOARD_X + frRC.dc * CELL_W + CELL_W / 2;
          const fy = BOARD_Y + frRC.dr * CELL_H + CELL_H / 2;
          svg.appendChild(svgEl('line', {
            x1: fx, y1: fy, x2: tx, y2: ty,
            stroke: 'rgba(56, 87, 74, 0.82)',
            'stroke-width': 5,
            'stroke-linecap': 'round',
            'marker-end': 'url(#evalArrow)',
            'pointer-events': 'none'
          }));
        }
      }
    }

    // Study Guess 2-stage hint overlay (Stage 1: origin dashed circle; Stage 2: dashed arrow / drop target)
    if (mode === 'study' && studyGuessMode && studyGuessHintLevel > 0) {
      const expMove = getStudyExpectedMove();
      if (expMove) {
        const toRC = sqToDisplayRC(expMove.to);
        const tx = BOARD_X + toRC.dc * CELL_W + CELL_W / 2;
        const ty = BOARD_Y + toRC.dr * CELL_H + CELL_H / 2;
        if (!expMove.drop) {
          const frRC = sqToDisplayRC(expMove.from);
          const fx = BOARD_X + frRC.dc * CELL_W + CELL_W / 2;
          const fy = BOARD_Y + frRC.dr * CELL_H + CELL_H / 2;
          svg.appendChild(svgEl('circle', {
            cx: fx, cy: fy, r: 19,
            fill: 'none',
            stroke: 'rgba(180, 83, 9, 0.92)',
            'stroke-width': 3.2,
            'stroke-dasharray': '5 3',
            'pointer-events': 'none'
          }));
          if (studyGuessHintLevel >= 2) {
            svg.appendChild(svgEl('line', {
              x1: fx, y1: fy, x2: tx, y2: ty,
              stroke: 'rgba(180, 83, 9, 0.9)',
              'stroke-width': 4.5,
              'stroke-dasharray': '6 4',
              'stroke-linecap': 'round',
              'marker-end': 'url(#hintArrow)',
              'pointer-events': 'none'
            }));
          }
        } else if (studyGuessHintLevel >= 2) {
          svg.appendChild(svgEl('circle', {
            cx: tx, cy: ty, r: 18,
            fill: 'none',
            stroke: 'rgba(180, 83, 9, 0.92)',
            'stroke-width': 3.5,
            'stroke-dasharray': '5 3',
            'pointer-events': 'none'
          }));
          svg.appendChild(svgEl('circle', {
            cx: tx, cy: ty, r: 5.5,
            fill: 'rgba(180, 83, 9, 0.45)',
            'pointer-events': 'none'
          }));
        }
      }
    }
  }

  // Render Komadai (hand racks)
  function renderKomadai() {
    const topSide = flipped ? 'b' : 'w';
    const botSide = flipped ? 'w' : 'b';
    const topEl = $('komadaiTop');
    if (topEl) topEl.classList.toggle('is-face-to-face', mode === 'local' && localOrient === 'face');
    renderSingleKomadai(topEl, topSide);
    renderSingleKomadai($('komadaiBottom'), botSide);
  }

  function renderSingleKomadai(container, side) {
    if (!container) return;
    container.innerHTML = '';
    const lbl = document.createElement('span');
    lbl.className = 'komadai-label';
    lbl.textContent = side === 'b' ? t('handLabelSente') : t('handLabelGote');
    container.appendChild(lbl);

    const hands = mode === 'setup' ? setupHands : currentState().hands;
    const myHand = hands[side];

    if (mode === 'setup') {
      for (const pt of E.HAND_TYPES) {
        const wrap = document.createElement('span');
        wrap.className = 'hand-setup-ctrl';
        const minus = document.createElement('button');
        minus.type = 'button';
        minus.textContent = '−';
        minus.onclick = () => {
          if (setupHands[side][pt] > 0) { setupHands[side][pt]--; renderKomadai(); }
        };
        const txt = document.createElement('span');
        txt.textContent = `${pieceStyle === 'intl' ? E.INTL_LABEL[pt] : E.KANJI_ONE[pt]}×${myHand[pt]}`;
        const plus = document.createElement('button');
        plus.type = 'button';
        plus.textContent = '+';
        plus.onclick = () => {
          if (setupHands[side][pt] < E.MAX_PIECE_COUNTS[pt]) { setupHands[side][pt]++; renderKomadai(); }
        };
        wrap.append(minus, txt, plus);
        container.appendChild(wrap);
      }
      return;
    }

    const st = currentState();
    const canDropNow = !st.winner && st.turn === side && canHumanControl(side);
    const hintExp = (mode === 'study' && studyGuessMode && studyGuessHintLevel >= 1) ? getStudyExpectedMove() : null;
    let any = false;
    for (const pt of E.HAND_TYPES) {
      const cnt = myHand[pt];
      if (cnt <= 0) continue;
      any = true;
      const btn = document.createElement('button');
      btn.type = 'button';
      const isHintDrop = Boolean(hintExp && hintExp.drop === pt && st.turn === side);
      btn.className = 'hand-btn' + (selectedHandPt === pt && st.turn === side ? ' selected' : '') + (isHintDrop ? ' hint-origin' : '');
      btn.disabled = !canDropNow;
      btn.innerHTML = `<span>${pieceStyle === 'intl' ? E.INTL_LABEL[pt] : E.KANJI_ONE[pt]}</span>` +
        (cnt > 1 ? `<span class="hand-count">×${cnt}</span>` : '');
      btn.onclick = () => {
        if (!canDropNow) return;
        selectedSq = -1;
        selectedHandPt = (selectedHandPt === pt) ? 0 : pt;
        renderBoard();
        renderKomadai();
      };
      container.appendChild(btn);
    }
    if (!any) {
      const empty = document.createElement('span');
      empty.className = 'komadai-empty';
      empty.textContent = t('handEmpty');
      container.appendChild(empty);
    }
  }

  function renderMoveLog() {
    const log = $('moveLog');
    if (!log) return;
    if (moves.length === 0 || mode === 'setup') {
      log.hidden = true;
      log.innerHTML = '';
      return;
    }
    log.hidden = false;
    log.innerHTML = '';

    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'move-chip' + (viewPly === 0 ? ' active' : '');
    startBtn.textContent = '0.';
    startBtn.onclick = () => jumpToPly(0);
    log.appendChild(startBtn);

    let prevTo = -1;
    for (let i = 0; i < moves.length; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'move-chip' + (viewPly === i + 1 ? ' active' : '');
      btn.textContent = `${i + 1}.${formatMoveLabel(states[i], moves[i], prevTo)}`;
      prevTo = moves[i].to;
      btn.onclick = () => jumpToPly(i + 1);
      log.appendChild(btn);
    }
    const active = log.querySelector('.move-chip.active');
    if (active && active.scrollIntoView) {
      active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  function renderStatusAndControls() {
    const st = currentState();
    const badge = $('modeBadge');
    const badgeMap = {
      ai: 'modeAi', local: 'modeLocal', online: 'modeOnline',
      spectate: 'modeSpectate', study: 'modeStudy', setup: 'modeSetup'
    };
    if (badge) badge.textContent = mode === 'ai' ? '' : t(badgeMap[mode] || 'modeAi');

    // Top controls visibility
    $('levelSelect').hidden = (mode !== 'ai');
    $('localOrientSelect').hidden = (mode !== 'local');
    $('pvpRulesBtn').hidden = !(mode === 'local' || mode === 'online');
    $('pvpRoomBadge').hidden = !(mode === 'online' || mode === 'spectate');
    if (mode === 'online' || mode === 'spectate') {
      $('pvpRoomBadge').textContent = `#${pvpRoomCode}` + (pvpSpectatorCount > 0 ? ` 👁${pvpSpectatorCount}` : '');
    }

    // Mode bars
    $('playBar').hidden = (mode === 'setup');
    $('studyBar').hidden = (mode !== 'study');
    $('setupBar').hidden = (mode !== 'setup');

    // Status text
    const statusEl = $('statusText');
    if (mode === 'setup') {
      statusEl.textContent = t('modeSetup') + ' · ' + t('setupTurn', { side: t(setupTurn === 'b' ? 'sente' : 'gote') });
    } else if (st.winner) {
      if (st.winner === 'draw') {
        statusEl.textContent = st.reason === 'sennichite' ? t('drawSennichite')
          : st.reason === 'jishogi' ? t('drawJishogi') : t('drawAgreement');
      } else {
        const wName = t(st.winner === 'b' ? 'sente' : 'gote');
        const map = {
          checkmate: 'winCheckmate', stalemate: 'winStalemate',
          perpetual_check: 'winPerpetual', impasse_win: 'winImpasse', resign: 'winResign'
        };
        statusEl.textContent = t(map[st.reason] || 'winCheckmate', { winner: wName });
      }
    } else if (aiBusy) {
      statusEl.textContent = t('aiThinking');
    } else {
      const turnStr = st.turn === 'b' ? t('turnSente') : t('turnGote');
      const inChk = E.isInCheck(st.board, st.turn);
      const chk = inChk ? ' · ' + t('inCheck') : '';
      statusEl.textContent = turnStr + chk;
    }
    const statusBar = statusEl.closest('.status-bar');
    if (statusBar) {
      statusBar.classList.toggle('is-check', mode !== 'setup' && !st.winner && E.isInCheck(st.board, st.turn));
    }

    // Nyugyoku Impasse & Online P2P Draw/Resign action buttons
    const pvpActionsBtn = $('pvpActionsBtn');
    if (pvpActionsBtn) {
      pvpActionsBtn.hidden = !(mode === 'online' && !st.winner);
    }
    if (mode !== 'online' || st.winner) {
      const drBar = $('pvpDrawResignBar');
      if (drBar) drBar.hidden = true;
    }

    const impasseBtn = $('impasseBtn');
    if (impasseBtn) {
      impasseBtn.hidden = !(mode !== 'setup' && mode !== 'spectate' && isViewingLatest() && E.canDeclareImpasse(st) && canHumanControl(st.turn));
    }

    // Resume AI / Back to Study pills
    $('resumeAiBtn').hidden = !(mode === 'ai' && !st.winner && !aiBusy && (!isViewingLatest() || st.turn !== humanSide));
    $('backToStudyBtn').hidden = !(studyReturnSnapshot && mode !== 'study');

    // Eval metadata (suppressed during Guess Mode to avoid spoilers)
    const metaEl = $('statusMeta');
    if (evalActive && !(mode === 'study' && studyGuessMode) && lastEval && mode !== 'setup') {
      let txt = lastEval.mate !== null
        ? (lastEval.mate > 0 ? t('evalMateIn', { n: Math.abs(lastEval.mate) }) : t('evalMateAgainst', { n: Math.abs(lastEval.mate) }))
        : t('evalWinRate', { pct: lastEval.winPct });
      if (lastEval.topMoves && lastEval.topMoves[0]) {
        const bmLabel = formatMoveLabel(st, lastEval.topMoves[0].move, st.lastMove ? st.lastMove.to : -1);
        txt += ' · ' + t('evalBest', { move: bmLabel });
      }
      metaEl.textContent = txt;
    } else if (mode === 'study' && studyGame) {
      metaEl.textContent = t('studyStep', { cur: viewPly, total: studyGame.moves.length });
    } else {
      metaEl.textContent = '';
    }

    // PlayBar buttons
    const canUndo = mode !== 'spectate' && viewPly > 0 && !(mode === 'online' && pvpRules.undo === 'none');
    const canRedo = mode !== 'spectate' && mode !== 'online' && viewPly < states.length - 1;
    $('undoBtn').disabled = !canUndo;
    $('redoBtn').disabled = !canRedo;
    $('swapBtn').disabled = (mode === 'online' || mode === 'spectate');

    // Evaluate button (locked during Study Guess Mode; respect 2P assist rules)
    const evalBtn = $('evalBtn');
    const guessLocked = (mode === 'study' && studyGuessMode);
    const assistAllowed = !guessLocked && ((mode === 'ai' || mode === 'study') ||
      (mode === 'local' && BoardPvP.canUseAssist(pvpRules, st.turn)) ||
      (mode === 'online' && BoardPvP.canUseAssist(pvpRules, pvpMySide)));
    evalBtn.disabled = !assistAllowed;
    evalBtn.setAttribute('aria-pressed', (!guessLocked && evalActive) ? 'true' : 'false');
    evalBtn.querySelector('.btn-label').textContent = (!guessLocked && evalActive) ? t('evalStop') : t('evaluate');
    const showEvalSelf = !guessLocked && evalActive && mode !== 'online';
    const showEvalOpp = !guessLocked && evalActive && mode === 'ai';
    $('evalSelfSelect').hidden = !showEvalSelf;
    $('evalOpponentSelect').hidden = !showEvalOpp;
    $('playBar').classList.toggle('eval-open', showEvalSelf || showEvalOpp);
    evalBtn.classList.toggle('is-thinking', Boolean(!guessLocked && evalActive && !lastEval));
    syncEvalBar();
    syncReviewStrip();

    // Study bar info
    if (mode === 'study' && studyGame) {
      $('studyTitle').textContent = studyGame.title[currentLang] || studyGame.title.en;
      $('studyMeta').textContent = `${studyGame.players[currentLang] || studyGame.players.en} · ${t('studyStep', { cur: viewPly, total: studyGame.moves.length })}`;
      $('studyDesc').textContent = studyGame.desc[currentLang] || studyGame.desc.en;
      $('studyAutoBtn').textContent = studyAutoTimer ? t('studyPause') : t('studyAuto');
      $('studyGuessBtn').classList.toggle('primary-btn', studyGuessMode);
      const hintBtn = $('studyHintBtn');
      if (hintBtn) {
        hintBtn.hidden = !studyGuessMode;
        hintBtn.disabled = !studyGuessMode || viewPly >= studyGame.moves.length;
      }
      const statsEl = $('studyGuessStats');
      if (statsEl) {
        const attempts = studyGuessStats.pure + studyGuessStats.wrong + studyGuessStats.hinted;
        const showStats = studyGuessMode || attempts > 0 || studyGuessStats.hints > 0;
        statsEl.hidden = !showStats;
        if (showStats) {
          const rate = attempts > 0 ? Math.round((studyGuessStats.pure / attempts) * 100) + '%' : '—';
          statsEl.textContent = t('studyGuessStats', {
            rate,
            pure: studyGuessStats.pure,
            total: attempts,
            hints: studyGuessStats.hints
          });
        }
      }
    }

    // Setup bar info
    if (mode === 'setup') {
      $('setupTurnBtn').textContent = t('setupTurn', { side: t(setupTurn === 'b' ? 'sente' : 'gote') });
      $('setupFlipToolBtn').classList.toggle('active', setupTool === 'flip');
      $('setupEraseToolBtn').classList.toggle('active', setupTool === 'erase');
    }
  }

  function syncEvalBar() {
    const bar = $('evalBar');
    const fill = $('evalBarFill');
    if (!bar || !fill) return;
    const st = currentState();
    const show = evalActive && !st.winner && !(mode === 'study' && studyGuessMode) && mode !== 'setup';
    bar.hidden = !show;
    if (!show) return;
    let sentePct = 50;
    if (lastEval && typeof lastEval.winPct === 'number') {
      const sidePct = Math.max(1, Math.min(99, lastEval.winPct));
      sentePct = st.turn === 'b' ? sidePct : (100 - sidePct);
    }
    const isWide = window.matchMedia && window.matchMedia('(min-width: 860px), (min-width: 760px) and (max-height: 460px)').matches;
    if (isWide) {
      fill.style.width = '100%';
      fill.style.height = `${sentePct}%`;
    } else {
      fill.style.height = '100%';
      fill.style.width = `${sentePct}%`;
    }
    const lbl = t('evalBarLabel', { pct: Math.round(sentePct) });
    bar.setAttribute('title', lbl);
    bar.setAttribute('aria-label', lbl);
  }

  let reviewScanning = false;
  let reviewAbortToken = 0;
  function syncReviewStrip() {
    const strip = $('reviewStrip');
    const btn = $('reviewMistakesBtn');
    if (!strip || !btn) return;
    const st = currentState();
    const eligible = mode === 'ai' && Boolean(st.winner) && moves.length >= 4;
    strip.hidden = !eligible;
    if (!eligible && $('reviewResults')) {
      $('reviewResults').hidden = true;
      if ($('reviewCloseBtn')) $('reviewCloseBtn').hidden = true;
      if ($('reviewProgressText')) $('reviewProgressText').hidden = true;
    }
  }

  async function runPostgameReview() {
    if (reviewScanning) return;
    const myTok = ++reviewAbortToken;
    reviewScanning = true;
    const prog = $('reviewProgressText');
    const resBox = $('reviewResults');
    const closeBtn = $('reviewCloseBtn');
    const listEl = $('reviewList');
    const chartEl = $('reviewChart');
    const scanBtn = $('reviewMistakesBtn');
    if (scanBtn) scanBtn.disabled = true;
    if (prog) { prog.hidden = false; prog.textContent = t('reviewScanning', { i: 0, n: moves.length }); }
    if (resBox) resBox.hidden = true;
    try {
      const winCurve = [];
      const drops = [];
      for (let i = 0; i < moves.length; i++) {
        if (myTok !== reviewAbortToken) return;
        const stBefore = states[i];
        const stAfter = states[i + 1];
        if (!stBefore || !stAfter) break;
        const rBefore = await AI.evaluatePositionAsync(stBefore, { profile: 'fast', timeMs: 110, opponentLevel: 6 });
        if (myTok !== reviewAbortToken) return;
        const rAfter = await AI.evaluatePositionAsync(stAfter, { profile: 'fast', timeMs: 110, opponentLevel: 6 });
        if (myTok !== reviewAbortToken) return;
        const bPct = rBefore && typeof rBefore.winPct === 'number' ? (stBefore.turn === 'b' ? rBefore.winPct : 100 - rBefore.winPct) : 50;
        const aPct = rAfter && typeof rAfter.winPct === 'number' ? (stAfter.turn === 'b' ? rAfter.winPct : 100 - rAfter.winPct) : 50;
        if (i === 0) winCurve.push(bPct);
        winCurve.push(aPct);
        if (stBefore.turn === humanSide) {
          const drop = stBefore.turn === 'b' ? (bPct - aPct) : (aPct - bPct);
          if (drop >= 8) {
            const bestMove = rBefore && rBefore.topMoves && rBefore.topMoves[0] ? rBefore.topMoves[0].move : moves[i];
            const bestUsi = E.moveToUsi(bestMove);
            const mvLbl = formatMoveLabel(stBefore, moves[i], i > 0 ? moves[i - 1].to : -1);
            drops.push({ ply: i, moveLbl: mvLbl, drop: Math.round(drop), sfen: E.toSfen(stBefore), bestUsi });
          }
        }
        if (prog) prog.textContent = t('reviewScanning', { i: i + 1, n: moves.length });
      }
      drops.sort((a, b) => b.drop - a.drop);
      const top3 = drops.slice(0, 3);
      for (const d of top3) {
        saveMistakeEntry({
          id: `m-${d.ply}-${d.bestUsi}`,
          cat: 'mistakes',
          title: { en: `#${d.ply + 1} ${d.moveLbl} (−${d.drop}%)`, 'zh-TW': `第 ${d.ply + 1} 步 ${d.moveLbl}（−${d.drop}%）` },
          players: { en: 'Game mistake', 'zh-TW': '實戰失誤' },
          desc: { en: 'Try finding the best move from this position.', 'zh-TW': '從此局面重練最佳一手。' },
          sfen: d.sfen,
          moves: [d.bestUsi]
        });
      }
      if (chartEl && winCurve.length > 1) {
        chartEl.innerHTML = '';
        chartEl.appendChild(svgEl('line', { x1: 0, y1: 22, x2: 280, y2: 22, stroke: 'var(--line)', 'stroke-width': 1, 'stroke-dasharray': '4 3' }));
        const pts = winCurve.map((pct, idx) => {
          const x = (idx / Math.max(1, winCurve.length - 1)) * 280;
          const y = 4 + ((100 - Math.max(0, Math.min(100, pct))) / 100) * 36;
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        }).join(' ');
        chartEl.appendChild(svgEl('polyline', { fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2, points: pts }));
      }
      if (listEl) {
        listEl.innerHTML = '';
        if (top3.length === 0) {
          const empty = document.createElement('span');
          empty.className = 'inline-status';
          empty.textContent = t('reviewNone');
          listEl.appendChild(empty);
        } else {
          for (const d of top3) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'review-mistake-btn';
            b.textContent = t('reviewMistakeItem', { ply: d.ply + 1, move: d.moveLbl, drop: d.drop });
            b.onclick = () => {
              viewPly = d.ply;
              evalActive = true;
              selectedSq = -1;
              selectedHandPt = 0;
              lastEval = null;
              renderAll();
              triggerEval();
            };
            listEl.appendChild(b);
          }
        }
      }
      if (resBox) resBox.hidden = false;
      if (closeBtn) closeBtn.hidden = false;
      if (prog) prog.hidden = true;
    } finally {
      reviewScanning = false;
      if (scanBtn) scanBtn.disabled = false;
    }
  }

  function renderAll() {
    legalMovesCache = mode === 'setup' ? [] : E.generateLegalMoves(currentState());
    renderBoard();
    renderKomadai();
    renderMoveLog();
    renderStatusAndControls();
  }

  function canHumanControl(side) {
    if (mode === 'spectate' || mode === 'setup') return false;
    if (mode === 'study') return studyGuessMode;
    if (mode === 'ai') return !aiBusy && side === humanSide;
    if (mode === 'local') return true;
    if (mode === 'online') return pvpSession && pvpSession.isConnected() && side === pvpMySide && isViewingLatest();
    return false;
  }

  // Board click handling
  let suppressClickOnce = false;
  function handleSquareClick(sq) {
    if (suppressClickOnce) { suppressClickOnce = false; return; }
    if (mode === 'setup') {
      handleSetupSquareClick(sq);
      return;
    }

    const st = currentState();
    if (st.winner) return;
    if (!canHumanControl(st.turn)) return;

    // 1. If a hand piece is selected -> attempt drop
    if (selectedHandPt > 0) {
      const dropMove = legalMovesCache.find(m => m.drop === selectedHandPt && m.to === sq);
      if (dropMove) {
        selectedHandPt = 0;
        commitHumanMove(dropMove);
        return;
      }
      // Clicked another own piece on board? Switch selection
      const clickedP = st.board[sq];
      if (clickedP !== 0 && E.pieceSide(clickedP) === st.turn) {
        selectedHandPt = 0;
        selectedSq = sq;
        renderBoard();
        renderKomadai();
        return;
      }
      selectedHandPt = 0;
      renderBoard();
      renderKomadai();
      return;
    }

    // 2. If a board square is already selected -> attempt move
    if (selectedSq >= 0) {
      const matching = legalMovesCache.filter(m => !m.drop && m.from === selectedSq && m.to === sq);
      if (matching.length === 1) {
        selectedSq = -1;
        commitHumanMove(matching[0]);
        return;
      }
      if (matching.length === 2) {
        // Optional promotion! Open promotion dialog with visual piece preview
        pendingPromo = {
          pro: matching.find(m => m.promote),
          unpro: matching.find(m => !m.promote)
        };
        updatePromoDialogLabels(pendingPromo.pro);
        $('promoDialog').showModal();
        return;
      }
      if (sq === selectedSq) {
        selectedSq = -1;
        renderBoard();
        return;
      }
    }

    // 3. Select own piece
    const p = st.board[sq];
    if (p !== 0 && E.pieceSide(p) === st.turn) {
      selectedSq = sq;
      selectedHandPt = 0;
      renderBoard();
      renderKomadai();
    } else {
      selectedSq = -1;
      renderBoard();
    }
  }

  function commitHumanMove(move) {
    // Study guess mode check
    if (mode === 'study' && studyGuessMode && studyGame) {
      const expectedUsi = studyGame.moves[viewPly];
      if (expectedUsi && E.moveToUsi(move) === expectedUsi) {
        const lbl = formatMoveLabel(currentState(), move, currentState().lastMove ? currentState().lastMove.to : -1);
        if (studyGuessHintUsedPly) studyGuessStats.hinted++;
        else studyGuessStats.pure++;
        clearStudyHint();
        viewPly++;
        selectedSq = -1;
        selectedHandPt = 0;
        renderAll();
        showToast(t('studyGuessRight', { move: lbl }), $('studyGuessBtn'));
      } else if (expectedUsi) {
        const curSt = currentState();
        const expectedStudy = studyGame;
        const expectedPly = viewPly;
        const expMove = E.usiToMove(curSt, expectedUsi);
        const userLbl = formatMoveLabel(curSt, move, curSt.lastMove ? curSt.lastMove.to : -1);
        const expLbl = expMove ? formatMoveLabel(curSt, expMove, curSt.lastMove ? curSt.lastMove.to : -1) : expectedUsi;
        studyGuessStats.wrong++;
        renderStatusAndControls();
        let hint = expectedUsi;
        if (expMove) {
          if (expMove.drop) {
            hint = pieceStyle === 'intl'
              ? (E.INTL_LABEL[expMove.drop] || '?') + '*'
              : t('studyGuessDropHint', { piece: E.KANJI_ONE[expMove.drop] || '?' });
          } else {
            const pt = E.pieceType(expMove.piece);
            hint = pieceStyle === 'intl' ? (E.INTL_LABEL[pt] || '?') : (E.KANJI_ONE[pt] || '?');
          }
        }
        showToast(t('studyGuessWrong', { hint }), $('studyGuessBtn'));
        if (expMove && typeof AI.evaluatePositionAsync === 'function') {
          const stBook = E.applyMove(curSt, expMove);
          const stUser = E.applyMove(curSt, move);
          if (stBook && stUser) {
            Promise.all([
              AI.evaluatePositionAsync(stBook, { profile: 'fast', timeMs: 110, opponentLevel: 6 }),
              AI.evaluatePositionAsync(stUser, { profile: 'fast', timeMs: 110, opponentLevel: 6 })
            ]).then(([rBook, rUser]) => {
              if (mode !== 'study' || studyGame !== expectedStudy || !studyGuessMode || viewPly !== expectedPly) return;
              const bookPct = rBook && typeof rBook.winPct === 'number' ? (100 - rBook.winPct) : 50;
              const userPct = rUser && typeof rUser.winPct === 'number' ? (100 - rUser.winPct) : 50;
              if (userPct >= bookPct - 3) {
                studyGuessStats.wrong = Math.max(0, studyGuessStats.wrong - 1);
                studyGuessStats.pure++;
                clearStudyHint();
                viewPly++;
                selectedSq = -1;
                selectedHandPt = 0;
                renderAll();
                const att = studyGuessStats.pure + studyGuessStats.wrong + studyGuessStats.hinted;
                const pct = att > 0 ? Math.round((studyGuessStats.pure / att) * 100) : 100;
                showToast(t('studyGuessGood', { move: userLbl, main: expLbl, hits: studyGuessStats.pure, tries: att, pct }), $('studyGuessBtn'));
              } else {
                saveMistakeEntry({
                  id: `s-${expectedStudy.id || 'custom'}-${expectedPly}`,
                  cat: 'mistakes',
                  title: { en: `${expectedStudy.title.en || 'Study'} #${expectedPly + 1}`, 'zh-TW': `${expectedStudy.title['zh-TW'] || expectedStudy.title.en || '棋譜'} 第 ${expectedPly + 1} 步` },
                  players: { en: 'Missed guess', 'zh-TW': '猜招答錯' },
                  desc: { en: 'Retry from this study position.', 'zh-TW': '從此局面重練猜招。' },
                  sfen: E.toSfen(curSt),
                  moves: [expectedUsi]
                });
              }
            }).catch(() => {});
          }
        }
      }
      return;
    }

    // Branching if viewing history
    if (!isViewingLatest()) {
      states = states.slice(0, viewPly + 1);
      moves = moves.slice(0, viewPly);
    }

    const next = E.applyMove(currentState(), move);
    if (!next) return;
    moves.push(move);
    states.push(next);
    viewPly = states.length - 1;
    selectedSq = -1;
    selectedHandPt = 0;
    lastEval = null;

    if (mode === 'local' && localOrient === 'flip') {
      flipped = (next.turn === 'w');
    }

    if (mode === 'online' && pvpSession) {
      pvpSession.send({ type: 'move', usi: E.moveToUsi(move), ply: viewPly });
      broadcastSpectatorState();
    }

    saveLocal();
    renderAll();

    if (evalActive) triggerEval();
    if (mode === 'ai' && !next.winner && next.turn !== humanSide) {
      triggerAiMove();
    }
  }

  function jumpToPly(ply) {
    if (mode === 'online' && pvpSession && pvpSession.isConnected()) return;
    stopStudyAuto();
    cancelAiMove();
    viewPly = Math.max(0, Math.min(states.length - 1, ply));
    clearStudyHint();
    selectedSq = -1;
    selectedHandPt = 0;
    lastEval = null;
    renderAll();
    if (evalActive && !(mode === 'study' && studyGuessMode)) triggerEval();
  }

  async function triggerAiMove() {
    if (mode !== 'ai') return;
    const st = currentState();
    if (st.winner || st.turn === humanSide) return;
    cancelAiMove();
    const myTok = aiToken;
    const stillCurrent = () => myTok === aiToken && mode === 'ai' && currentState() === st && st.turn !== humanSide;
    aiBusy = true;
    renderStatusAndControls();

    // Small visual yield so user's move renders immediately
    await new Promise(resolve => {
      aiDelay = { resolve, timer: setTimeout(resolve, 35) };
    });
    if (myTok === aiToken) aiDelay = null;
    if (!stillCurrent()) return;

    try {
      const m = await AI.chooseMoveAsync(st, level);
      if (!stillCurrent()) return;
      aiBusy = false;
      if (!m) { renderAll(); return; }
      if (!isViewingLatest()) {
        states = states.slice(0, viewPly + 1);
        moves = moves.slice(0, viewPly);
      }
      const next = E.applyMove(currentState(), m);
      if (next) {
        moves.push(m);
        states.push(next);
        viewPly = states.length - 1;
        lastEval = null;
        saveLocal();
      }
      renderAll();
      if (evalActive) triggerEval();
    } catch {
      if (myTok === aiToken) { aiBusy = false; renderAll(); }
    }
  }

  async function triggerEval() {
    const myTok = ++evalToken;
    const st = currentState();
    const oppLv = effectiveOpponentLevel();
    const opts = mode === 'online'
      ? { ...BoardPvP.assistCapToEvalOptions(pvpRules.assistCap), opponentLevel: 6 }
      : {
          profile: evalProfile,
          opponentLevel: oppLv,
          onProgress: res => {
            if (myTok !== evalToken || !evalActive) return;
            lastEval = res;
            renderBoard();
            renderStatusAndControls();
          }
        };
    try {
      const res = await AI.evaluatePositionAsync(st, opts);
      if (myTok !== evalToken || !evalActive) return;
      lastEval = res;
      renderBoard();
      renderStatusAndControls();
    } catch {}
  }

  // Study mode functions
  function stopStudyAuto() {
    if (studyAutoTimer) { clearInterval(studyAutoTimer); studyAutoTimer = null; }
  }

  function getStudyExpectedMove() {
    if (mode !== 'study' || !studyGame || viewPly >= studyGame.moves.length) return null;
    return E.usiToMove(currentState(), studyGame.moves[viewPly]);
  }

  function clearStudyHint() {
    studyGuessHintLevel = 0;
    studyGuessHintUsedPly = false;
  }

  function resetStudyGuessSession() {
    studyGuessMode = false;
    clearStudyHint();
    studyGuessStats = { pure: 0, wrong: 0, hinted: 0, hints: 0 };
  }

  function restoreEvalAfterGuess() {
    if (evalWasActiveBeforeGuess) {
      evalWasActiveBeforeGuess = false;
      evalActive = true;
      renderAll();
      triggerEval();
    }
  }

  function renderStudyDialogList() {
    const list = $('studyList');
    if (!list) return;
    const q = ($('studySearchInput').value || '').trim().toLowerCase();
    list.innerHTML = '';
    const pool = studyCategory === 'mistakes' ? loadMistakes() : C.GAMES;
    if (studyCategory === 'mistakes' && pool.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'study-desc';
      empty.textContent = t('mistakesEmpty');
      list.appendChild(empty);
      return;
    }
    for (const g of pool) {
      if (studyCategory !== 'all' && studyCategory !== 'mistakes' && g.cat !== studyCategory) continue;
      const title = (g.title && (g.title[currentLang] || g.title.en)) || '';
      const players = (g.players && (g.players[currentLang] || g.players.en)) || '';
      const desc = (g.desc && (g.desc[currentLang] || g.desc.en)) || '';
      if (q && !(title + ' ' + players + ' ' + desc).toLowerCase().includes(q)) continue;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'study-card';
      const titleSpan = document.createElement('span');
      titleSpan.className = 'study-card-title';
      titleSpan.textContent = title;
      const metaSpan = document.createElement('span');
      metaSpan.className = 'study-card-meta';
      metaSpan.textContent = `${players} · ${t('studyMoveCount', { n: g.moves.length })}`;
      btn.append(titleSpan, metaSpan);
      btn.onclick = () => {
        $('studyDialog').close();
        enterStudyGame(g);
      };
      list.appendChild(btn);
    }
  }

  function enterStudyGame(game) {
    stopStudyAuto();
    closePvpIfOpen();
    studyGame = game;
    resetStudyGuessSession();
    mode = 'study';
    flipped = false;
    loadFromSfenAndUsi(game.sfen, game.moves);
    viewPly = 0;
    selectedSq = -1;
    selectedHandPt = 0;
    lastEval = null;
    renderAll();
    restoreEvalAfterGuess();
  }

  // Setup mode functions
  function enterSetupMode() {
    cancelAiMove();
    stopStudyAuto();
    closePvpIfOpen();
    resetStudyGuessSession();
    evalWasActiveBeforeGuess = false;
    const st = currentState();
    setupBoard = new Int8Array(st.board);
    setupHands = { b: new Int8Array(st.hands.b), w: new Int8Array(st.hands.w) };
    setupTurn = st.turn;
    setupTool = 'place';
    setupSelectedPiece = E.PAWN;
    mode = 'setup';
    renderSetupTrays();
    renderAll();
  }

  function renderSetupTrays() {
    const order = [E.KING, E.ROOK, E.BISHOP, E.GOLD, E.SILVER, E.KNIGHT, E.LANCE, E.PAWN];
    for (const [elId, sign] of [['trayGote', -1], ['traySente', 1]]) {
      const tray = $(elId);
      if (!tray) continue;
      tray.innerHTML = '';
      for (const pt of order) {
        const code = sign * pt;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tray-piece' + (setupTool === 'place' && setupSelectedPiece === code ? ' selected' : '');
        btn.textContent = (sign > 0 ? '☗' : '☖') + pieceLabel(code);
        btn.onclick = () => {
          setupTool = 'place';
          setupSelectedPiece = code;
          renderSetupTrays();
          renderStatusAndControls();
        };
        tray.appendChild(btn);
      }
    }
  }

  function handleSetupSquareClick(sq) {
    const cur = setupBoard[sq];
    if (setupTool === 'erase') {
      setupBoard[sq] = 0;
      renderBoard();
      return;
    }
    if (setupTool === 'flip') {
      if (cur !== 0) {
        const s = cur > 0 ? 1 : -1;
        const pt = E.pieceType(cur);
        if (E.isPromoted(pt)) setupBoard[sq] = s * E.baseType(pt);
        else if (E.canPromoteType(pt)) setupBoard[sq] = s * E.promoteType(pt);
        renderBoard();
      }
      return;
    }
    if (cur === setupSelectedPiece) {
      // Tap same piece again -> toggle promotion or remove
      const s = cur > 0 ? 1 : -1;
      const pt = E.pieceType(cur);
      if (E.canPromoteType(pt)) setupBoard[sq] = s * E.promoteType(pt);
      else setupBoard[sq] = 0;
    } else if (cur !== 0 && E.baseType(E.pieceType(cur)) === E.pieceType(setupSelectedPiece) && (cur > 0) === (setupSelectedPiece > 0)) {
      setupBoard[sq] = 0;
    } else {
      setupBoard[sq] = setupSelectedPiece;
    }
    renderBoard();
  }

  function finishSetupAndPlay(anchorEl) {
    const v = E.validateSetup(setupBoard, setupHands, setupTurn);
    if (!v.ok) {
      const errMap = {
        needTwoKings: 'setupErrNeedKings', nifu: 'setupErrNifu',
        deadSquare: 'setupErrDeadSquare', opponentInCheck: 'setupErrOppCheck', tooManyPieces: 'setupErrTooMany'
      };
      showToast(t(errMap[v.error] || 'setupErrNeedKings'), anchorEl);
      return;
    }
    const sfen = E.positionKey(setupBoard, setupHands, setupTurn) + ' 1';
    mode = 'ai';
    humanSide = setupTurn;
    flipped = (humanSide === 'w');
    loadFromSfenAndUsi(sfen, []);
    saveLocal();
    renderAll();
  }

  // P2P Online + Spectators
  function closePvpIfOpen() {
    if (pvpSession) {
      pvpSession.close();
      pvpSession = null;
    }
    pvpRole = null;
    pvpRoomCode = '';
    pvpSpectatorCount = 0;
    pvpWaitingConsent = false;
    pvpPendingRequest = null;
    $('pvpConsentBanner').hidden = true;
    $('pvpDrawResignBar').hidden = true;
    $('pvpActiveInfo').hidden = true;
  }

  function buildShareUrl(extraParams = {}) {
    const base = location.protocol === 'file:' ? CFG.publicUrl : (location.origin + location.pathname);
    const u = new URL(base);
    for (const [k, v] of Object.entries(extraParams)) {
      if (v) u.searchParams.set(k, v);
    }
    return u.toString();
  }

  function broadcastSpectatorState() {
    if (pvpSession && pvpRole === 'host') {
      pvpSession.broadcastSpectators({
        type: 'sync',
        initialSfen,
        movesUsi: moves.map(m => E.moveToUsi(m)),
        rules: pvpRules
      });
    }
  }

  function startPvpSession(role, code) {
    cancelAiMove();
    stopStudyAuto();
    closePvpIfOpen();
    resetStudyGuessSession();
    evalWasActiveBeforeGuess = false;
    pvpRole = role;
    pvpRoomCode = BoardPvP.sanitizeRoomCode(code || BoardPvP.generateRoomCode());
    pvpMySide = role === 'host' ? 'b' : 'w';
    mode = role === 'spectator' ? 'spectate' : 'online';
    flipped = (role === 'guest');

    if (role !== 'spectator') {
      loadFromSfenAndUsi(E.INITIAL_SFEN, []);
    }

    $('pvpActiveInfo').hidden = false;
    $('pvpDialogRoomCode').textContent = `#${pvpRoomCode}`;
    $('pvpDialogStatus').textContent = t('pvpStatusWaiting');
    const inviteUrl = buildShareUrl({ room: pvpRoomCode });
    renderQrInto($('pvpQrBox'), inviteUrl);

    pvpSession = BoardPvP.openSession(role, 'shogi', pvpRoomCode, {
      onStatus(status) {
        const statusMap = {
          waiting: 'pvpStatusWaiting', connected: 'pvpStatusConnected',
          disconnected: 'pvpStatusDisconnected', local_offline: 'pvpStatusLocalLost',
          peer_timeout: 'pvpStatusOppTimeout'
        };
        $('pvpDialogStatus').textContent = t(statusMap[status] || 'pvpStatusDisconnected');
        if (status === 'connected' && role === 'host') {
          pvpSession.send({ type: 'sync', initialSfen, movesUsi: moves.map(m => E.moveToUsi(m)), rules: pvpRules });
        }
        renderStatusAndControls();
      },
      onSpectator(peerId, count) {
        pvpSpectatorCount = count;
        $('pvpDialogSpectators').textContent = t('pvpSpectators', { n: count });
        if (peerId && pvpRole === 'host') {
          pvpSession.sendToSpectator(peerId, { type: 'sync', initialSfen, movesUsi: moves.map(m => E.moveToUsi(m)), rules: pvpRules });
        }
        renderStatusAndControls();
      },
      onMessage(msg) {
        handlePvpMessage(msg);
      }
    });
    renderAll();
  }

  function handlePvpMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'sync') {
      if (msg.rules) pvpRules = BoardPvP.normalizeRules(msg.rules);
      if (msg.initialSfen && Array.isArray(msg.movesUsi)) {
        loadFromSfenAndUsi(msg.initialSfen, msg.movesUsi);
      }
      renderAll();
    } else if (msg.type === 'move' && typeof msg.usi === 'string') {
      const st = currentState();
      const m = E.usiToMove(st, msg.usi);
      if (m) {
        moves.push(m);
        states.push(E.applyMove(st, m, { trusted: true }));
        viewPly = states.length - 1;
        lastEval = null;
        broadcastSpectatorState();
        renderAll();
      }
    } else if (msg.type === 'req_undo' || msg.type === 'req_draw' || msg.type === 'req_rules') {
      pvpPendingRequest = msg;
      const textKey = msg.type === 'req_undo' ? 'pvpConsentUndo'
        : msg.type === 'req_draw' ? 'pvpConsentDraw' : 'pvpConsentRules';
      $('pvpConsentText').textContent = t(textKey);
      $('pvpConsentBanner').hidden = false;
    } else if (msg.type === 'resp_consent') {
      pvpWaitingConsent = false;
      $('pvpRulesNote').textContent = '';
      if (msg.accepted) {
        if (msg.reqType === 'req_undo' && states.length > 1) {
          states.pop(); moves.pop(); viewPly = states.length - 1;
        } else if (msg.reqType === 'req_draw') {
          currentState().winner = 'draw'; currentState().reason = 'agreement';
        } else if (msg.reqType === 'req_rules' && msg.rules) {
          pvpRules = BoardPvP.normalizeRules(msg.rules);
          if ($('pvpDialog').open) $('pvpDialog').close();
        }
        broadcastSpectatorState();
        renderAll();
      }
    } else if (msg.type === 'resign') {
      const st = currentState();
      if (!st.winner) {
        st.winner = pvpMySide;
        st.reason = 'resign';
        broadcastSpectatorState();
        renderAll();
      }
    }
  }

  // Share dialog
  function openShareDialog() {
    const st = mode === 'setup'
      ? { board: setupBoard, hands: setupHands, turn: setupTurn, moveNumber: 1 }
      : currentState();
    const sfen = E.toSfen(st);
    const chRow = $('shareChallengeRow');
    const chChk = $('shareChallengeCheck');
    const canChallenge = mode === 'study' && studyGame && studyGame.id && studyGame.moves.length > 0;
    if (chRow) chRow.hidden = !canChallenge;
    if (chChk && !canChallenge) chChk.checked = false;
    const buildUrl = () => {
      if (mode === 'online' || mode === 'spectate') return buildShareUrl({ room: pvpRoomCode });
      if (canChallenge && chChk && chChk.checked) {
        return buildShareUrl({ study: studyGame.id, ply: String(viewPly), challenge: '1' });
      }
      return buildShareUrl({ sfen });
    };
    const url = buildUrl();
    $('shareUrlLabel').textContent = url;
    renderQrInto($('shareQrBox'), url);
    if (chChk) {
      chChk.onchange = () => {
        const u = buildUrl();
        $('shareUrlLabel').textContent = u;
        renderQrInto($('shareQrBox'), u);
      };
    }
    $('shareRoomRow').hidden = !(mode === 'online' || mode === 'spectate');
    $('shareDialog').showModal();
  }

  // I/O Dialog (Export & Import SFEN / USI / KIF / CSA)
  function openIoDialog() {
    const st = currentState();
    $('ioExportArea').value = E.toSfen(st) + '\n\n' + E.exportKif(initialSfen, moves.slice(0, viewPly));
    $('ioImportStatus').textContent = '';
    $('ioDialog').showModal();
  }

  // Event bindings
  function bindEvents() {
    document.querySelectorAll('[data-close-dialog]').forEach(btn => {
      btn.addEventListener('click', () => {
        const dlg = $(btn.getAttribute('data-close-dialog'));
        if (dlg && dlg.open) dlg.close();
      });
    });

    $('language').addEventListener('change', e => {
      langPref = e.target.value;
      saveLocal();
      applyTexts();
    });

    $('levelSelect').addEventListener('change', e => {
      level = Number(e.target.value);
      saveLocal();
      populateSelectors();
      if (evalActive) triggerEval();
    });

    $('localOrientSelect').addEventListener('change', e => {
      localOrient = e.target.value;
      if (localOrient === 'flip') flipped = (currentState().turn === 'w');
      else flipped = false;
      saveLocal();
      renderAll();
    });

    $('quickShareBtn').addEventListener('click', openShareDialog);
    $('help').addEventListener('click', () => $('helpDialog').showModal());
    $('copyFallbackClose').addEventListener('click', () => { $('copyFallbackRow').hidden = true; });
    $('errorDismissBtn').addEventListener('click', () => { $('errorBanner').hidden = true; errorShown = false; });
    $('errorResetBtn').addEventListener('click', () => {
      try { localStorage.removeItem(STORAGE_KEY); } catch {}
      langPref = 'auto';
      level = CFG.defaultLevel || 2;
      pieceStyle = 'kanji';
      localOrient = 'same';
      $('errorBanner').hidden = true;
      errorShown = false;
      startFreshGame('ai', 'b');
      applyTexts();
    });
    $('errorReloadBtn').addEventListener('click', () => {
      try { window.history.go(0); } catch { startFreshGame('ai', 'b'); }
    });

    // Global keyboard shortcuts: Esc (close non-modal popups / clear selection), ? (toggle help)
    document.addEventListener('keydown', e => {
      if (e.defaultPrevented) return;
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(e.target && e.target.isContentEditable);
      if (e.key === 'Escape') {
        if (document.querySelector('dialog[open]')) return;
        let handled = false;
        if (!$('copyFallbackRow').hidden) { $('copyFallbackRow').hidden = true; handled = true; }
        if (!$('pvpDrawResignBar').hidden) { $('pvpDrawResignBar').hidden = true; handled = true; }
        const toast = $('appToast');
        if (toast && toast.classList.contains('is-visible')) { hideToast(); handled = true; }
        if (selectedSq >= 0 || selectedHandPt > 0) {
          selectedSq = -1;
          selectedHandPt = 0;
          renderBoard();
          renderKomadai();
          handled = true;
        }
        if (handled) e.preventDefault();
        return;
      }
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key === '?') {
        e.preventDefault();
        const hd = $('helpDialog');
        if (hd) { if (hd.open) hd.close(); else hd.showModal(); }
      }
    });

    // Promotion modal
    $('promoDialog').addEventListener('close', () => { pendingPromo = null; });
    $('promoYesBtn').addEventListener('click', () => {
      $('promoDialog').close();
      if (pendingPromo && pendingPromo.pro) {
        const m = pendingPromo.pro;
        pendingPromo = null;
        selectedSq = -1;
        commitHumanMove(m);
      }
    });
    $('promoNoBtn').addEventListener('click', () => {
      $('promoDialog').close();
      if (pendingPromo && pendingPromo.unpro) {
        const m = pendingPromo.unpro;
        pendingPromo = null;
        selectedSq = -1;
        commitHumanMove(m);
      }
    });

    // Impasse declaration
    $('impasseBtn').addEventListener('click', () => {
      const next = E.declareImpasse(currentState());
      if (next) {
        states[viewPly] = next;
        saveLocal();
        renderAll();
      }
    });

    // Resume AI & Back to Study
    $('resumeAiBtn').addEventListener('click', () => {
      if (!isViewingLatest()) {
        states = states.slice(0, viewPly + 1);
        moves = moves.slice(0, viewPly);
      }
      humanSide = E.otherSide(currentState().turn);
      triggerAiMove();
    });
    $('backToStudyBtn').addEventListener('click', () => {
      if (studyReturnSnapshot) {
        const snap = studyReturnSnapshot;
        studyReturnSnapshot = null;
        enterStudyGame(snap.game);
        jumpToPly(snap.ply);
      }
    });

    // PlayBar controls
    $('undoBtn').addEventListener('click', () => {
      if (mode === 'online' && pvpSession) {
        pvpSession.send({ type: 'req_undo' });
        showToast(t('pvpWaitingConsent'), $('undoBtn'));
        return;
      }
      if (viewPly > 0) {
        const step = (mode === 'ai' && isViewingLatest() && currentState().turn === humanSide && viewPly >= 2) ? 2 : 1;
        jumpToPly(viewPly - step);
      }
    });
    $('redoBtn').addEventListener('click', () => {
      if (viewPly < states.length - 1) jumpToPly(viewPly + 1);
    });
    $('swapBtn').addEventListener('click', () => {
      flipped = !flipped;
      if (mode === 'ai') {
        humanSide = E.otherSide(humanSide);
        renderAll();
        if (!currentState().winner && currentState().turn !== humanSide && isViewingLatest()) {
          triggerAiMove();
        }
      } else {
        renderAll();
      }
    });

    $('evalBtn').addEventListener('click', () => {
      if (mode === 'study' && studyGuessMode) return;
      evalActive = !evalActive;
      if (!evalActive) {
        evalToken++;
        lastEval = null;
        renderAll();
      } else {
        renderStatusAndControls();
        triggerEval();
      }
    });
    $('evalSelfSelect').addEventListener('change', e => {
      evalProfile = e.target.value;
      if (evalActive) triggerEval();
    });
    $('evalOpponentSelect').addEventListener('change', e => {
      evalOppOverride = e.target.value;
      if (evalActive) triggerEval();
    });

    $('newGameQuickBtn').addEventListener('click', () => {
      const note = $('newGameOnlineNote');
      if (note) note.hidden = !(mode === 'online' || mode === 'spectate');
      $('newGameDialog').showModal();
    });
    $('menuBtn').addEventListener('click', () => $('menuDialog').showModal());

    // New Game dialog (preserve local 2P mode when already in local; otherwise start vs AI)
    $('newSenteBtn').addEventListener('click', () => {
      $('newGameDialog').close();
      startFreshGame(mode === 'local' ? 'local' : 'ai', 'b');
    });
    $('newGoteBtn').addEventListener('click', () => {
      $('newGameDialog').close();
      startFreshGame(mode === 'local' ? 'local' : 'ai', 'w');
    });

    // Menu dialog
    $('menuVsAiBtn').addEventListener('click', () => { $('menuDialog').close(); startFreshGame('ai', 'b'); });
    $('menuLocal2pBtn').addEventListener('click', () => { $('menuDialog').close(); startFreshGame('local', 'b'); });
    $('menuOnline2pBtn').addEventListener('click', () => { $('menuDialog').close(); $('pvpDialog').showModal(); });
    $('menuStudyBtn').addEventListener('click', () => {
      $('menuDialog').close();
      renderStudyDialogList();
      $('studyDialog').showModal();
    });
    $('menuSetupBtn').addEventListener('click', () => { $('menuDialog').close(); enterSetupMode(); });
    $('menuIoBtn').addEventListener('click', () => { $('menuDialog').close(); openIoDialog(); });
    $('pieceStyleSelect').addEventListener('change', e => {
      pieceStyle = e.target.value;
      saveLocal();
      renderAll();
    });

    // Study dialog & bar
    $('studySearchInput').addEventListener('input', renderStudyDialogList);
    $('studyCats').addEventListener('click', e => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      studyCategory = btn.getAttribute('data-cat');
      $('studyCats').querySelectorAll('[data-cat]').forEach(b => b.classList.toggle('active', b === btn));
      renderStudyDialogList();
    });
    $('studyFirstBtn').addEventListener('click', () => jumpToPly(0));
    $('studyPrevBtn').addEventListener('click', () => jumpToPly(viewPly - 1));
    $('studyNextBtn').addEventListener('click', () => jumpToPly(viewPly + 1));
    $('studyLastBtn').addEventListener('click', () => jumpToPly(states.length - 1));
    $('studyAutoBtn').addEventListener('click', () => {
      if (studyAutoTimer) {
        stopStudyAuto();
      } else {
        if (studyGuessMode) {
          studyGuessMode = false;
          clearStudyHint();
          restoreEvalAfterGuess();
        }
        studyAutoTimer = setInterval(() => {
          if (viewPly < states.length - 1) {
            viewPly++;
            clearStudyHint();
            renderAll();
          } else {
            stopStudyAuto();
            renderStatusAndControls();
          }
        }, 1200);
      }
      renderStatusAndControls();
    });
    $('studyGuessBtn').addEventListener('click', () => {
      if (!studyGuessMode) {
        stopStudyAuto();
        studyGuessMode = true;
        clearStudyHint();
        studyGuessStats = { pure: 0, wrong: 0, hinted: 0, hints: 0 };
        if (evalActive) {
          evalWasActiveBeforeGuess = true;
          evalActive = false;
          evalToken++;
          lastEval = null;
        }
        renderAll();
      } else {
        studyGuessMode = false;
        clearStudyHint();
        renderAll();
        restoreEvalAfterGuess();
      }
    });
    $('studyHintBtn').addEventListener('click', () => {
      if (mode !== 'study' || !studyGuessMode || !studyGame || viewPly >= studyGame.moves.length) return;
      if (studyGuessHintLevel < 2) {
        if (studyGuessHintLevel === 0 && !studyGuessHintUsedPly) {
          studyGuessHintUsedPly = true;
          studyGuessStats.hints++;
        }
        studyGuessHintLevel++;
        renderAll();
      }
    });
    $('studyPlayFromHereBtn').addEventListener('click', () => {
      stopStudyAuto();
      studyReturnSnapshot = { game: studyGame, ply: viewPly };
      studyGuessMode = false;
      clearStudyHint();
      const st = currentState();
      mode = 'ai';
      humanSide = st.turn;
      states = states.slice(0, viewPly + 1);
      moves = moves.slice(0, viewPly);
      renderAll();
      restoreEvalAfterGuess();
    });
    $('studyPickBtn').addEventListener('click', () => { renderStudyDialogList(); $('studyDialog').showModal(); });
    $('studyExitBtn').addEventListener('click', () => {
      stopStudyAuto();
      studyGame = null;
      studyReturnSnapshot = null;
      const shouldRestore = evalWasActiveBeforeGuess;
      resetStudyGuessSession();
      startFreshGame('ai', 'b');
      if (shouldRestore) {
        evalActive = true;
        renderAll();
        triggerEval();
      }
    });

    // Setup bar
    $('setupTurnBtn').addEventListener('click', () => {
      setupTurn = E.otherSide(setupTurn);
      renderStatusAndControls();
    });
    $('setupFlipToolBtn').addEventListener('click', () => {
      setupTool = (setupTool === 'flip') ? 'place' : 'flip';
      renderSetupTrays();
      renderStatusAndControls();
    });
    $('setupEraseToolBtn').addEventListener('click', () => {
      setupTool = (setupTool === 'erase') ? 'place' : 'erase';
      renderSetupTrays();
      renderStatusAndControls();
    });
    $('setupShareBtn').addEventListener('click', openShareDialog);
    $('setupClearBtn').addEventListener('click', () => {
      setupBoard = new Int8Array(81);
      setupHands = { b: new Int8Array(8), w: new Int8Array(8) };
      setupBoard[4] = -E.KING;  // 5a
      setupBoard[76] = E.KING;  // 5i
      renderAll();
    });
    $('setupResetBtn').addEventListener('click', () => {
      const init = E.createInitialState();
      setupBoard = new Int8Array(init.board);
      setupHands = { b: new Int8Array(8), w: new Int8Array(8) };
      setupTurn = 'b';
      renderAll();
    });
    $('setupStartBtn').addEventListener('click', e => finishSetupAndPlay(e.currentTarget));
    $('setupCancelBtn').addEventListener('click', () => { mode = 'ai'; renderAll(); });

    // I/O dialog
    $('ioCopySfenBtn').addEventListener('click', e => copyText(E.toSfen(currentState()), e.currentTarget));
    $('ioCopyKifBtn').addEventListener('click', e => copyText(E.exportKif(initialSfen, moves.slice(0, viewPly)), e.currentTarget));
    $('ioCopyCsaBtn').addEventListener('click', e => copyText(E.exportCsa(initialSfen, moves.slice(0, viewPly)), e.currentTarget));
    $('ioDownloadBtn').addEventListener('click', () => {
      const content = E.exportKif(initialSfen, moves.slice(0, viewPly));
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.setAttribute('href', url);
      a.setAttribute('download', `${CFG.downloadPrefix}-record.txt`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    $('ioImportBtn').addEventListener('click', e => {
      const res = E.parseRecord($('ioImportArea').value);
      if (!res.ok) {
        $('ioImportStatus').textContent = t('ioImportErr');
        return;
      }
      closePvpIfOpen();
      stopStudyAuto();
      resetStudyGuessSession();
      evalWasActiveBeforeGuess = false;
      mode = 'ai';
      loadFromSfenAndUsi(res.initialSfen, res.moves.map(m => E.moveToUsi(m)));
      saveLocal();
      renderAll();
      $('ioDialog').close();
      showToast(t('ioImportOk', { n: res.moves.length }), e.currentTarget);
    });

    // Share dialog (explicit split: current position/room vs clean App home URL)
    $('sharePositionBtn').addEventListener('click', e => shareCurrentPosition(e.currentTarget));
    $('shareNativeBtn').addEventListener('click', e => shareCleanApp(e.currentTarget));
    $('shareCopyLinkBtn').addEventListener('click', e => copyText($('shareUrlLabel').textContent, e.currentTarget));
    $('shareCopySfenBtn').addEventListener('click', e => {
      const st = mode === 'setup' ? { board: setupBoard, hands: setupHands, turn: setupTurn, moveNumber: 1 } : currentState();
      copyText(E.toSfen(st), e.currentTarget);
    });
    $('shareCopyKifBtn').addEventListener('click', e => copyText(E.exportKif(initialSfen, moves.slice(0, viewPly)), e.currentTarget));
    $('shareRoomInviteBtn').addEventListener('click', e => copyText(buildShareUrl({ room: pvpRoomCode }), e.currentTarget));
    $('shareRoomSpectateBtn').addEventListener('click', e => copyText(buildShareUrl({ spectate: pvpRoomCode }), e.currentTarget));

    // P2P dialog & banners
    $('pvpActionsBtn').addEventListener('click', () => {
      const bar = $('pvpDrawResignBar');
      if (bar) bar.hidden = !bar.hidden;
    });
    $('pvpBarDrawBtn').addEventListener('click', e => {
      $('pvpDrawResignBar').hidden = true;
      if (mode === 'online' && pvpSession && pvpSession.isConnected() && !currentState().winner) {
        pvpSession.send({ type: 'req_draw' });
        showToast(t('pvpWaitingConsent'), e.currentTarget);
      }
    });
    let resignConfirmTimer = null;
    let resignArmed = false;
    $('pvpBarResignBtn').addEventListener('click', e => {
      const btn = e.currentTarget;
      const st = currentState();
      if (mode !== 'online' || !pvpSession || st.winner) return;
      if (!resignArmed) {
        resignArmed = true;
        showToast(t('pvpResignConfirm'), btn);
        clearTimeout(resignConfirmTimer);
        resignConfirmTimer = setTimeout(() => { resignArmed = false; resignConfirmTimer = null; }, 3000);
        return;
      }
      clearTimeout(resignConfirmTimer);
      resignArmed = false;
      $('pvpDrawResignBar').hidden = true;
      pvpSession.send({ type: 'resign' });
      st.winner = E.otherSide(pvpMySide);
      st.reason = 'resign';
      broadcastSpectatorState();
      renderAll();
    });
    $('pvpBarCancelBtn').addEventListener('click', () => {
      $('pvpDrawResignBar').hidden = true;
    });
    $('pvpRulesBtn').addEventListener('click', () => {
      $('ruleUndoSelect').value = pvpRules.undo;
      $('ruleAssistSelect').value = pvpRules.assist;
      $('ruleAssistCapSelect').value = String(pvpRules.assistCap);
      $('pvpDialog').showModal();
    });
    $('pvpCreateBtn').addEventListener('click', () => startPvpSession('host', BoardPvP.generateRoomCode()));
    $('pvpJoinBtn').addEventListener('click', () => startPvpSession('guest', $('pvpJoinInput').value));
    $('pvpSpectateBtn').addEventListener('click', () => startPvpSession('spectator', $('pvpJoinInput').value));
    $('pvpCopyInviteBtn').addEventListener('click', e => copyText(buildShareUrl({ room: pvpRoomCode }), e.currentTarget));
    $('pvpCopySpectateBtn').addEventListener('click', e => copyText(buildShareUrl({ spectate: pvpRoomCode }), e.currentTarget));
    $('pvpLeaveBtn').addEventListener('click', () => {
      closePvpIfOpen();
      mode = 'ai';
      renderAll();
    });
    $('pvpApplyRulesBtn').addEventListener('click', () => {
      const nextRules = BoardPvP.normalizeRules({
        undo: $('ruleUndoSelect').value,
        assist: $('ruleAssistSelect').value,
        assistCap: Number($('ruleAssistCapSelect').value)
      });
      if (mode === 'online' && pvpSession && pvpSession.isConnected()) {
        pvpWaitingConsent = true;
        $('pvpRulesNote').textContent = t('pvpWaitingConsent');
        pvpSession.send({ type: 'req_rules', rules: nextRules });
      } else {
        pvpRules = nextRules;
        $('pvpDialog').close();
        renderAll();
      }
    });
    $('pvpAcceptBtn').addEventListener('click', () => {
      $('pvpConsentBanner').hidden = true;
      if (!pvpPendingRequest || !pvpSession) return;
      const req = pvpPendingRequest;
      pvpPendingRequest = null;
      pvpSession.send({ type: 'resp_consent', reqType: req.type, accepted: true, rules: req.rules });
      if (req.type === 'req_undo' && states.length > 1) {
        states.pop(); moves.pop(); viewPly = states.length - 1;
      } else if (req.type === 'req_draw') {
        currentState().winner = 'draw'; currentState().reason = 'agreement';
      } else if (req.type === 'req_rules' && req.rules) {
        pvpRules = BoardPvP.normalizeRules(req.rules);
      }
      broadcastSpectatorState();
      renderAll();
    });
    // Pointer Drag & Drop dual mode on Shogi board (touch lifts piece 30px above finger)
    const svg = $('boardSvg');
    if (svg) {
      let drag = null;
      const toSvgPt = (cx, cy) => {
        const r = svg.getBoundingClientRect();
        if (!r.width || !r.height) return { x: -1, y: -1 };
        return { x: ((cx - r.left) / r.width) * 460, y: ((cy - r.top) / r.height) * 500 };
      };
      const ptToSq = pt => {
        const dc = Math.floor((pt.x - BOARD_X) / CELL_W);
        const dr = Math.floor((pt.y - BOARD_Y) / CELL_H);
        if (dc < 0 || dc >= 9 || dr < 0 || dr >= 9) return -1;
        return displayRCToSq(dr, dc);
      };
      svg.addEventListener('pointerdown', ev => {
        if (ev.button !== undefined && ev.button !== 0) return;
        if (mode === 'setup' || pendingPromo) return;
        const st = currentState();
        if (st.winner || !canHumanControl(st.turn)) return;
        const sq = ptToSq(toSvgPt(ev.clientX, ev.clientY));
        if (sq < 0) return;
        const p = st.board[sq];
        if (!p || E.pieceSide(p) !== st.turn) return;
        drag = { id: ev.pointerId, type: ev.pointerType || 'mouse', fromSq: sq, piece: p, sx: ev.clientX, sy: ev.clientY, active: false, ghost: null };
      });
      svg.addEventListener('pointermove', ev => {
        if (!drag || ev.pointerId !== drag.id) return;
        if (!drag.active && Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) >= 8) {
          drag.active = true;
          selectedSq = drag.fromSq;
          selectedHandPt = 0;
          renderBoard();
          const g = svgEl('g', { 'pointer-events': 'none', opacity: '0.94' });
          g.appendChild(svgEl('polygon', { points: '0,-21 17,-11 19,19 -19,19 -17,-11', fill: '#f6ebd1', stroke: '#8c6c39', 'stroke-width': 1.5 }));
          const txt = svgEl('text', { x: 0, y: 6, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700, fill: E.isPromoted(drag.piece) ? '#b52b27' : '#2c2a26' });
          txt.textContent = pieceLabel(drag.piece);
          g.appendChild(txt);
          svg.appendChild(g);
          drag.ghost = g;
          try { svg.setPointerCapture(ev.pointerId); } catch {}
        }
        if (drag.active && drag.ghost) {
          const pt = toSvgPt(ev.clientX, ev.clientY);
          const lift = drag.type === 'touch' ? 30 : 0;
          drag.ghost.setAttribute('transform', `translate(${pt.x}, ${pt.y - lift}) scale(1.15)`);
        }
      });
      const finishDrag = ev => {
        if (!drag || ev.pointerId !== drag.id) return;
        const d = drag;
        drag = null;
        if (!d.active) return;
        if (d.ghost && d.ghost.parentNode) d.ghost.remove();
        try { svg.releasePointerCapture(ev.pointerId); } catch {}
        suppressClickOnce = true;
        const pt = toSvgPt(ev.clientX, ev.clientY);
        const lift = d.type === 'touch' ? 30 : 0;
        const toSq = ptToSq({ x: pt.x, y: pt.y - lift });
        if (toSq >= 0 && toSq !== d.fromSq) {
          const matching = legalMovesCache.filter(m => !m.drop && m.from === d.fromSq && m.to === toSq);
          if (matching.length === 1) { selectedSq = -1; commitHumanMove(matching[0]); return; }
          if (matching.length === 2) {
            pendingPromo = { pro: matching.find(m => m.promote), unpro: matching.find(m => !m.promote) };
            updatePromoDialogLabels(pendingPromo.pro);
            $('promoDialog').showModal();
            return;
          }
        }
        renderBoard();
      };
      svg.addEventListener('pointerup', finishDrag);
      svg.addEventListener('pointercancel', finishDrag);
    }

    // R163 eye-care theme swatches + custom color picker + post-game review
    for (const sw of document.querySelectorAll('.bg-swatch')) {
      sw.addEventListener('click', () => {
        const k = sw.dataset.bgTheme;
        if (k && Object.hasOwn(BG_PRESETS, k)) {
          bgTheme = k;
          saveLocal();
          applyBgTheme(bgTheme, bgCustom);
        }
      });
    }
    const bgPicker = $('bgColorPicker');
    if (bgPicker) {
      bgPicker.addEventListener('input', () => {
        const v = bgPicker.value;
        if (/^#[0-9a-f]{6}$/i.test(v)) {
          bgTheme = 'custom';
          bgCustom = v;
          saveLocal();
          applyBgTheme('custom', v);
        }
      });
    }
    if ($('reviewMistakesBtn')) $('reviewMistakesBtn').addEventListener('click', runPostgameReview);
    if ($('reviewCloseBtn')) {
      $('reviewCloseBtn').addEventListener('click', () => {
        if ($('reviewResults')) $('reviewResults').hidden = true;
        $('reviewCloseBtn').hidden = true;
      });
    }
    window.addEventListener('resize', syncEvalBar);

    $('pvpDeclineBtn').addEventListener('click', () => {
      $('pvpConsentBanner').hidden = true;
      if (pvpPendingRequest && pvpSession) {
        pvpSession.send({ type: 'resp_consent', reqType: pvpPendingRequest.type, accepted: false });
      }
      pvpPendingRequest = null;
    });
  }

  function startFreshGame(newMode, side = 'b') {
    stopStudyAuto();
    closePvpIfOpen();
    cancelAiMove();
    evalActive = false;
    evalWasActiveBeforeGuess = false;
    resetStudyGuessSession();
    lastEval = null;
    studyReturnSnapshot = null;
    mode = newMode;
    humanSide = side;
    flipped = (newMode === 'ai' && side === 'w') || (newMode === 'local' && localOrient === 'same' && side === 'w');
    loadFromSfenAndUsi(E.INITIAL_SFEN, []);
    selectedSq = -1;
    selectedHandPt = 0;
    saveLocal();
    renderAll();
    if (mode === 'ai' && currentState().turn !== humanSide) {
      triggerAiMove();
    }
  }

  // Expose update safety check for installed PWA manual reload
  window.shogiCanApplyUpdate = () => mode !== 'setup' && (moves.length === 0 || Boolean(currentState().winner));

  // Boot
  function init() {
    loadLocal();
    applyBgTheme(bgTheme, bgCustom);
    bindEvents();

    // Handle URL parameters (?sfen=..., ?room=..., ?spectate=..., ?study=...&challenge=1)
    const params = new URLSearchParams(location.search);
    const sfenParam = params.get('sfen');
    const roomParam = params.get('room');
    const spectateParam = params.get('spectate');
    const studyParam = params.get('study');

    applyTexts();

    if (roomParam) {
      startPvpSession('guest', roomParam);
    } else if (spectateParam) {
      startPvpSession('spectator', spectateParam);
    } else if (studyParam) {
      const g = C.GAMES.find(x => x.id === studyParam);
      if (g) {
        enterStudyGame(g);
        const p = Math.max(0, Math.min(g.moves.length, Number(params.get('ply')) || 0));
        viewPly = p;
        if (params.get('challenge') === '1') {
          studyGuessMode = true;
          if (evalActive) { evalWasActiveBeforeGuess = true; evalActive = false; }
        }
        renderAll();
      }
    } else if (sfenParam) {
      if (loadFromSfenAndUsi(sfenParam, [])) {
        mode = 'ai';
        humanSide = currentState().turn;
        flipped = (humanSide === 'w');
        renderAll();
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
