(() => {
  'use strict';
  const CATS = window.TILT_CATEGORIES || [];
  const $ = (id) => document.getElementById(id);
  const store = {
    get(k, d) { try { const v = localStorage.getItem('tt:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('tt:' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  const nf = new Intl.NumberFormat();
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
  function renderGrid(q) {
    const grid = $('cat-grid'); grid.textContent = '';
    const query = q.trim().toLowerCase();
    const list = CATS.filter((c) => !query || c.name.toLowerCase().includes(query));
    list.forEach((c) => {
      const b = document.createElement('button');
      b.className = 'tile'; b.setAttribute('role', 'listitem');
      b.innerHTML = '<span class="tile-name"></span><span class="tile-count"></span>';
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
    document.querySelectorAll('#length-seg button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.len === settings.len)));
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
  let motionSeen = false, tiltV = 0, lastGamma = 0, baseline = 0, armed = false, motionListening = false;
  function onOrient(e) {
    if (e.beta === null || e.gamma === null) return;
    motionSeen = true;
    const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
    const v = Math.cos(b) * Math.cos(g); // +1 screen faces ceiling, -1 faces floor, 0 upright
    tiltV = tiltV * 0.6 + v * 0.4; lastGamma = e.gamma;
    handleTilt();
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
  function handleTilt() {
    if (round.mode !== 'tilt' || round.phase !== 'play') return;
    const d = tiltV - baseline;
    if (Math.abs(d) < 0.3) { armed = true; return; }
    if (!armed || performance.now() - round.shownAt < 450) return;
    if (d < -0.6) { armed = false; answer(true); } else if (d > 0.6) { armed = false; answer(false); }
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
      motionSeen = false; listenMotion();
    }
    tryLandscape(); keepAwake();
    round.results = []; round.idx = -1; round.pending = false; round.remaining = settings.len * 1000; round.lastTick = -1;
    buildPool();
    $('ready-label').textContent = `${cat.name}, ${settings.len === 120 ? '2 minutes' : settings.len + ' seconds'}`;
    $('play-cat').textContent = cat.name;
    $('tilt-hints').hidden = mode !== 'tilt';
    $('tap-zones').hidden = mode !== 'tap';
    $('layer-play').classList.toggle('tapmode', mode === 'tap');
    $('timebar').setAttribute('aria-valuemax', String(settings.len));
    forced = null; applyRotation();
    show('game');
    round.phase = 'ready';
    startCountdown();
  }

  function startCountdown() {
    clearInterval(round.countTimer);
    if (!isLandscape()) { round.phase = 'wait-side'; layer('sideways'); return; }
    round.phase = 'ready'; layer('ready');
    let n = 3; $('count').textContent = n; sfx.count();
    $('ready-hint').textContent = round.mode === 'tilt' ? 'Phone on your forehead, screen out' : 'Phone on your forehead, screen out. Friends tap to answer.';
    const samples = [];
    round.countTimer = setInterval(() => {
      samples.push(tiltV);
      n -= 1;
      if (n > 0) { $('count').textContent = n; sfx.count(); return; }
      clearInterval(round.countTimer);
      if (round.mode === 'tilt') {
        if (!motionSeen) { round.mode = 'tap'; $('tilt-hints').hidden = true; $('tap-zones').hidden = false; $('layer-play').classList.add('tapmode'); toast("No motion detected on this phone, so you're playing with taps."); unlistenMotion(); }
        else { const avg = samples.slice(-2).reduce((a, b) => a + b, 0) / Math.max(1, samples.slice(-2).length); baseline = Math.max(-0.4, Math.min(0.4, avg)); armed = true; }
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
    $('flash-icon').innerHTML = got
      ? '<svg aria-hidden="true" width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5L20 7"/></svg>'
      : '<svg aria-hidden="true" width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V6"/><path d="m6 12 6-6 6 6"/></svg>';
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
    if (secs <= 10 && secs > 0 && secs !== round.lastTick && round.phase === 'play') { round.lastTick = secs; sfx.tick(); }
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
    else { round.phase = 'play'; startPlay(); }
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
    forced = lastGamma > 0 ? 'rotm90' : 'rot90';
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
    renderResults(results);
    show('results');
  }
  let lastResults = [];
  function renderResults(results) {
    lastResults = results;
    const got = results.filter((r) => r.got).length, passed = results.length - got;
    $('results-eyebrow').textContent = `Time's up · ${cat.name}`;
    $('results-title').textContent = got === 1 ? 'You got 1 word' : `You got ${got} words`;
    $('stat-got').textContent = got; $('stat-pass').textContent = passed;
    const ul = $('word-list'); ul.textContent = '';
    if (!results.length) { const li = document.createElement('li'); li.className = 'empty-row'; li.textContent = 'No words this round.'; ul.appendChild(li); return; }
    results.forEach((r, i) => {
      const li = document.createElement('li'); const b = document.createElement('button');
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
  window.__tilt = { answer, round, get tiltV() { return tiltV; } }; // for testing
})();
