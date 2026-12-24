/* 인연주파수 — 로컬 저장소 (청취 기록 · 스트릭 · 소원 노트 · 진단 기록 · 잠금해제)
 * localStorage key: inyeon_freq_v1
 */
(function () {
  'use strict';

  var KEY = 'inyeon_freq_v1';
  var STREAK_MIN_SEC = 5; // 하루 5초 이상 청취하면 그날을 '들은 날'로 인정

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function dateStr(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function shiftDate(str, delta) {
    var p = str.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    d.setDate(d.getDate() + delta);
    return dateStr(d);
  }

  function defaults() {
    return {
      v: 1,
      settings: {
        master: 0.8,
        hz: 0.55,
        piano: 0.75,
        pianoOn: true,
        ambient: 'none', // none | bowl | rain
        ambientVol: 0.55,
        timer: 10 // 3 | 10 | 30 | 0(무한)
      },
      days: {},        // 'YYYY-MM-DD' -> seconds listened
      totalSec: 0,
      notes: [],       // { id, date, text, createdAt }
      diagnoses: [],   // { id, date, name, score, modeId, hzLabel, affirmation, wish, ... }
      unlocks: {},     // packId -> { method, at }
      trials: {},      // packId -> { until }
      lastMode: 'inyeon'
    };
  }

  var state = defaults();

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      var base = defaults();
      var merged = Object.assign(base, parsed);
      merged.settings = Object.assign(defaults().settings, parsed.settings || {});
      if (!merged.days || typeof merged.days !== 'object') merged.days = {};
      if (!Array.isArray(merged.notes)) merged.notes = [];
      if (!Array.isArray(merged.diagnoses)) merged.diagnoses = [];
      if (!merged.unlocks || typeof merged.unlocks !== 'object') merged.unlocks = {};
      if (!merged.trials || typeof merged.trials !== 'object') merged.trials = {};
      state = merged;
    } catch (e) {
      state = defaults();
    }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  load();

  var api = {
    dateStr: dateStr,
    shiftDate: shiftDate,
    get state() { return state; },
    getSettings: function () { return state.settings; },
    setSetting: function (k, v) {
      state.settings[k] = v;
      save();
    },

    /* ---- 청취 기록 ---- */
    addListen: function (sec) {
      if (!sec || sec <= 0) return;
      var d = dateStr();
      state.days[d] = Math.round(((state.days[d] || 0) + sec) * 10) / 10;
      state.totalSec = Math.round((state.totalSec + sec) * 10) / 10;
      save();
    },
    todaySec: function () {
      return Math.round(state.days[dateStr()] || 0);
    },
    /* 오늘(또는 어제까지) 이어진 연속 청취 일수 */
    streak: function () {
      var today = dateStr();
      var cur = today;
      if (!(state.days[today] >= STREAK_MIN_SEC)) {
        cur = shiftDate(today, -1);
        if (!(state.days[cur] >= STREAK_MIN_SEC)) return 0;
      }
      var n = 0;
      var guard = 0;
      while (state.days[cur] >= STREAK_MIN_SEC && guard < 3660) {
        n++;
        cur = shiftDate(cur, -1);
        guard++;
      }
      return n;
    },
    /* 최근 7일(오늘 포함, 오래된 순) 청취 초 */
    week: function () {
      var out = [];
      var today = dateStr();
      for (var i = 6; i >= 0; i--) {
        var d = shiftDate(today, -i);
        out.push({ date: d, sec: Math.round(state.days[d] || 0), dow: ['일', '월', '화', '수', '목', '금', '토'][new Date(d + 'T00:00:00').getDay()] });
      }
      return out;
    },
    totalMin: function () { return Math.floor(state.totalSec / 60); },

    /* ---- 소원 노트 ---- */
    addNote: function (text) {
      text = String(text || '').trim();
      if (!text) return null;
      var note = { id: 'n' + Date.now() + Math.floor(Math.random() * 1000), date: dateStr(), text: text, createdAt: Date.now() };
      state.notes.unshift(note);
      if (state.notes.length > 100) state.notes.length = 100;
      save();
      return note;
    },
    removeNote: function (id) {
      state.notes = state.notes.filter(function (n) { return n.id !== id; });
      save();
    },

    /* ---- 진단 기록 ---- */
    addDiagnosis: function (diag) {
      var rec = Object.assign({ id: 'd' + Date.now() }, diag);
      state.diagnoses.unshift(rec);
      if (state.diagnoses.length > 20) state.diagnoses.length = 20;
      save();
      return rec;
    },
    lastDiagnosis: function () {
      return state.diagnoses[0] || null;
    },

    /* ---- 잠금해제 / 체험 ---- */
    trialActive: function (packId) {
      var t = state.trials[packId];
      return !!(t && t.until > Date.now());
    },
    trialRemainMs: function (packId) {
      var t = state.trials[packId];
      return t && t.until > Date.now() ? t.until - Date.now() : 0;
    },
    unlocked: function (packId) {
      return !!state.unlocks[packId] || api.trialActive(packId);
    },
    owned: function (packId) { return !!state.unlocks[packId]; },
    unlock: function (packId, method) {
      state.unlocks[packId] = { method: method || 'card', at: Date.now() };
      delete state.trials[packId];
      save();
    },
    startTrial: function (packId, hours) {
      state.trials[packId] = { until: Date.now() + (hours || 24) * 3600 * 1000 };
      save();
    },
    /* 프리미엄 주파수 모드 사용 가능 여부 */
    modeAccessible: function (modeId) {
      var M = window.INYEON_MODES[modeId];
      if (!M) return false;
      if (M.free) return true;
      return api.unlocked(M.premiumOf || modeId);
    },

    /* ---- 초기화(테스트용) ---- */
    reset: function () {
      state = defaults();
      save();
    },
    _flush: save
  };

  window.InyeonStore = api;
})();
