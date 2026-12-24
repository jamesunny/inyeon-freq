/* 인연주파수 — Web Audio 힐링 사운드 엔진
 * 구성
 *  - 순수 Hz 톤 레이어 : 모드별 사인파 + 옥타브 + 바이노럴 비트 + 느린 숨쉬기 LFO
 *  - 펠트/로즈 피아노 레이어 : 부드러운 어택 · 긴 릴리즈의 따뜻한 피아노 아르페지오와 코드 패드
 *      · FM(tine) + 사인 + 트라이앵글 + 2배음 파셜 → 로패스 펠트 필터
 *      · 스테레오 리버브(ConvolverNode · 생성 IR) + 핑퐁 딜레이
 *  - 앰비언트 레이어 : 싱잉볼(비화성 파셜 + 긴 감쇠) / 빗소리(필터드 노이즈 + 느린 스웰)
 *  - iOS Safari : 사용자 탭(재생 버튼) 안에서 AudioContext 생성·resume(), 무음 버퍼 언락
 */
(function () {
  'use strict';

  var A4 = 440;
  var MASTER_MAKEUP = 1.55; // 컴프레서 뒤 메이크업 게인(헤드룸 유지하며 기기 스피커에서도 또렷하게)

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function Engine() {
    this.ctx = null;
    this.ready = false;
    this.playing = false;
    this.modeId = null;
    this.cfg = null;
    this.settings = { master: 0.8, hz: 0.55, piano: 0.75, pianoOn: true, ambient: 'none', ambientVol: 0.55 };
    this.nodes = {};
    this.toneNodes = [];
    this.pianoActive = [];     // 현재 울리고 있는 피아노 보이스(빠른 정지용)
    this.ambientNodes = [];
    this.ambientTimers = [];
    this.schedTimer = null;
    this.sched = null;
    this.analyser = null;
    this.timeData = null;
    this.freqData = null;
    this.fadeGain = null;
    this._gen = 0;
    this._fadeTimer = null;
    this._suspendTimer = null;
    this.lastError = null;
  }

  /* ===================== 초기화 ===================== */

  Engine.prototype.isSupported = function () {
    return !!(window.AudioContext || window.webkitAudioContext);
  };

  Engine.prototype.ensure = function () {
    if (this.ctx) return Promise.resolve(this.ctx);
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return Promise.reject(new Error('Web Audio API not supported'));
    var ctx = this.ctx = new AC({ latencyHint: 'playback' });

    /* ---- 마스터 체인: mix → 컴프레서 → master → analyser → 출력 ---- */
    var mix = ctx.createGain(); mix.gain.value = 1;
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 24; comp.ratio.value = 3;
    comp.attack.value = 0.02; comp.release.value = 0.3;
    var master = ctx.createGain(); master.gain.value = 0.0001;
    var analyser = ctx.createAnalyser();
    analyser.fftSize = 2048; analyser.smoothingTimeConstant = 0.82;
    mix.connect(comp); comp.connect(master); master.connect(analyser); analyser.connect(ctx.destination);
    this.analyser = analyser;
    this.timeData = new Uint8Array(analyser.fftSize);
    this.freqData = new Uint8Array(analyser.frequencyBinCount);
    this.nodes = { mix: mix, comp: comp, master: master };

    /* ---- 리버브 (생성 IR) ---- */
    var conv = ctx.createConvolver();
    conv.buffer = this._makeIR(ctx, 3.4, 2.4);
    var revIn = ctx.createGain(); revIn.gain.value = 1.0;
    var revOut = ctx.createGain(); revOut.gain.value = 0.62;
    revIn.connect(conv); conv.connect(revOut); revOut.connect(mix);

    /* ---- 핑퐁 딜레이 ---- */
    var dIn = ctx.createGain(); dIn.gain.value = 0.9;
    var dL = ctx.createDelay(1.5); dL.delayTime.value = 0.40;
    var dR = ctx.createDelay(1.5); dR.delayTime.value = 0.56;
    var fb = ctx.createGain(); fb.gain.value = 0.34;
    var fbLp = ctx.createBiquadFilter(); fbLp.type = 'lowpass'; fbLp.frequency.value = 1700;
    var dOutL = ctx.createGain(); dOutL.gain.value = 0.28;
    var dOutR = ctx.createGain(); dOutR.gain.value = 0.28;
    dIn.connect(dL);
    dL.connect(dOutL);
    dL.connect(dR);
    dR.connect(dOutR);
    dR.connect(fb); fb.connect(fbLp); fbLp.connect(dL);
    if (ctx.createStereoPanner) {
      var panL = ctx.createStereoPanner(); panL.pan.value = -0.65;
      var panR = ctx.createStereoPanner(); panR.pan.value = 0.65;
      dOutL.connect(panL); panL.connect(mix);
      dOutR.connect(panR); panR.connect(mix);
    } else {
      dOutL.connect(mix); dOutR.connect(mix);
    }

    this.revIn = revIn; this.delayIn = dIn;

    /* ---- 레이어 버스 ---- */
    // Hz 톤 버스
    var toneBus = ctx.createGain(); toneBus.gain.value = 0;
    toneBus.connect(mix);
    var toneRev = ctx.createGain(); toneRev.gain.value = 0.3;
    toneBus.connect(toneRev); toneRev.connect(revIn);
    this.toneBus = toneBus;

    // 피아노 버스 → 펠트 로패스 → dry + 리버브 + 딜레이
    var pianoBus = ctx.createGain(); pianoBus.gain.value = 0;
    var pianoLp = ctx.createBiquadFilter(); pianoLp.type = 'lowpass'; pianoLp.frequency.value = 3200; pianoLp.Q.value = 0.4;
    pianoBus.connect(pianoLp); pianoLp.connect(mix); pianoLp.connect(revIn);
    var pianoDelay = ctx.createGain(); pianoDelay.gain.value = 0.55;
    pianoLp.connect(pianoDelay); pianoDelay.connect(dIn);
    this.pianoBus = pianoBus; this.pianoLp = pianoLp;

    // 앰비언트 버스
    var ambBus = ctx.createGain(); ambBus.gain.value = 0;
    ambBus.connect(mix);
    var ambRev = ctx.createGain(); ambRev.gain.value = 0.5;
    ambBus.connect(ambRev); ambRev.connect(revIn);
    this.ambBus = ambBus;

    this.ready = true;
    return Promise.resolve(ctx);
  };

  Engine.prototype._makeIR = function (ctx, seconds, decay) {
    var rate = ctx.sampleRate;
    var len = Math.floor(rate * seconds);
    var buf = ctx.createBuffer(2, len, rate);
    for (var ch = 0; ch < 2; ch++) {
      var data = buf.getChannelData(ch);
      var lp = 0;
      for (var i = 0; i < len; i++) {
        var t = i / len;
        var env = Math.pow(1 - t, decay);
        var white = Math.random() * 2 - 1;
        lp = lp * 0.74 + white * 0.26; // 어둡고 따뜻한 테일
        data[i] = lp * env * 0.65;
      }
    }
    return buf;
  };

  /* iOS Safari 무음 버퍼 언락 + resume */
  Engine.prototype._unlock = function () {
    var ctx = this.ctx;
    if (!ctx) return Promise.resolve();
    try {
      var b = ctx.createBuffer(1, 1, 22050);
      var s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
    } catch (e) {}
    if (ctx.state === 'running') return Promise.resolve();
    try {
      var p = ctx.resume();
      if (p && p.then) return p.catch(function () {});
    } catch (e) {}
    return Promise.resolve();
  };

  /* ===================== 설정 ===================== */

  Engine.prototype.applySettings = function (s) {
    if (s) Object.assign(this.settings, s);
    if (!this.ctx) return;
    var now = this.ctx.currentTime, st = this.settings;
    if (this.playing) {
      this.nodes.master.gain.setTargetAtTime(clamp(st.master * MASTER_MAKEUP, 0, 1.3), now, 0.06);
    }
    this.toneBus.gain.setTargetAtTime(clamp(st.hz, 0, 1) * 1.1, now, 0.06);
    this.pianoBus.gain.setTargetAtTime(st.pianoOn ? clamp(st.piano, 0, 1) : 0, now, 0.08);
    this.ambBus.gain.setTargetAtTime(clamp(st.ambientVol, 0, 1), now, 0.08);
  };

  /* ===================== 재생 / 정지 ===================== */

  Engine.prototype.play = function (modeId) {
    var self = this;
    var M = window.INYEON_MODES[modeId];
    if (!M) return Promise.reject(new Error('unknown mode: ' + modeId));
    return this.ensure().then(function () { return self._unlock(); }).then(function () {
      var ctx = self.ctx;
      self._stopAll(true); // 즉시 정리(잦은 모드 전환 대비)
      self._gen++;
      var gen = self._gen;
      self._fadeTimer = null;

      self.modeId = modeId;
      self.cfg = M;
      self.playing = true;

      // 레이어 볼륨 반영
      var st = self.settings;
      self.toneBus.gain.cancelScheduledValues(ctx.currentTime);
      self.toneBus.gain.value = clamp(st.hz, 0, 1) * 1.1;
      self.pianoBus.gain.cancelScheduledValues(ctx.currentTime);
      self.pianoBus.gain.value = st.pianoOn ? clamp(st.piano, 0, 1) : 0;
      self.ambBus.gain.cancelScheduledValues(ctx.currentTime);
      self.ambBus.gain.value = clamp(st.ambientVol, 0, 1);

      self._startTones(M);
      self._startPiano(M);
      self._startAmbient(st.ambient, M);

      // 마스터 페이드 인
      var g = self.nodes.master.gain;
      g.cancelScheduledValues(ctx.currentTime);
      g.setValueAtTime(0, ctx.currentTime);
      g.linearRampToValueAtTime(clamp(st.master * MASTER_MAKEUP, 0, 1.3), ctx.currentTime + 1.1);

      if (ctx.state !== 'running') { try { ctx.resume(); } catch (e) {} }
      return true;
    }).catch(function (err) {
      self.lastError = String(err && err.message || err);
      self.playing = false;
      throw err;
    });
  };

  Engine.prototype.pause = function () {
    if (!this.playing) return;
    var self = this;
    var ctx = this.ctx;
    this.playing = false;
    this._gen++;
    var gen = this._gen;
    var g = this.nodes.master.gain;
    try {
      g.cancelScheduledValues(ctx.currentTime);
      g.setTargetAtTime(0.0001, ctx.currentTime, 0.07);
    } catch (e) {}
    if (this._fadeTimer) clearTimeout(this._fadeTimer);
    this._fadeTimer = setTimeout(function () {
      if (self._gen === gen) self._stopAll(true);
    }, 420);
  };

  /* 내부 노드 정리 */
  Engine.prototype._stopAll = function (immediate) {
    if (this.schedTimer) { clearInterval(this.schedTimer); this.schedTimer = null; }
    this.sched = null;
    this.ambientTimers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
    this.ambientTimers = [];

    function kill(list) {
      for (var i = 0; i < list.length; i++) {
        var n = list[i];
        try { if (n.stop) n.stop(0); } catch (e) {}
        try { if (n.disconnect) n.disconnect(); } catch (e) {}
      }
      list.length = 0;
    }
    kill(this.toneNodes);
    kill(this.ambientNodes);
    // 피아노 보이스 정리
    for (var pi = 0; pi < this.pianoActive.length; pi++) {
      var v = this.pianoActive[pi];
      try { v.oscs.forEach(function (o) { try { o.stop(0); } catch (e) {} try { o.disconnect(); } catch (e) {} }); } catch (e) {}
      try { v.out.disconnect(); } catch (e) {}
      try { v.lp.disconnect(); } catch (e) {}
    }
    this.pianoActive.length = 0;

    if (this.ctx && this.nodes.master) {
      try { this.nodes.master.gain.cancelScheduledValues(this.ctx.currentTime); this.nodes.master.gain.value = 0.0001; } catch (e) {}
    }
    this.modeId = null;
    this.cfg = null;
  };

  /* ===================== Hz 톤 레이어 ===================== */

  Engine.prototype._startTones = function (M) {
    var ctx = this.ctx, now = ctx.currentTime;
    var layer = ctx.createGain(); layer.gain.value = 1;
    layer.connect(this.toneBus);
    this.toneLayerGain = layer;

    var self = this;
    function track(n) { self.toneNodes.push(n); return n; }

    track(layer);
    var t = 0;
    (M.tones || []).forEach(function (spec) {
      // 기본 사인파
      var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = spec.hz;
      var g = ctx.createGain(); g.gain.value = spec.gain;
      o.connect(g); g.connect(layer);
      o.start(now + t); track(o); track(g);
      // 살짝 디튠된 쌍둥이(느린 비트감)
      var o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = spec.hz; o2.detune.value = (t % 2 ? -4 : 3);
      var g2 = ctx.createGain(); g2.gain.value = spec.gain * 0.32;
      o2.connect(g2); g2.connect(layer);
      o2.start(now + t); track(o2); track(g2);
      t += 0.06;
    });

    // 바이노럴 비트 (좌/우 분리)
    if (M.binaural) {
      var mk = function (hz, pan) {
        var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = hz;
        var g = ctx.createGain(); g.gain.value = 0.030;
        o.connect(g);
        if (ctx.createStereoPanner) {
          var p = ctx.createStereoPanner(); p.pan.value = pan;
          g.connect(p); p.connect(layer); track(p);
        } else {
          g.connect(layer);
        }
        o.start(now + 0.1); track(o); track(g);
      };
      mk(M.binaural.l, -1);
      mk(M.binaural.r, 1);
    }

    // 느린 숨쉬기 LFO (±14%)
    var lfo = ctx.createOscillator(); lfo.frequency.value = 0.075;
    var lg = ctx.createGain(); lg.gain.value = 0.14;
    lfo.connect(lg); lg.connect(layer.gain);
    lfo.start(now); track(lfo); track(lg);
  };

  /* ===================== 펠트 / 로즈 피아노 레이어 ===================== */

  Engine.prototype._noteFreq = function (midi, tuning) {
    return A4 * Math.pow(2, (midi - 69) / 12) * ((tuning || 440) / 440);
  };

  Engine.prototype._playNote = function (midi, when, vel, opts) {
    opts = opts || {};
    var ctx = this.ctx;
    var t = Math.max(when, ctx.currentTime + 0.005);
    var f = this._noteFreq(midi, this.cfg && this.cfg.piano ? this.cfg.piano.tuning : 440);
    var pad = !!opts.pad;
    var dur = pad ? 5.4 : 3.0 + Math.random() * 0.9;
    var attack = pad ? 1.3 : 0.014 + Math.random() * 0.022;

    var out = ctx.createGain();
    out.gain.value = 0.0001;
    out.connect(this.pianoBus);

    // 펠트 로패스: 부드러운 어택과 함께 밝기가 가라앉음
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    var bright = pad ? 760 : (1150 + vel * 1500);
    lp.frequency.setValueAtTime(bright, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(260, bright * 0.34), t + dur * 0.85);
    lp.Q.value = 0.35;
    lp.connect(out);

    // 캐리어(사인) + FM tine + 트라이앵글 바디 + 2배음 파셜
    var o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = f; o1.detune.value = Math.random() * 6 - 3;
    var mod = ctx.createOscillator(); mod.type = 'sine'; mod.frequency.value = f * 2;
    var modG = ctx.createGain();
    modG.gain.setValueAtTime(f * (pad ? 0.12 : 0.45 * vel + 0.08), t);
    modG.gain.exponentialRampToValueAtTime(Math.max(0.01, f * 0.015), t + 0.22);
    mod.connect(modG); modG.connect(o1.frequency);

    var o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f; o2.detune.value = Math.random() * 4 - 2;
    var o3 = ctx.createOscillator(); o3.type = 'sine'; o3.frequency.value = f * 2.001;

    var base = pad ? 0.050 : 0.195 * vel;
    var g1 = ctx.createGain(); g1.gain.value = base;
    var g2 = ctx.createGain(); g2.gain.value = base * 0.20;
    var g3 = ctx.createGain(); g3.gain.value = base * 0.14;
    o1.connect(g1); o2.connect(g2); o3.connect(g3);
    g1.connect(lp); g2.connect(lp); g3.connect(lp);

    // 앰프 엔벨로프: 부드러운 어택 → 긴 감쇠/릴리즈
    var peak = pad ? 0.85 : 1.0;
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(peak, t + attack);
    out.gain.exponentialRampToValueAtTime(pad ? 0.72 : 0.42, t + attack + (pad ? 1.6 : 0.65));
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    [o1, o2, o3, mod].forEach(function (o) { o.start(t); o.stop(t + dur + 0.08); });

    var voice = { out: out, lp: lp, oscs: [o1, o2, o3, mod], end: t + dur + 0.1 };
    this.pianoActive.push(voice);
    var self = this;
    o1.onended = function () {
      try { out.disconnect(); lp.disconnect(); } catch (e) {}
      var i = self.pianoActive.indexOf(voice);
      if (i >= 0) self.pianoActive.splice(i, 1);
    };
  };

  Engine.prototype._startPiano = function (M) {
    if (!M.piano) return;
    var self = this;
    this.sched = { step: 0, bar: 0, nextTime: this.ctx.currentTime + 0.35 };
    this._schedulePiano();
    this.schedTimer = setInterval(function () { self._schedulePiano(); }, 200);
  };

  Engine.prototype._schedulePiano = function () {
    if (!this.playing || !this.sched || !this.cfg || !this.cfg.piano) return;
    var ctx = this.ctx, p = this.cfg.piano;
    var stepDur = 60 / p.tempo / 2; // 8분음표
    var guard = 0;
    while (this.sched.nextTime < ctx.currentTime + 1.0 && guard < 16) {
      guard++;
      var t = this.sched.nextTime;
      var st = this.sched.step, bar = this.sched.bar;
      var chord = p.chords[bar % p.chords.length];

      // 마디 첫 박: 코드 패드 (아주 부드럽게 쌓임)
      if (st === 0) {
        for (var i = 0; i < chord.length; i++) {
          this._playNote(chord[i], t + i * 0.05, 0.7, { pad: true });
        }
      }

      // 아르페지오
      var idx = p.pattern[st % p.pattern.length];
      if (idx >= 0) {
        var ci = idx % 4;
        var oct = idx >= 4 ? 24 : 12;
        var midi = chord[ci] + oct;
        var vel = (st === 0 ? 0.92 : st === 4 ? 0.78 : 0.52 + Math.random() * 0.22);
        if (idx >= 4) vel *= 0.72;
        this._playNote(midi, t, vel);
      }

      // 가끔 반짝이는 멜로디 노트
      if ((st === 3 || st === 6) && ((bar + st) % 3 === 0)) {
        var top = chord[(bar + st) % chord.length] + 24;
        this._playNote(top, t + stepDur * 0.18, 0.46);
      }

      this.sched.step++;
      if (this.sched.step >= 8) { this.sched.step = 0; this.sched.bar++; }
      this.sched.nextTime += stepDur;
    }
  };

  /* ===================== 앰비언트 레이어 ===================== */

  Engine.prototype.setAmbient = function (kind) {
    this.settings.ambient = kind || 'none';
    if (!this.ctx || !this.playing || !this.cfg) return;
    // 기존 앰비언트 정지
    this.ambientTimers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
    this.ambientTimers = [];
    for (var i = 0; i < this.ambientNodes.length; i++) {
      try { if (this.ambientNodes[i].stop) this.ambientNodes[i].stop(0); } catch (e) {}
      try { this.ambientNodes[i].disconnect(); } catch (e) {}
    }
    this.ambientNodes = [];
    this._startAmbient(this.settings.ambient, this.cfg);
  };

  Engine.prototype._startAmbient = function (kind, M) {
    if (!kind || kind === 'none') return;
    if (kind === 'bowl') this._startBowl(M);
    else if (kind === 'rain') this._startRain();
  };

  Engine.prototype._startBowl = function (M) {
    var self = this, ctx = this.ctx;
    var base = (M && M.bowlBase) || 210;
    var track = function (n) { self.ambientNodes.push(n); return n; };
    var layer = ctx.createGain(); layer.gain.value = 1; layer.connect(this.ambBus); track(layer);

    // 은은한 지속 드론
    var d1 = ctx.createOscillator(); d1.type = 'sine'; d1.frequency.value = base / 2;
    var dg = ctx.createGain(); dg.gain.value = 0.030;
    d1.connect(dg); dg.connect(layer); d1.start(); track(d1); track(dg);
    var dlfo = ctx.createOscillator(); dlfo.frequency.value = 0.05;
    var dlg = ctx.createGain(); dlg.gain.value = 0.012;
    dlfo.connect(dlg); dlg.connect(dg.gain); dlfo.start(); track(dlfo); track(dlg);

    function strike(delaySec) {
      var t = ctx.currentTime + (delaySec || 0.05);
      var partials = [[1, 1.0, 12], [2.71, 0.42, 9], [5.15, 0.22, 6], [8.2, 0.10, 4.2]];
      var panBase = Math.random() * 1.1 - 0.55;
      partials.forEach(function (p, i) {
        var o = ctx.createOscillator(); o.type = 'sine';
        o.frequency.value = base * p[0] * (1 + (Math.random() - 0.5) * 0.006);
        var g = ctx.createGain();
        var peak = 0.085 * p[1];
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.03 + i * 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + p[2]);
        o.connect(g);
        if (ctx.createStereoPanner) {
          var pan = ctx.createStereoPanner(); pan.pan.value = clamp(panBase + (i % 2 ? 0.25 : -0.25), -1, 1);
          g.connect(pan); pan.connect(layer); track(pan);
        } else { g.connect(layer); }
        o.start(t); o.stop(t + p[2] + 0.1);
        track(o); track(g);
      });
      // 두 번째 타격음(살짝 늦게, 작게) → 울림의 여운
      self.ambientTimers.push(setTimeout(function () {
        if (self.playing && self.cfg === M && self.settings.ambient === 'bowl') strike(0.05);
      }, (9000 + Math.random() * 6000)));
    }
    strike(0.1);
  };

  Engine.prototype._startRain = function () {
    var ctx = this.ctx, self = this;
    var track = function (n) { self.ambientNodes.push(n); return n; };
    var dur = 3, rate = ctx.sampleRate, len = Math.floor(rate * dur);
    var buf = ctx.createBuffer(2, len, rate);
    for (var ch = 0; ch < 2; ch++) {
      var data = buf.getChannelData(ch), prev = 0;
      for (var i = 0; i < len; i++) {
        var white = Math.random() * 2 - 1;
        prev = prev * 0.35 + white * 0.65;
        data[i] = prev * 0.75 + white * 0.12;
      }
    }
    var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 420;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.Q.value = 0.3;
    var g = ctx.createGain(); g.gain.value = 0.072;
    var lfo = ctx.createOscillator(); lfo.frequency.value = 0.085;
    var lg = ctx.createGain(); lg.gain.value = 0.024;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(this.ambBus);
    src.start(); lfo.start();
    track(src); track(hp); track(lp); track(g); track(lfo); track(lg);

    // 낮게 깔리는 빗소리 방(room) 노이즈
    var src2 = ctx.createBufferSource(); src2.buffer = buf; src2.loop = true; src2.playbackRate.value = 0.82;
    var lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 900;
    var g2 = ctx.createGain(); g2.gain.value = 0.034;
    src2.connect(lp2); lp2.connect(g2); g2.connect(this.ambBus);
    src2.start(); track(src2); track(lp2); track(g2);
  };

  /* ===================== 분석(시각화) ===================== */

  Engine.prototype.getLevel = function () {
    if (!this.analyser || !this.playing) return 0;
    try { this.analyser.getByteTimeDomainData(this.timeData); } catch (e) { return 0; }
    var d = this.timeData, sum = 0, n = 0;
    for (var i = 0; i < d.length; i += 8) { var v = (d[i] - 128) / 128; sum += v * v; n++; }
    if (!n) return 0;
    return clamp(Math.sqrt(sum / n) * 3.4, 0, 1);
  };

  Engine.prototype.getSpectrum = function () {
    if (!this.analyser || !this.playing) return null;
    try { this.analyser.getByteFrequencyData(this.freqData); } catch (e) { return null; }
    return this.freqData;
  };

  Engine.prototype.getState = function () {
    return {
      supported: this.isSupported(),
      ready: this.ready,
      ctxState: this.ctx ? this.ctx.state : 'none',
      playing: this.playing,
      modeId: this.modeId,
      sampleRate: this.ctx ? this.ctx.sampleRate : 0,
      ambient: this.settings.ambient,
      pianoOn: this.settings.pianoOn,
      lastError: this.lastError
    };
  };

  window.InyeonAudio = new Engine();
})();
