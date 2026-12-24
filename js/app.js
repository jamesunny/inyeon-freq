/* 인연주파수 — 앱 UI 와이어링 (Phaser · Web Audio · 진단 · 기록 · 프리미엄) */
(function () {
  'use strict';

  var $ = function (s, root) { return (root || document).querySelector(s); };
  var $$ = function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); };

  var store = window.InyeonStore;
  var MODES = window.INYEON_MODES;
  var PACKS = window.INYEON_PACKS;
  var PAY = window.INYEON_PAY_METHODS;
  var Audio = window.InyeonAudio;

  var phone, mainScroll, toastEl, floatLayer, sheetBackdrop;
  var state = {
    modeId: store.state.lastMode && MODES[store.state.lastMode] ? store.state.lastMode : 'inyeon',
    playing: false,
    preview: null,       // { modeId, endAt, packId }
    timerMin: 10,
    remaining: 600,
    pendingListen: 0,
    selectedPack: null,
    payMethod: 'card',
    sheetOpen: null,     // 'pack' | 'report' | null
    view: 'home',
    lastDiag: store.lastDiagnosis(),
    affirmIdx: 0
  };
  var toastTimer = null;

  /* ===================== 유틸 ===================== */
  function fmtClock(sec) {
    sec = Math.max(0, Math.ceil(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' + m : '' + m) + ':' + (s < 10 ? '0' + s : '' + s);
  }
  function fmtDur(sec) {
    sec = Math.round(sec || 0);
    if (sec < 60) return sec + '초';
    return Math.floor(sec / 60) + '분';
  }
  function won(n) { return n.toLocaleString('ko-KR') + '원'; }
  function timerLabel(m) { return m === 0 ? '무한' : m + '분'; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function packById(id) { for (var i = 0; i < PACKS.length; i++) if (PACKS[i].id === id) return PACKS[i]; return null; }

  function toast(msg, ms) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.remove('hide');
    toastEl.style.animation = 'none';
    void toastEl.offsetWidth;
    toastEl.style.animation = '';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.add('hide'); }, ms || 2000);
  }

  function scene() {
    var s = window.__phaserScene;
    return (s && s.sys && s.sys.isActive && s.sys.isActive()) ? s : null;
  }
  function emitLayout() {
    try { window.dispatchEvent(new Event('inyeon-layout')); } catch (e) {}
  }

  /* ===================== Phaser 초기화 ===================== */
  function initPhaser() {
    if (!window.Phaser || !window.InyeonCosmicScene) return;
    var host = $('#gameCanvasHost');
    var w = host.clientWidth || 390, h = host.clientHeight || 844;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    try {
      var game = new Phaser.Game({
        type: Phaser.CANVAS,
        parent: host,
        width: w,
        height: h,
        backgroundColor: '#0a0718',
        resolution: dpr,
        scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.NO_CENTER },
        render: { antialias: true, powerPreference: 'low-power' },
        banner: false,
        scene: window.InyeonCosmicScene
      });
      window.__phaserGame = game;
    } catch (e) {
      (window.__inyeonErrors = window.__inyeonErrors || []).push('phaser-init: ' + (e && e.message));
    }
  }

  /* ===================== 모드 · UI 반영 ===================== */
  function applyModeUI() {
    var M = MODES[state.modeId];
    phone.dataset.mode = state.modeId;

    // 히어로
    $('#heroModeEyebrow').textContent = (M.free ? M.emoji + ' 무료 주파수' : '✨ 프리미엄 주파수') + ' · ' + M.tagline;
    $('#heroModeName').textContent = M.name;
    $('#heroModeSub').textContent = M.sub;
    $('#heroTagline').textContent = M.guide ? M.guide.split('.')[0] + '.' : M.tagline;

    // 모드 카드
    $$('.mode-card').forEach(function (b) {
      var active = b.dataset.mode === state.modeId;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    // 지금 카드
    $('#nowModeName').textContent = M.emoji + ' ' + M.name;
    $('#nowHzLabel').textContent = M.hzLabel;
    $('#nowDesc').textContent = M.desc;
    var badge = $('#nowBadge');
    badge.textContent = M.free ? '무료' : '프리미엄';
    badge.classList.toggle('premium', !M.free);
    $('#toneChips').innerHTML = M.chips.map(function (c) { return '<span class="chip-tag">' + esc(c) + '</span>'; }).join('');

    // 미니 플레이어
    $('#mpMode').textContent = M.emoji + ' ' + M.name;
    updateMini();
  }

  function updateMini() {
    var M = MODES[state.modeId];
    var playBtn = $('#playBtn'), icon = $('#playIcon');
    if (state.playing) {
      playBtn.classList.add('playing');
      playBtn.setAttribute('aria-label', '일시정지');
      icon.textContent = '❚❚';
    } else {
      playBtn.classList.remove('playing');
      playBtn.setAttribute('aria-label', '재생');
      icon.textContent = '▶';
    }
    var sub = M ? M.hzLabel : '';
    if (!M || M.free) sub += ' · ' + timerLabel(state.timerMin);
    if (state.preview) sub = '30초 미리듣기 · ' + (M ? M.hzLabel : '');
    $('#mpSub').textContent = sub;
    $('#mpRemain').textContent = state.timerMin === 0 && !state.preview ? '∞' : fmtClock(state.remaining);
    var st = $('#mpState');
    if (state.preview) st.textContent = '미리듣기 중';
    else if (state.playing) st.textContent = '재생 중';
    else st.textContent = '준비됨';
  }

  function selectMode(modeId, opts) {
    opts = opts || {};
    var M = MODES[modeId];
    if (!M) return false;
    if (!M.free && !opts.preview && !store.modeAccessible(modeId)) {
      openPackSheet(M.premiumOf || modeId);
      toast('프리미엄 팩을 먼저 잠금해제해 주세요');
      return false;
    }
    var changed = state.modeId !== modeId;
    state.modeId = modeId;
    store.state.lastMode = modeId;
    store._flush();
    applyModeUI();
    var sc = scene();
    if (sc) sc.setMode(modeId);
    if (state.playing && changed) {
      // 재생 중 모드 전환: 새 모드로 크로스페이드 재시작
      Audio.play(modeId).catch(function (e) { pushErr('audio-switch: ' + e); });
    }
    return true;
  }

  /* ===================== 재생 제어 ===================== */
  function pushErr(msg) {
    (window.__inyeonErrors = window.__inyeonErrors || []).push(String(msg));
  }

  function startPlay() {
    var M = MODES[state.modeId];
    if (!M) return;
    if (!M.free && !store.modeAccessible(state.modeId) && !(state.preview && state.preview.modeId === state.modeId)) {
      openPackSheet(M.premiumOf || state.modeId);
      toast('프리미엄 팩을 먼저 잠금해제해 주세요');
      return;
    }
    state.preview = null;
    if (state.timerMin > 0 && state.remaining <= 0) state.remaining = state.timerMin * 60;
    state.playing = true;
    updateMini();
    Audio.play(state.modeId).then(function () {
      updateMini();
    }).catch(function (err) {
      state.playing = false;
      updateMini();
      pushErr('audio-play: ' + (err && err.message || err));
      toast('이 브라우저에서는 소리를 재생할 수 없어요');
    });
  }

  function flushListen() {
    if (state.pendingListen >= 0.5) {
      store.addListen(Math.round(state.pendingListen * 10) / 10);
      state.pendingListen = 0;
    }
  }

  function stopPlay(toastMsg) {
    if (!state.playing) return;
    state.playing = false;
    state.preview = null;
    Audio.pause();
    flushListen();
    updateMini();
    if (toastMsg) toast(toastMsg);
    if (state.view === 'record') renderRecord();
  }

  function togglePlay() {
    if (state.playing) stopPlay();
    else startPlay();
  }

  function startPreview(packId) {
    var p = packById(packId);
    if (!p || !p.modeId) return;
    closeSheets();
    if (!selectMode(p.modeId, { preview: true })) return;
    var sec = p.previewSec || 30;
    state.preview = { packId: packId, modeId: p.modeId, endAt: Date.now() + sec * 1000 };
    state.timerMin = state.timerMin; // 유지
    state.remaining = sec;
    state.playing = true;
    updateMini();
    Audio.play(p.modeId).catch(function (e) { pushErr('preview-play: ' + e); });
    toast('🎧 ' + sec + '초 미리듣기 — 곧 자동으로 멈춰요');
  }

  function finishPreview() {
    state.playing = false;
    state.preview = null;
    Audio.pause();
    flushListen();
    // 원래 무료 모드로 복귀
    state.modeId = store.state.lastMode && MODES[store.state.lastMode] && MODES[store.state.lastMode].free ? store.state.lastMode : 'inyeon';
    if (!MODES[state.modeId].free) state.modeId = 'inyeon';
    state.remaining = state.timerMin === 0 ? 0 : state.timerMin * 60;
    applyModeUI();
    var sc = scene(); if (sc) sc.setMode(state.modeId);
    toast('미리듣기가 끝났어요 — 마음에 들면 잠금해제해 보세요 ✦');
  }

  function finishTimer() {
    state.remaining = 0;
    state.playing = false;
    Audio.pause();
    flushListen();
    updateMini();
    toast('타이머 종료 — 오늘의 세션을 마쳤어요 ✦', 2600);
    if (state.view === 'record') renderRecord();
  }

  /* ===================== 설정 UI ===================== */
  function syncSlider(input, val) {
    input.value = Math.round(val * 100);
    var pct = Math.max(0, Math.min(100, Number(input.value)));
    input.style.setProperty('--pct', pct + '%');
    var v = input.parentElement ? input.parentElement.querySelector('.slider-val') : null;
    if (v) v.textContent = pct;
  }

  function applySettingsUI() {
    var s = store.getSettings();
    state.timerMin = s.timer;
    state.remaining = s.timer === 0 ? 0 : s.timer * 60;

    $('#pianoToggle').checked = !!s.pianoOn;
    syncSlider($('#pianoVol'), s.piano);
    syncSlider($('#ambientVol'), s.ambientVol);
    syncSlider($('#hzVol'), s.hz);
    syncSlider($('#masterVol'), s.master);
    $$('#timerGroup .chip').forEach(function (b) { b.classList.toggle('active', Number(b.dataset.min) === s.timer); });
    $$('#ambientGroup .chip').forEach(function (b) { b.classList.toggle('active', b.dataset.ambient === s.ambient); });

    Audio.applySettings({
      master: s.master, hz: s.hz, piano: s.piano, pianoOn: !!s.pianoOn, ambient: s.ambient, ambientVol: s.ambientVol
    });
  }

  /* ===================== 탭 파동 · 확언 ===================== */
  function floatAffirm(x, y) {
    var M = MODES[state.modeId] || MODES.inyeon;
    var el = document.createElement('div');
    el.className = 'float-affirm';
    el.textContent = M.affirmations[state.affirmIdx % M.affirmations.length];
    state.affirmIdx++;
    var w = phone.clientWidth;
    var cx = Math.max(90, Math.min(w - 90, x));
    var cy = Math.max(70, Math.min(phone.clientHeight - 180, y));
    el.style.left = cx + 'px';
    el.style.top = cy + 'px';
    floatLayer.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1950);
  }

  function rippleAt(x, y) {
    var sc = scene();
    if (sc) sc.tap(x, y);
    floatAffirm(x, y);
  }

  /* ===================== 뷰 전환 ===================== */
  function switchView(view) {
    state.view = view;
    $$('.view').forEach(function (v) { v.classList.toggle('hide', v.dataset.view !== view); });
    $$('#bottomNav .nav-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.nav === view); });
    mainScroll.scrollTop = 0;
    if (view === 'record') renderRecord();
    if (view === 'premium') renderPacks();
    if (view === 'diagnose') renderDiagHistory();
    requestAnimationFrame(emitLayout);
    setTimeout(emitLayout, 120);
  }

  /* ===================== 진단 ===================== */
  function renderDiagResult(res) {
    var wrap = $('#diagResult');
    var M = MODES[res.modeId] || MODES.inyeon;
    var items = [
      ['오늘의 파동', res.energy],
      ['추천 청취 시간', res.bestTime],
      ['행운의 색', res.luckyColor],
      [res.lifePath ? '생명수 ' + res.lifePath : '생명수', res.lifePath ? res.lifeTrait : '생년월일을 입력하면 알려드려요']
    ];
    wrap.innerHTML =
      '<div class="result-card" id="diagCard" data-mode="' + esc(res.modeId) + '">' +
        '<div class="res-top">' +
          '<div class="score-ring" style="--score:' + res.score + '"><div class="score-num">' + res.score + '<small>%</small></div></div>' +
          '<div>' +
            '<div class="res-name">' + esc(res.name) + '님의 오늘 공명</div>' +
            '<div class="res-hz">' + esc(M.emoji) + ' ' + esc(res.modeName) + ' · ' + esc(res.hzLabel) + '</div>' +
            '<div class="res-meta">' + esc(res.date) + ' 기준' + (res.initialsLine ? ' · ' + esc(res.initialsLine) : '') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="affirm-card">' +
          '<div class="affirm-label">오늘의 확언 카드</div>' +
          '<div class="affirm-text">“' + esc(res.affirmation) + '”</div>' +
        '</div>' +
        '<div class="res-grid">' +
          items.map(function (it) { return '<div class="res-item"><div class="k">' + esc(it[0]) + '</div><div class="v">' + esc(it[1]) + '</div></div>'; }).join('') +
        '</div>' +
        '<div class="res-actions">' +
          '<button type="button" class="primary-btn" id="resListen">▶ 이 주파수 듣기</button>' +
          '<button type="button" class="ghost-btn" id="resCopy">📋 복사</button>' +
          '<button type="button" class="ghost-btn" id="resShare">📤 공유</button>' +
        '</div>' +
        '<div class="res-guide">' + esc(res.guide) + '</div>' +
      '</div>';

    // 결과 카드에 모드 색상 적용
    var card = $('#diagCard', wrap);
    if (card) {
      card.style.setProperty('--accent', M.accent);
      card.style.setProperty('--accent2', M.accent2);
      card.style.setProperty('--accent-soft', M.accentSoft);
    }
    wrap.classList.remove('hide');
    $('#resListen', wrap).addEventListener('click', function () {
      if (selectMode(res.modeId)) { switchView('home'); if (!state.playing) startPlay(); }
    });
    $('#resCopy', wrap).addEventListener('click', function () {
      copyText(res.shareText).then(function (ok) { toast(ok ? '진단 카드를 복사했어요 📋' : '복사에 실패했어요'); });
    });
    $('#resShare', wrap).addEventListener('click', function () { shareDiag(res); });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function shareDiag(res) {
    if (navigator.share) {
      navigator.share({ title: '인연주파수 — 오늘의 주파수 진단', text: res.shareText, url: location.href })
        .then(function () { toast('공유 창을 열었어요 📤'); })
        .catch(function () { /* 사용자가 취소 */ });
    } else {
      copyText(res.shareText).then(function (ok) { toast(ok ? '공유 문구를 복사했어요 📋' : '공유를 지원하지 않는 브라우저예요'); });
    }
  }

  function renderDiagHistory() {
    var list = $('#diagHistory');
    if (!list) return;
    var ds = store.state.diagnoses || [];
    if (!ds.length) { list.innerHTML = '<div class="empty">아직 진단 기록이 없어요 — 위에서 나의 주파수를 진단해 보세요</div>'; return; }
    list.innerHTML = ds.slice(0, 8).map(function (d) {
      var M = MODES[d.modeId] || MODES.inyeon;
      return '<div class="hist-item"><span class="hist-date">' + esc((d.date || '').slice(5)) + '</span>' +
        '<span class="hist-main">' + esc(M.emoji) + ' ' + esc(d.modeName || M.name) + ' · ' + esc(d.name || '') + '</span>' +
        '<span class="hist-score">' + esc(d.score) + '%</span></div>';
    }).join('');
  }

  /* ===================== 기록 ===================== */
  function renderRecord() {
    var pending = state.pendingListen || 0;
    var todaySec = store.todaySec() + pending;
    $('#streakNum').textContent = store.streak();
    $('#streakChipNum').textContent = store.streak();
    $('#todayMin').textContent = fmtDur(todaySec);
    $('#totalMin').textContent = fmtDur(store.state.totalSec + pending);

    var week = store.week();
    var max = Math.max.apply(null, week.map(function (w) { return w.sec; }).concat([30]));
    var today = store.dateStr();
    $('#weekChart').innerHTML = week.map(function (w) {
      var pct = Math.max(4, Math.round((w.sec / max) * 100));
      var min = w.sec >= 60 ? Math.round(w.sec / 60) + '분' : (w.sec > 0 ? Math.round(w.sec) + '초' : '');
      return '<div class="wk-col' + (w.date === today ? ' today' : '') + '">' +
        '<span class="wk-min">' + esc(min) + '</span>' +
        '<div class="wk-bar" style="height:' + pct + '%"></div>' +
        '<span class="wk-dow">' + esc(w.dow) + '</span></div>';
    }).join('');

    // 소원 노트
    var notes = store.state.notes || [];
    var nl = $('#noteList');
    if (!notes.length) {
      nl.innerHTML = '<div class="empty">아직 적어 둔 소원이 없어요 — 오늘의 소원을 남겨 보세요</div>';
    } else {
      nl.innerHTML = notes.slice(0, 30).map(function (n) {
        return '<div class="note-item"><span class="note-date">' + esc((n.date || '').slice(5)) + '</span>' +
          '<span class="note-text">' + esc(n.text) + '</span>' +
          '<button type="button" class="note-del" data-id="' + esc(n.id) + '" aria-label="삭제">✕</button></div>';
      }).join('');
      $$('.note-del', nl).forEach(function (b) {
        b.addEventListener('click', function () {
          store.removeNote(b.dataset.id);
          renderRecord();
          toast('소원 노트를 지웠어요');
        });
      });
    }
    renderDiagHistory();
  }

  /* ===================== 프리미엄 ===================== */
  function packStatus(p) {
    if (store.owned(p.id)) return 'owned';
    if (store.trialActive(p.id)) return 'trial';
    return 'locked';
  }

  function renderPacks() {
    var list = $('#packList');
    if (!list) return;
    list.innerHTML = PACKS.map(function (p) {
      var st = packStatus(p);
      var statusBadge = st === 'owned' ? '<span class="pack-owned">✓ 소유함</span>'
        : st === 'trial' ? '<span class="pack-owned" style="color:var(--accent2)">🎁 체험 중 · ' + Math.ceil(store.trialRemainMs(p.id) / 3600000) + '시간 남음</span>' : '';
      var actions;
      if (p.id === 'report') {
        actions = (st === 'locked'
          ? '<button type="button" class="btn-primary" data-action="open" data-pack="' + p.id + '">미리보기 · 잠금해제</button><button type="button" class="btn-ghost" data-action="trial" data-pack="' + p.id + '">체험 열람</button>'
          : '<button type="button" class="btn-play" data-action="report" data-pack="' + p.id + '">📜 리포트 보기</button>' + (st === 'trial' ? '<button type="button" class="btn-ghost" data-action="open" data-pack="' + p.id + '">정식 잠금해제</button>' : ''));
      } else {
        actions = (st === 'locked'
          ? '<button type="button" class="btn-primary" data-action="open" data-pack="' + p.id + '">미리보기 · 잠금해제</button><button type="button" class="btn-ghost" data-action="trial" data-pack="' + p.id + '">체험 열람</button>'
          : '<button type="button" class="btn-play" data-action="play" data-pack="' + p.id + '">▶ 지금 듣기</button>' + (st === 'trial' ? '<button type="button" class="btn-ghost" data-action="open" data-pack="' + p.id + '">정식 잠금해제</button>' : ''));
      }
      return '<div class="pack-card" data-pack="' + p.id + '" data-status="' + st + '">' +
        '<div class="pack-art"><img src="' + p.art + '" alt="" width="560" height="560" loading="lazy" decoding="async"><span class="pack-badge">' + esc(p.badge) + '</span></div>' +
        '<div class="pack-info">' +
          '<div class="pack-name">' + esc(p.name) + '</div>' +
          '<div class="pack-sub">' + esc(p.subtitle) + '</div>' +
          '<div class="pack-pricing"><span class="pack-price">' + won(p.salePrice) + '</span><span class="pack-orig">' + won(p.price) + '</span><span class="pack-disc">' + p.discount + '% OFF</span></div>' +
          '<div class="pack-actions">' + statusBadge + actions + '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    $$('[data-action]', list).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.dataset.pack, act = b.dataset.action;
        if (act === 'open') openPackSheet(id);
        else if (act === 'trial') grantTrial(id);
        else if (act === 'play') playPack(id);
        else if (act === 'report') openReport();
      });
    });
  }

  function playPack(packId) {
    var p = packById(packId);
    if (!p) return;
    if (p.id === 'report') { openReport(); return; }
    if (!store.unlocked(p.id)) { openPackSheet(p.id); return; }
    if (selectMode(p.modeId)) {
      switchView('home');
      if (!state.playing) startPlay();
      toast('💎 ' + p.name + ' 재생을 시작합니다');
    }
  }

  function grantTrial(packId) {
    var p = packById(packId);
    if (!p) return;
    store.startTrial(packId, p.trialHours || 24);
    toast('🎁 ' + (p.trialHours || 24) + '시간 체험 열람이 열렸어요');
    renderPacks();
    if (state.sheetOpen === 'pack' && state.selectedPack === packId) renderPackSheet();
    if (state.view === 'premium') renderPacks();
  }

  /* ----- 프리미엄 시트 ----- */
  function openPackSheet(packId) {
    state.selectedPack = packId;
    renderPackSheet();
    showSheet('pack');
  }

  function renderPackSheet() {
    var p = packById(state.selectedPack);
    if (!p) return;
    var body = $('#packSheetBody');
    var st = packStatus(p);
    var statusPill = st === 'owned' ? '<span class="status-pill">✓ 잠금해제 완료 — 소유 중</span>'
      : st === 'trial' ? '<span class="status-pill trial">🎁 체험 열람 중 · ' + Math.ceil(store.trialRemainMs(p.id) / 3600000) + '시간 남음</span>' : '';

    var payHtml = '';
    if (st === 'locked') {
      payHtml =
        '<div class="row-label-sm">결제 수단</div>' +
        '<div class="pay-methods" id="payMethods">' +
          PAY.map(function (m) {
            return '<button type="button" class="pay-btn' + (state.payMethod === m.id ? ' active' : '') + '" data-pay="' + m.id + '"><span class="pay-ico">' + (m.icon || '') + '</span>' + esc(m.name) + '</button>';
          }).join('') +
        '</div>' +
        '<button type="button" class="primary-btn" id="payBtn" style="width:100%">💳 ' + won(p.salePrice) + ' 결제하고 잠금해제</button>' +
        '<div class="row-label-sm">프로모 코드</div>' +
        '<div class="promo-row"><input type="text" id="promoInput" maxlength="16" placeholder="프로모 코드 (힌트: ' + esc(p.promo) + ')" autocomplete="off"><button type="button" class="small-btn" id="promoBtn">적용</button></div>' +
        '<div class="btn-row">' +
          (p.previewSec > 0 ? '<button type="button" class="ghost-btn" id="previewBtn" style="flex:1">🎧 ' + p.previewSec + '초 미리듣기</button>' : '') +
          '<button type="button" class="ghost-btn" id="trialBtn" style="flex:1">🎁 ' + (p.trialHours || 24) + '시간 체험 열람</button>' +
        '</div>' +
        '<div class="demo-note">※ 체험용 데모 결제 화면입니다 — 실제로 금액이 청구되지 않습니다.<br>프로모 코드(' + esc(p.promo) + ') 또는 체험 열람으로 무료로 먼저 들어볼 수 있어요.</div>';
    } else {
      var listenBtn = p.id === 'report'
        ? '<button type="button" class="primary-btn" id="sheetListen" style="flex:1">📜 맞춤 리포트 보기</button>'
        : '<button type="button" class="primary-btn" id="sheetListen" style="flex:1">▶ 지금 듣기</button>';
      payHtml =
        statusPill +
        '<div class="btn-row">' + listenBtn + '<button type="button" class="ghost-btn" id="sheetClose2" style="flex:0 0 auto">닫기</button></div>' +
        '<div class="demo-note">언제든 이 기기에서 다시 들을 수 있어요.</div>';
    }

    body.innerHTML =
      '<div class="sheet-pack-head">' +
        '<div class="sheet-pack-art"><img src="' + p.art + '" alt="" width="560" height="560" decoding="async"></div>' +
        '<div><h3>' + esc(p.name) + '</h3><div class="sheet-sub">' + esc(p.subtitle) + '</div></div>' +
      '</div>' +
      '<p class="hint">' + esc(p.desc) + '</p>' +
      '<ul class="feat-list">' + p.features.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>' +
      (st === 'locked' ?
        '<div class="price-box"><span class="price-big">' + won(p.salePrice) + '</span><span class="price-orig">' + won(p.price) + '</span><span class="price-disc">' + p.discount + '% OFF · 오늘의 혜택</span></div>' : '') +
      payHtml;

    // 이벤트 바인딩
    if (st === 'locked') {
      $$('#payMethods .pay-btn', body).forEach(function (b) {
        b.addEventListener('click', function () {
          state.payMethod = b.dataset.pay;
          $$('#payMethods .pay-btn', body).forEach(function (x) { x.classList.toggle('active', x === b); });
        });
      });
      var payBtn = $('#payBtn', body);
      if (payBtn) payBtn.addEventListener('click', function () {
        if (payBtn.disabled) return;
        payBtn.disabled = true;
        payBtn.textContent = '결제 처리 중…';
        setTimeout(function () {
          store.unlock(p.id, state.payMethod);
          renderPacks();
          renderPackSheet();
          toast('✨ 잠금 해제 완료! 이제 들을 수 있어요');
        }, 700);
      });
      var promoBtn = $('#promoBtn', body);
      if (promoBtn) promoBtn.addEventListener('click', function () {
        var code = String($('#promoInput', body).value || '').trim().toUpperCase();
        if (!code) { toast('프로모 코드를 입력해 주세요'); return; }
        if (code === p.promo) {
          store.startTrial(p.id, p.trialHours || 24);
          toast('🎉 프로모 코드 확인 — ' + (p.trialHours || 24) + '시간 체험 열람이 열렸어요');
          renderPacks(); renderPackSheet();
        } else {
          toast('프로모 코드가 맞지 않아요');
        }
      });
      var trialBtn = $('#trialBtn', body);
      if (trialBtn) trialBtn.addEventListener('click', function () { grantTrial(p.id); });
      var previewBtn = $('#previewBtn', body);
      if (previewBtn) previewBtn.addEventListener('click', function () { startPreview(p.id); });
    } else {
      var listen = $('#sheetListen', body);
      if (listen) listen.addEventListener('click', function () {
        closeSheets();
        if (p.id === 'report') openReport();
        else playPack(p.id);
      });
      var c2 = $('#sheetClose2', body);
      if (c2) c2.addEventListener('click', closeSheets);
    }
  }

  function showSheet(kind) {
    state.sheetOpen = kind;
    sheetBackdrop.classList.remove('hide');
    $('#packSheet').classList.toggle('hide', kind !== 'pack');
    $('#reportSheet').classList.toggle('hide', kind !== 'report');
  }
  function closeSheets() {
    state.sheetOpen = null;
    sheetBackdrop.classList.add('hide');
    $('#packSheet').classList.add('hide');
    $('#reportSheet').classList.add('hide');
  }

  /* ----- 심층 리포트 ----- */
  function openReport() {
    if (!store.unlocked('report')) {
      openPackSheet('report');
      toast('맞춤 리포트 팩을 먼저 잠금해제해 주세요');
      return;
    }
    var rep = window.InyeonDiagnose.buildReport(state.lastDiag);
    var M = MODES[rep.modeId] || MODES.inyeon;
    var body = $('#reportSheetBody');
    var noDiag = !state.lastDiag;
    body.innerHTML =
      '<div class="rep-head">' +
        '<h3>📜 맞춤 1:1 파동 리포트</h3>' +
        '<div class="rep-sub">' + esc(rep.name) + ' · ' + esc(rep.date) + ' · ' + esc(M.emoji) + ' ' + esc(rep.modeName) + '</div>' +
      '</div>' +
      '<div class="rep-score-row">' +
        '<div class="rep-score">' + rep.score + '%</div>' +
        '<div class="rep-score-lbl">오늘의 공명 점수<br>' + esc(rep.scoreTitle) + ' · ' + esc(rep.hzLabel) + '</div>' +
      '</div>' +
      (noDiag ? '<div class="rep-sec"><h4>먼저 나의 주파수를 진단해 주세요</h4><p>진단 탭에서 이름·생년월일·오늘의 소원을 입력하면 그 내용으로 나만의 리포트를 만들어 드려요. 지금은 기본 리포트로 보여 드리고 있어요.</p></div>' : '') +
      rep.sections.map(function (s) { return '<div class="rep-sec"><h4>' + esc(s.title) + '</h4><p>' + esc(s.body) + '</p></div>'; }).join('') +
      '<div class="btn-row">' +
        '<button type="button" class="primary-btn" id="repListen">▶ ' + esc(rep.modeName) + ' 듣기</button>' +
        (noDiag ? '<button type="button" class="ghost-btn" id="repGoDiag">🔮 진단하러 가기</button>' : '<button type="button" class="ghost-btn" id="repClose">닫기</button>') +
      '</div>' +
      '<div class="demo-note">이 리포트는 ' + esc(store.dateStr()) + ' 기준으로 생성되었으며, 이 기기에만 저장됩니다.</div>';
    showSheet('report');

    var rl = $('#repListen', body);
    if (rl) rl.addEventListener('click', function () {
      closeSheets();
      if (selectMode(rep.modeId)) { switchView('home'); if (!state.playing) startPlay(); }
    });
    var rg = $('#repGoDiag', body);
    if (rg) rg.addEventListener('click', function () { closeSheets(); switchView('diagnose'); });
    var rc = $('#repClose', body);
    if (rc) rc.addEventListener('click', closeSheets);
  }

  /* ===================== 이벤트 바인딩 ===================== */
  function bindEvents() {
    // 모드 카드
    $$('.mode-card').forEach(function (b) {
      b.addEventListener('click', function () { selectMode(b.dataset.mode); });
    });

    // 재생 버튼
    $('#playBtn').addEventListener('click', togglePlay);

    // 타이머 칩
    $$('#timerGroup .chip').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = Number(b.dataset.min);
        state.timerMin = m;
        state.remaining = m === 0 ? 0 : m * 60;
        if (state.preview) { state.preview = null; }
        store.setSetting('timer', m);
        $$('#timerGroup .chip').forEach(function (x) { x.classList.toggle('active', x === b); });
        updateMini();
        toast('타이머: ' + timerLabel(m));
      });
    });

    // 피아노 토글
    $('#pianoToggle').addEventListener('change', function () {
      var on = $('#pianoToggle').checked;
      store.setSetting('pianoOn', on);
      Audio.applySettings({ pianoOn: on });
      toast(on ? '🎹 펠트 피아노 선율을 켰어요' : '🎹 펠트 피아노 선율을 껐어요 — 순수 Hz 톤만 울려요');
    });

    // 슬라이더들
    var sliders = [
      ['#pianoVol', 'piano'],
      ['#ambientVol', 'ambientVol'],
      ['#hzVol', 'hz'],
      ['#masterVol', 'master']
    ];
    sliders.forEach(function (pair) {
      var el = $(pair[0]);
      el.addEventListener('input', function () {
        var v = Number(el.value) / 100;
        var pct = Number(el.value);
        el.style.setProperty('--pct', pct + '%');
        var valEl = el.parentElement.querySelector('.slider-val');
        if (valEl) valEl.textContent = pct;
        var patch = {}; patch[pair[1]] = v;
        store.setSetting(pair[1], v);
        Audio.applySettings(patch);
      });
    });

    // 앰비언트 칩
    $$('#ambientGroup .chip').forEach(function (b) {
      b.addEventListener('click', function () {
        var kind = b.dataset.ambient;
        store.setSetting('ambient', kind);
        $$('#ambientGroup .chip').forEach(function (x) { x.classList.toggle('active', x === b); });
        Audio.setAmbient(kind);
        toast(kind === 'none' ? '앰비언트를 껐어요' : kind === 'bowl' ? '🥣 싱잉볼 울림을 켰어요' : '🌧️ 빗소리를 켰어요');
      });
    });

    // 하단 네비게이션
    $$('#bottomNav .nav-btn').forEach(function (b) {
      b.addEventListener('click', function () { switchView(b.dataset.nav); });
    });
    $('#streakChip').addEventListener('click', function () { switchView('record'); });

    // 진단 폼
    $('#diagForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var input = {
        name: $('#diagName').value,
        birth: $('#diagBirth').value,
        wish: $('#diagWish').value,
        initials: $('#diagInitials').value
      };
      if (!String(input.name || '').trim()) { toast('이름을 적어 주세요'); $('#diagName').focus(); return; }
      var res = window.InyeonDiagnose.run(input);
      state.lastDiag = store.addDiagnosis(res);
      renderDiagResult(res);
      renderDiagHistory();
      toast('✦ 오늘의 주파수를 진단했어요');
      setTimeout(function () {
        var card = $('#diagCard');
        if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    });

    // 소원 노트
    $('#noteForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = $('#noteInput');
      var note = store.addNote(inp.value);
      if (!note) { toast('소원을 적어 주세요'); return; }
      inp.value = '';
      renderRecord();
      toast('🌙 소원을 저장했어요');
      inp.blur();
    });

    // 시트 닫기
    sheetBackdrop.addEventListener('click', closeSheets);
    $('#packSheetClose').addEventListener('click', closeSheets);
    $('#reportSheetClose').addEventListener('click', closeSheets);

    // 화면 탭 → 파동 + 확언
    phone.addEventListener('pointerdown', function (e) {
      // iOS Safari 오디오 인터럽트 복구
      if (Audio.playing && Audio.ctx && Audio.ctx.state !== 'running') {
        try { Audio.ctx.resume(); } catch (err) {}
      }
      var t = e.target;
      if (t && t.closest && t.closest('button, input, textarea, select, a, label, .sheet, .sheet-backdrop, .miniplayer, .bottomnav, .topbar')) return;
      var rect = phone.getBoundingClientRect();
      rippleAt(e.clientX - rect.left, e.clientY - rect.top);
    });

    // 스크롤 → Phaser 여신/오브 위치 동기화
    var rafPending = false;
    mainScroll.addEventListener('scroll', function () {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(function () { rafPending = false; emitLayout(); });
    }, { passive: true });

    window.addEventListener('resize', function () {
      setTimeout(emitLayout, 60);
    });
    window.addEventListener('inyeon-scene-ready', function () {
      var sc = scene();
      if (sc) {
        sc.modeId = state.modeId;
        sc.setMode(state.modeId);
        sc.layout();
      }
    });
  }

  /* ===================== 시계(타이머 · 청취 기록) ===================== */
  var lastTick = Date.now();
  function tick() {
    var now = Date.now();
    var dt = (now - lastTick) / 1000;
    lastTick = now;
    if (!state.playing) return;
    if (state.preview) {
      state.remaining = Math.max(0, (state.preview.endAt - now) / 1000);
      state.pendingListen += 0; // 미리듣기는 기록에 넣지 않음
      if (now >= state.preview.endAt) { finishPreview(); return; }
      updateMini();
      return;
    }
    if (state.timerMin > 0) {
      state.remaining = Math.max(0, state.remaining - dt);
      if (state.remaining <= 0) { finishTimer(); return; }
    }
    state.pendingListen += dt;
    if (state.pendingListen >= 1) {
      var whole = Math.floor(state.pendingListen);
      store.addListen(whole);
      state.pendingListen -= whole;
      var chip = $('#streakChipNum');
      if (chip) chip.textContent = store.streak();
    }
    updateMini();
  }

  /* ===================== 초기화 ===================== */
  function init() {
    phone = $('#phone');
    mainScroll = $('#mainScroll');
    toastEl = $('#toast');
    floatLayer = $('#floatLayer');
    sheetBackdrop = $('#sheetBackdrop');

    applySettingsUI();
    initPhaser();
    applyModeUI();
    bindEvents();
    renderPacks();
    renderRecord();
    renderDiagHistory();
    updateMini();
    setInterval(tick, 500);
    setTimeout(emitLayout, 400);
    setTimeout(emitLayout, 1200);

    // 테스트/디버그 핸들
    window.InyeonApp = {
      state: state,
      store: store,
      audio: Audio,
      selectMode: selectMode,
      togglePlay: togglePlay,
      startPlay: startPlay,
      stopPlay: stopPlay,
      startPreview: startPreview,
      switchView: switchView,
      openPackSheet: openPackSheet,
      openReport: openReport,
      grantTrial: grantTrial,
      playPack: playPack,
      rippleAt: rippleAt,
      closeSheets: closeSheets,
      scene: scene,
      debug: function () {
        var st = Audio.getState();
        return {
          modeId: state.modeId,
          playing: state.playing,
          timerMin: state.timerMin,
          remaining: Math.round(state.remaining),
          preview: state.preview ? { packId: state.preview.packId, modeId: state.preview.modeId } : null,
          sheetOpen: state.sheetOpen,
          view: state.view,
          audio: st,
          level: Audio.getLevel(),
          streak: store.streak(),
          todaySec: store.todaySec(),
          vibe: (scene() ? { mode: scene().modeId, ripples: scene().rippleCount, goddess: !!scene().goddess, orbBase: scene().orbBase } : null),
          errors: window.__inyeonErrors || []
        };
      }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
