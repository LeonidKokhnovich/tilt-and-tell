(() => {
  'use strict';
  const CATS = window.TILT_CATEGORIES || [];
  const $ = (id) => document.getElementById(id);
  const store = {
    get(k, d) { try { const v = localStorage.getItem('tt:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('tt:' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  const nf = new Intl.NumberFormat();
  const HUES = ['#2449D8', '#0B7A70', '#B3245C', '#5B3FD0', '#C2410C', '#0E6BA8'];
  const hueOf = (c) => HUES[CATS.indexOf(c) % HUES.length];
  const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function replay(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  const cap = (w) => w ? w.charAt(0).toLocaleUpperCase() + w.slice(1) : w;
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  // ---------- settings ----------
  const settings = {
    len: store.get('len', 60),
    tilt: store.get('tilt', true),
    sound: store.get('sound', true),
    buzz: store.get('buzz', true),
    seenRules: store.get('seenRules', false)
  };

  // ---------- navigation ----------
  const SCREENS = ['home', 'setup', 'howto', 'motion', 'settings', 'game', 'results'];
  let current = 'home';
  function show(name, push = true) {
    if (current === 'game' && name !== 'game') stopRound();
    SCREENS.forEach((s) => { $('screen-' + s).hidden = s !== name; });
    current = name;
    if (name !== 'game') replay($('screen-' + name), 'enter');
    document.querySelector('meta[name="theme-color"]').content = name === 'game' ? '#15171C' : '#F6F6F3';
    if (push) history.pushState({ screen: name }, '');
    const h = $('screen-' + name).querySelector('h1');
    if (h && name !== 'game') { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    const sc = $('screen-' + name).querySelector('.scroll');
    if (sc) sc.scrollTop = 0;
  }
  history.replaceState({ screen: 'home' }, '');
  window.addEventListener('popstate', (e) => {
    const target = (e.state && e.state.screen) || 'home';
    show(target === 'game' ? 'setup' : target, false);
  });
  document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => show(b.dataset.go)));

  let toastTimer;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  }

  // ---------- home ----------
  const total = CATS.reduce((n, c) => n + c.words.length, 0);
  $('home-sub').textContent = `${CATS.length} categories, ${nf.format(total)} words`;
  let firstGrid = true;
  function renderGrid(q) {
    const grid = $('cat-grid'); grid.textContent = '';
    grid.classList.toggle('stagger', firstGrid); firstGrid = false;
    const query = q.trim().toLowerCase();
    const list = CATS.filter((c) => !query || c.name.toLowerCase().includes(query));
    list.forEach((c) => {
      const b = document.createElement('button');
      b.className = 'tile'; b.setAttribute('role', 'listitem');
      b.style.setProperty('--hue', hueOf(c)); b.style.setProperty('--i', String(Math.min(grid.children.length, 14)));
      b.innerHTML = '<span class="badge" aria-hidden="true"></span><span class="tile-name"></span><span class="tile-count"></span>';
      b.querySelector('.badge').textContent = c.name.replace(/[^A-Za-z]/g, '').slice(0, 1);
      b.querySelector('.tile-name').textContent = c.name;
      b.querySelector('.tile-count').textContent = `${nf.format(c.words.length)} words`;
      b.addEventListener('click', () => openSetup(c));
      grid.appendChild(b);
    });
    $('search-empty').hidden = list.length > 0;
    if (!list.length) $('search-empty-title').textContent = `No categories match "${q.trim()}"`;
  }
  $('search').addEventListener('input', (e) => renderGrid(e.target.value));
  $('clear-search').addEventListener('click', () => { $('search').value = ''; renderGrid(''); $('search').focus(); });
  $('random-cat').addEventListener('click', () => openSetup(CATS[Math.floor(Math.random() * CATS.length)]));
  $('open-settings').addEventListener('click', () => { syncSettings(); show('settings'); });
  function updateOnline() { $('offline-banner').hidden = navigator.onLine; }
  window.addEventListener('online', updateOnline); window.addEventListener('offline', updateOnline); updateOnline();

  // ---------- setup ----------
  let cat = null;
  function lengthLabel(s) { return s === 120 ? '2-minute' : `${s}-second`; }
  function openSetup(c) {
    cat = c;
    document.documentElement.style.setProperty('--cat', hueOf(c));
    $('setup-title').textContent = c.name;
    const top = c.words.slice(0, 80);
    const pick = [];
    while (pick.length < 4 && top.length) pick.push(top.splice(Math.floor(Math.random() * top.length), 1)[0]);
    $('setup-sub').textContent = `${nf.format(c.words.length)} words, from the very easy to the tricky.`;
    const chips = $('sample-words'); chips.textContent = '';
    pick.forEach((w) => { const s = document.createElement('span'); s.className = 'chip'; s.textContent = cap(w); chips.appendChild(s); });
    syncSetup();
    show('setup');
  }
  function syncSetup() {
    document.querySelectorAll('#length-seg button').forEach((b, i) => { const on = +b.dataset.len === settings.len; b.setAttribute('aria-pressed', String(on)); if (on) $('length-seg').style.setProperty('--sel', String(i)); });
    $('tilt-toggle').checked = settings.tilt;
    $('start-round').textContent = `Start a ${lengthLabel(settings.len)} round`;
  }
  document.querySelectorAll('#length-seg button').forEach((b) => b.addEventListener('click', () => {
    settings.len = +b.dataset.len; store.set('len', settings.len); syncSetup();
  }));
  $('tilt-toggle').addEventListener('change', (e) => { settings.tilt = e.target.checked; store.set('tilt', settings.tilt); });
  $('start-round').addEventListener('click', () => {
    unlockAudio();
    if (settings.tilt && !settings.seenRules) { $('howto-sub').textContent = `${cat.name}, ${settings.len === 120 ? '2 minutes' : settings.len + ' seconds'}`; show('howto'); return; }
    begin(settings.tilt ? 'tilt' : 'tap');
  });
  $('howto-tilt').addEventListener('click', () => { unlockAudio(); settings.seenRules = true; store.set('seenRules', true); begin('tilt'); });
  $('howto-tap').addEventListener('click', () => { unlockAudio(); settings.seenRules = true; store.set('seenRules', true); begin('tap'); });
  $('motion-taps').addEventListener('click', () => { unlockAudio(); begin('tap'); });

  // ---------- settings screen ----------
  function syncSettings() {
    $('sound-toggle').checked = settings.sound; $('buzz-toggle').checked = settings.buzz;
    if (!('vibrate' in navigator)) { $('buzz-note').textContent = "This browser can't vibrate the phone"; $('buzz-toggle').disabled = true; }
    $('settings-msg').textContent = '';
  }
  $('sound-toggle').addEventListener('change', (e) => { settings.sound = e.target.checked; store.set('sound', settings.sound); });
  $('buzz-toggle').addEventListener('change', (e) => { settings.buzz = e.target.checked; store.set('buzz', settings.buzz); });
  $('show-rules').addEventListener('click', () => { settings.seenRules = false; store.set('seenRules', false); $('settings-msg').textContent = 'The rules will show before your next tilt round.'; });
  $('reset-seen').addEventListener('click', () => { CATS.forEach((c) => store.set('seen:' + c.id, [])); $('settings-msg').textContent = 'Done. Every word can come up again.'; });

  // ---------- sound and vibration ----------
  let ac = null;
  function unlockAudio() {
    try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; }
  }
  function tone(freq, dur, when = 0, type = 'sine', vol = 0.25) {
    if (!settings.sound || !ac) return;
    const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  const sfx = {
    got() { tone(660, 0.12); tone(990, 0.18, 0.1); buzz(60); },
    pass() { tone(330, 0.2, 0, 'triangle'); buzz([30, 40, 30]); },
    tick() { tone(1200, 0.05, 0, 'square', 0.08); },
    go() { tone(880, 0.25); },
    count() { tone(520, 0.1); },
    end() { tone(440, 0.25, 0, 'sawtooth', 0.15); tone(330, 0.5, 0.22, 'sawtooth', 0.15); buzz([200, 80, 200]); }
  };
  function buzz(p) { if (settings.buzz && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) { /* ignore */ } } }

  // ---------- motion ----------
  // Angles in degrees. "a" is how far the screen faces up (+) or down (-) from upright, from -90 to 90.
  // It comes from the screen's normal: sin(a) = cos(beta) * cos(gamma), which holds in portrait and in
  // both landscape directions, on iOS and Android.
  const TILT = { trigger: 35, neutral: 15, hold: 2, baseMax: 25, guardMs: 400, rearmHintMs: 1500 };
  let motionSeen = false, motionListening = false;
  let ang = null, base = 0, armed = false, overDir = 0, overCount = 0, disarmedAt = 0;
  let xUp = 0, sideCount = 0, sideSign = 0, lastEvt = 0;
  const calib = [];
  function onOrient(e) {
    if (e.beta === null || e.gamma === null || e.beta === undefined) return;
    motionSeen = true;
    const now = performance.now();
    const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
    const v = Math.max(-1, Math.min(1, Math.cos(b) * Math.cos(g)));
    const raw = Math.asin(v) * 180 / Math.PI;
    // Light smoothing; frame-rate aware so slow sensors are not over-smoothed.
    const dt = lastEvt ? Math.min(200, now - lastEvt) : 16; lastEvt = now;
    const k = 1 - Math.exp(-dt / 22);
    ang = ang === null ? raw : ang + (raw - ang) * k;
    xUp = -Math.cos(b) * Math.sin(g); // how much the phone's long edge points up (phone held sideways)
    if (round.phase === 'ready') { calib.push({ t: now, a: ang }); while (calib.length && now - calib[0].t > 1500) calib.shift(); }
    autoRotate();
    handleTilt(now);
  }
  function listenMotion() { if (!motionListening) { window.addEventListener('deviceorientation', onOrient); motionListening = true; } }
  function unlistenMotion() { if (motionListening) { window.removeEventListener('deviceorientation', onOrient); motionListening = false; } }
  async function askMotion() {
    if (typeof DeviceOrientationEvent === 'undefined') return 'none';
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      try { return (await DeviceOrientationEvent.requestPermission()) === 'granted' ? 'granted' : 'denied'; } catch (e) { return 'denied'; }
    }
    return 'granted';
  }
  function calibrate() {
    // Median of the last ~1.5 s of the countdown: how this player naturally holds the phone.
    const xs = calib.map((c) => c.a).sort((p, q) => p - q);
    const med = xs.length ? xs[Math.floor(xs.length / 2)] : 0;
    base = Math.max(-TILT.baseMax, Math.min(TILT.baseMax, med));
    armed = true; overDir = 0; overCount = 0;
  }
  function setRearmHint(on) { $('rearm-hint').hidden = !on; $('tilt-hints').hidden = on || round.mode !== 'tilt'; }
  function handleTilt(now) {
    if (round.mode !== 'tilt' || round.phase !== 'play' || ang === null) return;
    const rel = ang - base;
    if (Math.abs(rel) < TILT.neutral) {
      if (!armed) setRearmHint(false);
      armed = true; overDir = 0; overCount = 0; return;
    }
    if (!armed) { if (now - disarmedAt > TILT.rearmHintMs) setRearmHint(true); return; }
    if (now - round.shownAt < TILT.guardMs) return;
    const dir = rel <= -TILT.trigger ? 1 : rel >= TILT.trigger ? -1 : 0; // 1 = down (got it), -1 = up (pass)
    if (!dir) { overDir = 0; overCount = 0; return; }
    if (dir === overDir) overCount += 1; else { overDir = dir; overCount = 1; }
    if (overCount >= TILT.hold) { armed = false; disarmedAt = now; overDir = 0; overCount = 0; answer(dir === 1); }
  }
  // With rotation lock on, the page stays portrait while the phone is sideways. Turn the game for the player.
  function autoRotate() {
    if (current !== 'game' || window.innerWidth >= window.innerHeight) { sideCount = 0; return; }
    const s = xUp > 0.75 ? 1 : xUp < -0.75 ? -1 : 0;
    if (s && s === sideSign) sideCount += 1; else { sideSign = s; sideCount = s ? 1 : 0; }
    const want = sideSign > 0 ? 'rot90' : 'rotm90';
    if (sideCount >= 20 && forced !== want) {
      forced = want; applyRotation();
      if (round.phase === 'wait-side') startCountdown(); else if (round.phase === 'play') requestAnimationFrame(fitWord);
    }
  }

  // ---------- screen helpers ----------
  let wakeLock = null;
  async function keepAwake() { try { if ('wakeLock' in navigator) { wakeLock = await navigator.wakeLock.request('screen'); } } catch (e) { wakeLock = null; } }
  function releaseAwake() { try { if (wakeLock) wakeLock.release(); } catch (e) { /* ignore */ } wakeLock = null; }
  function tryLandscape() {
    if (isIOS) return;
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) {
      el.requestFullscreen({ navigationUI: 'hide' }).then(() => {
        if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
      }).catch(() => {});
    }
  }
  function leaveFullscreen() {
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* ignore */ }
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  }
  let forced = null; // 'rot90' | 'rotm90' | null
  const isLandscape = () => forced !== null || window.innerWidth > window.innerHeight;

  // ---------- round ----------
  const round = { phase: 'idle', mode: 'tilt', words: [], idx: -1, results: [], endAt: 0, remaining: 0, timer: null, shownAt: 0, pool: [], lastTick: -1, countTimer: null };
  const layers = ['ready', 'play', 'flash', 'paused', 'timeup', 'sideways'];
  function layer(name) { layers.forEach((l) => { $('layer-' + l).hidden = l !== name; }); }

  function buildPool() {
    let seen = store.get('seen:' + cat.id, []);
    let pool = []; const s = new Set(seen);
    for (let i = 0; i < cat.words.length; i++) if (!s.has(i)) pool.push(i);
    if (pool.length < 60) { seen = []; store.set('seen:' + cat.id, []); pool = cat.words.map((_, i) => i); }
    round.pool = pool;
  }
  function nextWordIndex() {
    // Lean toward better-known words (lists are ordered best known first).
    const p = round.pool; if (!p.length) buildPool();
    const k = Math.floor(Math.pow(Math.random(), 1.8) * round.pool.length);
    const i = round.pool.splice(k, 1)[0];
    const seen = store.get('seen:' + cat.id, []); seen.push(i); if (seen.length > 700) seen.splice(0, seen.length - 700);
    store.set('seen:' + cat.id, seen);
    return i;
  }

  async function begin(mode) {
    round.mode = mode;
    if (mode === 'tilt') {
      const res = await askMotion();
      if (res !== 'granted') {
        $('motion-reason').textContent = res === 'none' ? "This browser doesn't share motion data, so you can play with taps: tap the right side if you got it, the left side to pass." : 'You can play with taps: tap the right side if you got it, the left side to pass.';
        show('motion'); return;
      }
      motionSeen = false; ang = null; lastEvt = 0; listenMotion();
    }
    tryLandscape(); keepAwake();
    round.results = []; round.idx = -1; round.pending = false; round.remaining = settings.len * 1000; round.lastTick = -1;
    buildPool();
    $('ready-label').textContent = `${cat.name}, ${settings.len === 120 ? '2 minutes' : settings.len + ' seconds'}`;
    $('play-cat').textContent = cat.name;
    $('tilt-hints').hidden = mode !== 'tilt'; $('rearm-hint').hidden = true;
    $('tap-zones').hidden = mode !== 'tap';
    $('layer-play').classList.toggle('tapmode', mode === 'tap');
    $('timebar').setAttribute('aria-valuemax', String(settings.len));
    forced = null; applyRotation();
    $('screen-game').style.setProperty('--cat', hueOf(cat));
    show('game');
    round.phase = 'ready';
    startCountdown();
  }

  function startCountdown() {
    clearInterval(round.countTimer);
    if (!isLandscape()) { round.phase = 'wait-side'; layer('sideways'); return; }
    round.phase = 'ready'; layer('ready');
    let n = 3; $('count').textContent = n; sfx.count(); replay($('count-wrap'), 'beat');
    $('ready-hint').textContent = round.mode === 'tilt' ? 'Phone on your forehead, screen out' : 'Phone on your forehead, screen out. Friends tap to answer.';
    calib.length = 0;
    round.countTimer = setInterval(() => {
      n -= 1;
      if (n > 0) { $('count').textContent = n; sfx.count(); replay($('count-wrap'), 'beat'); return; }
      clearInterval(round.countTimer);
      if (round.mode === 'tilt') {
        if (!motionSeen) { round.mode = 'tap'; $('tilt-hints').hidden = true; $('tap-zones').hidden = false; $('layer-play').classList.add('tapmode'); toast("No motion detected on this phone, so you're playing with taps."); unlistenMotion(); }
        else calibrate();
      }
      sfx.go(); startPlay();
    }, 1000);
  }

  function startPlay() {
    round.phase = 'play'; layer('play');
    round.endAt = performance.now() + round.remaining;
    clearInterval(round.timer); round.timer = setInterval(tick, 200);
    if (!round.pending) showWord(); else fitWord();
    tick();
  }

  function showWord() {
    round.idx = nextWordIndex(); round.pending = true;
    const w = cap(cat.words[round.idx]);
    $('word').textContent = w;
    round.shownAt = performance.now();
    fitWord();
    replay($('word'), 'word-in');
  }
  function fitWord() {
    const el = $('word'), box = $('word-box');
    const eb = $('play-cat').offsetHeight + 12;
    const maxW = box.clientWidth - 16, maxH = box.clientHeight - eb - (round.mode === 'tap' ? 40 : 0);
    const single = !/\s/.test(el.textContent);
    el.style.whiteSpace = single ? 'nowrap' : 'normal';
    let size = Math.min(maxH * 0.62, 150);
    el.style.fontSize = size + 'px';
    let guard = 60;
    while (guard-- > 0 && size > 22 && (el.scrollWidth > maxW || el.offsetHeight > maxH)) { size -= 4; el.style.fontSize = size + 'px'; }
    if (single && el.scrollWidth > maxW) el.style.whiteSpace = 'normal';
  }

  function updateScore() {
    const got = round.results.filter((r) => r.got).length, passed = round.results.length - got;
    $('score-line').textContent = `Got ${got} · Passed ${passed}`;
    return { got, passed };
  }

  function answer(got) {
    if (round.phase !== 'play') return;
    const w = cap(cat.words[round.idx]); round.pending = false;
    round.results.push({ word: w, got });
    const { got: g, passed } = updateScore();
    round.phase = 'flash';
    const f = $('layer-flash');
    f.className = 'layer flash ' + (got ? 'got' : 'pass');
    replay(f, 'reveal');
    $('flash-icon').innerHTML = got
      ? '<svg aria-hidden="true" width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path class="draw" pathLength="1" d="m5 12 5 5L20 7"/></svg>'
      : '<svg aria-hidden="true" width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><g class="rise"><path d="M12 19V6"/><path d="m6 12 6-6 6 6"/></g></svg>';
    $('flash-head').textContent = got ? 'Got it' : 'Pass';
    $('flash-sub').textContent = got ? `${w} · ${g} so far` : `${w} · ${passed} passed`;
    layer('flash');
    got ? sfx.got() : sfx.pass();
    setTimeout(() => {
      if (round.phase !== 'flash') return;
      if (performance.now() >= round.endAt) { timeUp(); return; }
      round.phase = 'play'; layer('play'); showWord();
    }, 750);
  }

  function tick() {
    const left = Math.max(0, round.endAt - performance.now());
    if (round.phase === 'play' || round.phase === 'flash') round.remaining = left;
    const secs = Math.ceil(left / 1000);
    const t = $('time');
    t.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    t.classList.toggle('final', secs <= 10);
    $('timefill').style.transform = `scaleX(${left / (settings.len * 1000)})`;
    $('timebar').setAttribute('aria-valuenow', String(secs));
    if (secs <= 10 && secs > 0 && secs !== round.lastTick && round.phase === 'play') { round.lastTick = secs; sfx.tick(); replay(t, 'beat'); }
    $('timebar').classList.toggle('final', secs <= 10);
    if (left <= 0 && round.phase === 'play') timeUp();
  }

  function timeUp() {
    clearInterval(round.timer);
    round.phase = 'timeup'; layer('timeup'); sfx.end();
    setTimeout(() => { if (round.phase === 'timeup') finish(); }, 1600);
  }

  function pause() {
    if (round.phase !== 'play' && round.phase !== 'flash' && round.phase !== 'ready') return;
    if (round.phase === 'ready') { clearInterval(round.countTimer); }
    else { round.remaining = Math.max(0, round.endAt - performance.now()); clearInterval(round.timer); }
    const secs = Math.ceil(round.remaining / 1000); const { got, passed } = updateScore();
    $('paused-line').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} left. Got ${got}, passed ${passed}.`;
    round.wasCounting = round.phase === 'ready';
    round.phase = 'paused'; layer('paused');
  }
  function resume() {
    if (round.phase !== 'paused') return;
    keepAwake();
    if (round.wasCounting || !isLandscape()) startCountdown();
    else { armed = false; disarmedAt = performance.now(); round.phase = 'play'; startPlay(); }
  }
  $('pause').addEventListener('click', pause);
  $('resume').addEventListener('click', () => { unlockAudio(); resume(); });
  $('end-round').addEventListener('click', finish);
  $('cancel-round').addEventListener('click', () => show('setup'));
  $('tap-got').addEventListener('click', () => answer(true));
  $('tap-pass').addEventListener('click', () => answer(false));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (current === 'game') pause(); }
    else if (current === 'game' && round.phase === 'paused') keepAwake();
  });

  // rotation handling
  function applyRotation() {
    const s = $('stage'); s.classList.remove('rot90', 'rotm90');
    if (forced && window.innerWidth < window.innerHeight) s.classList.add(forced); else if (forced && window.innerWidth >= window.innerHeight) forced = null;
  }
  $('force-rotate').addEventListener('click', () => {
    forced = xUp > 0 ? 'rot90' : 'rotm90';
    applyRotation(); startCountdown();
  });
  window.addEventListener('resize', () => {
    applyRotation();
    if (current !== 'game') return;
    if (round.phase === 'wait-side' && isLandscape()) startCountdown();
    else if ((round.phase === 'play' || round.phase === 'ready') && !isLandscape()) { pause(); }
    if (round.phase === 'play') requestAnimationFrame(fitWord);
  });

  function stopRound() {
    clearInterval(round.timer); clearInterval(round.countTimer);
    round.phase = 'idle'; unlistenMotion(); releaseAwake(); leaveFullscreen(); forced = null; applyRotation();
  }

  // ---------- results ----------
  function finish() {
    const results = round.results.slice();
    stopRound();
    animateStats = true; staggerList = true;
    renderResults(results);
    show('results');
  }
  let lastResults = [], animateStats = false, staggerList = false;
  function countUp(el, to, animate) {
    if (!animate || reduceMotion() || to === 0) { el.textContent = to; return; }
    const t0 = performance.now(), dur = Math.min(900, 250 + to * 60);
    const step = (t) => { const p = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(to * e); if (p < 1) requestAnimationFrame(step); };
    el.textContent = 0; requestAnimationFrame(step);
  }
  function renderResults(results) {
    lastResults = results;
    const got = results.filter((r) => r.got).length, passed = results.length - got;
    $('results-eyebrow').textContent = `Time's up · ${cat.name}`;
    $('results-title').textContent = got === 1 ? 'You got 1 word' : `You got ${got} words`;
    countUp($('stat-got'), got, animateStats); countUp($('stat-pass'), passed, animateStats); animateStats = false;
    $('word-list').classList.toggle('stagger', staggerList); staggerList = false;
    const ul = $('word-list'); ul.textContent = '';
    if (!results.length) { const li = document.createElement('li'); li.className = 'empty-row'; li.textContent = 'No words this round.'; ul.appendChild(li); return; }
    results.forEach((r, i) => {
      const li = document.createElement('li'); li.style.setProperty('--i', String(Math.min(i, 12))); const b = document.createElement('button');
      b.innerHTML = '<span class="w"></span><span class="st"></span>';
      b.querySelector('.w').textContent = r.word;
      const st = b.querySelector('.st'); st.textContent = r.got ? 'Got it' : 'Passed'; st.className = 'st ' + (r.got ? 'got' : 'pass');
      b.setAttribute('aria-label', `${r.word}: ${r.got ? 'got it' : 'passed'}. Tap to change.`);
      b.addEventListener('click', () => { lastResults[i].got = !lastResults[i].got; renderResults(lastResults); ul.querySelectorAll('button')[i].focus(); });
      li.appendChild(b); ul.appendChild(li);
    });
  }
  $('play-again').addEventListener('click', () => { unlockAudio(); begin(settings.tilt ? 'tilt' : 'tap'); });

  // ---------- start ----------
  renderGrid('');
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (round.phase === 'play') fitWord(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__tilt = { answer, round, TILT, get ang() { return ang; }, get base() { return base; }, get forced() { return forced; } }; // for testing
})();
