/* 인연주파수 — Phaser 3 (CANVAS) 코스믹 씬
 *  · 모드별 딥 미드나잇 그라데이션 배경 · 별빛 파티클 · 오라 네뷸라 · 오라 오브
 *  · 사운드 반응형 주파수 파동 링 (AnalyserNode 스펙트럼)
 *  · 여신/수호자 일러스트 (Screen 블렌드로 배경에 융합)
 *  · 탭 시 파동 링 + 힐링 파티클
 */
(function () {
  'use strict';

  var ART = {
    inyeon: 'art-inyeon',
    jaehoe: 'art-jaehoe',
    buja: 'art-buja',
    p963: 'art-jaehoe',
    p888: 'art-buja'
  };

  function hexToRgb(hex) {
    var h = hex.replace('#', '');
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
  }

  function CosmicScene() {
    Phaser.Scene.call(this, { key: 'cosmic' });
    this.modeId = 'inyeon';
    this.rippleCount = 0;
    this.smLevel = 0;
    this._layoutBound = false;
  }
  CosmicScene.prototype = Object.create(Phaser.Scene.prototype);
  CosmicScene.prototype.constructor = CosmicScene;

  CosmicScene.prototype.preload = function () {
    this.load.image('art-inyeon', 'assets/art/mode-inyeon.webp');
    this.load.image('art-jaehoe', 'assets/art/mode-jaehoe.webp');
    this.load.image('art-buja', 'assets/art/mode-buja.webp');
    this.load.on('loaderror', function (file) {
      (window.__inyeonErrors = window.__inyeonErrors || []).push('asset-load-error: ' + (file && file.key));
    });
  };

  /* ---------- 텍스처 생성 ---------- */
  CosmicScene.prototype.makeTextures = function () {
    var t = this.textures;

    // orb: 부드러운 발광 구체
    if (!t.exists('orb')) {
      var oc = t.createCanvas('orb', 256, 256);
      var octx = oc.getContext();
      var g = octx.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.18, 'rgba(255,244,224,0.98)');
      g.addColorStop(0.42, 'rgba(255,214,170,0.55)');
      g.addColorStop(0.72, 'rgba(255,180,150,0.16)');
      g.addColorStop(1, 'rgba(255,160,140,0)');
      octx.fillStyle = g; octx.fillRect(0, 0, 256, 256);
      oc.refresh();
    }

    // glow: 아주 부드러운 오라
    if (!t.exists('glow')) {
      var gc = t.createCanvas('glow', 256, 256);
      var gctx = gc.getContext();
      var gg = gctx.createRadialGradient(128, 128, 0, 128, 128, 128);
      gg.addColorStop(0, 'rgba(255,255,255,0.9)');
      gg.addColorStop(0.35, 'rgba(255,255,255,0.35)');
      gg.addColorStop(1, 'rgba(255,255,255,0)');
      gctx.fillStyle = gg; gctx.fillRect(0, 0, 256, 256);
      gc.refresh();
    }

    // ring: 파동 링
    if (!t.exists('ring')) {
      var rc = t.createCanvas('ring', 256, 256);
      var rctx = rc.getContext();
      rctx.strokeStyle = 'rgba(255,255,255,0.95)';
      rctx.lineWidth = 5;
      rctx.shadowColor = 'rgba(255,255,255,0.9)';
      rctx.shadowBlur = 14;
      rctx.beginPath(); rctx.arc(128, 128, 112, 0, Math.PI * 2); rctx.stroke();
      rctx.strokeStyle = 'rgba(255,255,255,0.35)';
      rctx.lineWidth = 12;
      rctx.beginPath(); rctx.arc(128, 128, 100, 0, Math.PI * 2); rctx.stroke();
      rc.refresh();
    }

    // star: 반짝이는 별
    if (!t.exists('star')) {
      var sc = t.createCanvas('star', 48, 48);
      var sctx = sc.getContext();
      var sg = sctx.createRadialGradient(24, 24, 0, 24, 24, 24);
      sg.addColorStop(0, 'rgba(255,255,255,1)');
      sg.addColorStop(0.25, 'rgba(255,255,255,0.55)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      sctx.fillStyle = sg; sctx.fillRect(0, 0, 48, 48);
      sctx.strokeStyle = 'rgba(255,255,255,0.75)'; sctx.lineWidth = 1.4;
      sctx.beginPath(); sctx.moveTo(24, 5); sctx.lineTo(24, 43); sctx.moveTo(5, 24); sctx.lineTo(43, 24); sctx.stroke();
      sc.refresh();
    }

    // spark: 작은 힐링 입자
    if (!t.exists('spark')) {
      var pc = t.createCanvas('spark', 32, 32);
      var pctx = pc.getContext();
      var pg = pctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      pg.addColorStop(0, 'rgba(255,255,255,1)');
      pg.addColorStop(0.4, 'rgba(255,240,220,0.65)');
      pg.addColorStop(1, 'rgba(255,220,200,0)');
      pctx.fillStyle = pg; pctx.fillRect(0, 0, 32, 32);
      pc.refresh();
    }

    // bg: 모드별 그라데이션 (캔버스는 layout()에서 생성)
  };

  CosmicScene.prototype.drawBg = function (w, h) {
    var cfg = window.INYEON_MODES[this.modeId] || window.INYEON_MODES.inyeon;
    if (!this.bgCanvas || !this.textures.exists('bg')) {
      this.bgCanvas = this.textures.createCanvas('bg', w, h);
    } else if (this.bgCanvas.width !== w || this.bgCanvas.height !== h) {
      // 캔버스 텍스처는 크기 변경 시 재생성
      this.textures.remove('bg');
      this.bgCanvas = this.textures.createCanvas('bg', w, h);
      if (this.bgImage) this.bgImage.setTexture('bg');
    }
    var c = this.bgCanvas;
    var ctx = c.getContext();
    var grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, cfg.bg[0]);
    grad.addColorStop(0.45, cfg.bg[1]);
    grad.addColorStop(1, cfg.bg[2]);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    // 위쪽 은은한 별빛 안개
    var rg = ctx.createRadialGradient(w * 0.5, h * 0.2, 0, w * 0.5, h * 0.2, Math.max(w, h) * 0.7);
    var rgb = hexToRgb(cfg.accent);
    rg.addColorStop(0, 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.14)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
    c.refresh();
    if (this.bgImage) this.bgImage.setDisplaySize(w, h);
  };

  /* ---------- 생성 ---------- */
  CosmicScene.prototype.create = function () {
    var self = this;
    var w = this.scale.width, h = this.scale.height;

    this.makeTextures();
    this.drawBg(w, h);
    this.bgImage = this.add.image(0, 0, 'bg').setOrigin(0, 0).setDisplaySize(w, h).setDepth(0);

    // 별빛 파티클 (정규화 좌표 저장 → resize 시 재배치)
    this.stars = [];
    for (var i = 0; i < 64; i++) {
      var nx = Math.random(), ny = Math.random();
      var img = this.add.image(nx * w, ny * h, 'star')
        .setDepth(1)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.10 + Math.random() * 0.34)
        .setAlpha(0.25 + Math.random() * 0.6);
      img.setData('nx', nx); img.setData('ny', ny);
      this.tweens.add({
        targets: img,
        alpha: { from: img.alpha * 0.35, to: Math.min(1, img.alpha * 1.15) },
        duration: 1400 + Math.random() * 2600,
        yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: Math.random() * 1500
      });
      this.stars.push(img);
    }

    // 오라 네뷸라
    this.nebulas = [];
    var nebCfg = [
      { dx: -0.28, dy: -0.10, s: 2.6, a: 0.20, key: 'glow' },
      { dx: 0.30, dy: 0.05, s: 2.2, a: 0.16, key: 'glow' },
      { dx: 0.0, dy: 0.22, s: 3.0, a: 0.12, key: 'glow' }
    ];
    nebCfg.forEach(function (n, idx) {
      var im = self.add.image(0, 0, n.key).setDepth(2).setBlendMode(Phaser.BlendModes.ADD)
        .setScale(n.s).setAlpha(n.a);
      im.setData('cfg', n); im.setData('idx', idx);
      self.tweens.add({
        targets: im, alpha: { from: n.a * 0.6, to: n.a * 1.25 },
        duration: 5200 + idx * 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
      });
      self.nebulas.push(im);
    });

    // 여신 일러스트 (Screen 블렌드)
    this.goddess = this.add.image(w * 0.5, h * 0.3, ART[this.modeId] || 'art-inyeon')
      .setDepth(3).setBlendMode(Phaser.BlendModes.SCREEN).setAlpha(0.96);
    this.goddess.setData('alphaBase', 0.96);
    this.goddessBaseY = this.goddess.y;

    // 오라 글로우 + 오브
    this.orbGlow = this.add.image(w * 0.5, h * 0.3, 'glow').setDepth(4)
      .setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.32);
    this.orb = this.add.image(w * 0.5, h * 0.3, 'orb').setDepth(5)
      .setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.85);

    // 주파수 스펙트럼 그래픽
    this.specGfx = this.add.graphics().setDepth(6);
    this.specGfx.setBlendMode(Phaser.BlendModes.ADD);

    this.layout();
    this.applyModeColors();

    // 리사이즈 · 스크롤(스테이지 위치) 대응
    this.scale.on('resize', function () { self.layout(); }, this);
    if (!this._layoutBound) {
      this._layoutBound = true;
      window.addEventListener('inyeon-layout', function () { self.layoutStage(); });
    }

    window.__phaserScene = this;
    try {
      window.dispatchEvent(new Event('inyeon-scene-ready'));
    } catch (e) {}
  };

  /* ---------- 레이아웃 ---------- */
  CosmicScene.prototype.measureStage = function () {
    var host = document.getElementById('gameCanvasHost');
    var stage = document.getElementById('heroStage');
    if (!host || !stage) return null;
    var hr = host.getBoundingClientRect();
    var sr = stage.getBoundingClientRect();
    if (sr.width <= 1 || sr.height <= 1) return null;
    return {
      x: sr.left - hr.left,
      y: sr.top - hr.top,
      w: sr.width,
      h: sr.height,
      visible: sr.bottom > hr.top + 10 && sr.top < hr.bottom - 10
    };
  };

  CosmicScene.prototype.layout = function () {
    var w = this.scale.width, h = this.scale.height;
    this.w = w; this.h = h;
    this.drawBg(w, h);
    if (this.bgImage) this.bgImage.setDisplaySize(w, h);
    // 별 위치
    for (var i = 0; i < this.stars.length; i++) {
      var s = this.stars[i];
      s.x = s.getData('nx') * w; s.y = s.getData('ny') * h;
    }
    this.layoutStage();
  };

  CosmicScene.prototype.layoutStage = function () {
    if (!this.w) return;
    var w = this.w, h = this.h;
    var st = this.measureStage();
    var cx, cy, visible = false;
    if (st && st.visible) {
      visible = true;
      cx = st.x + st.w * 0.74;
      cy = st.y + st.h * 0.48;
    } else {
      cx = w * 0.5;
      cy = Math.max(96, h * 0.14);
    }
    this.stageRect = st;
    this.orbCenter = { x: cx, y: cy };
    this.scaleFactor = w / 430;

    // 오브 · 글로우
    this.orb.setPosition(cx, cy);
    this.orbBase = 0.62 * this.scaleFactor * (visible ? 1 : 0.62);
    this.orbGlow.setPosition(cx, cy);
    this.orbGlowBase = 2.1 * this.scaleFactor * (visible ? 1 : 0.62);

    // 여신: 스테이지에 꽉 차게 cover (Screen 블렌드)
    if (this.goddess) {
      if (st && st.w > 1) {
        var tex = this.goddess.texture.getSourceImage();
        var tw = tex.width || 720, th = tex.height || 960;
        var sc = Math.max((st.w / tw) * 1.08, (st.h / th) * 1.05);
        this.goddessBaseScale = sc;
        var dispH = th * sc;
        this.goddess.setScale(sc);
        // 상단(얼굴)이 스테이지 안에 오도록 위쪽 정렬
        this.goddessBaseY = (st.y - 12) + dispH * 0.5;
        this.goddess.setPosition(st.x + st.w * 0.5, this.goddessBaseY);
        this.goddess.setAlpha(visible ? 0.96 : 0);
      } else {
        this.goddess.setAlpha(0);
      }
    }

    // 네뷸라 배치
    if (this.nebulas) {
      for (var i = 0; i < this.nebulas.length; i++) {
        var n = this.nebulas[i], c = n.getData('cfg');
        n.setPosition(cx + c.dx * w, cy + c.dy * (visible ? st.h : 120) * (visible ? 1.4 : 0.8));
        n.setScale(c.s * this.scaleFactor * (visible ? 1 : 0.7));
      }
    }
  };

  /* ---------- 모드 색상 ---------- */
  CosmicScene.prototype.applyModeColors = function () {
    var cfg = window.INYEON_MODES[this.modeId] || window.INYEON_MODES.inyeon;
    this.cfg = cfg;
    var glow = cfg.glow, glow2 = cfg.glow2;
    this.stars.forEach(function (s, i) { s.setTint(i % 3 === 0 ? glow2 : 0xffffff); });
    this.nebulas.forEach(function (n, i) { n.setTint(i === 1 ? glow2 : glow); });
    this.orb.setTint(glow2);
    this.orbGlow.setTint(glow);
  };

  CosmicScene.prototype.setMode = function (modeId) {
    if (!window.INYEON_MODES[modeId]) return;
    var self = this;
    this.modeId = modeId;
    this.drawBg(this.w, this.h);
    this.applyModeColors();

    // 여신 아트 교체 (다르면 크로스페이드)
    var key = ART[modeId] || 'art-inyeon';
    if (this.goddess && this.goddess.texture.key !== key) {
      this.tweens.add({
        targets: this.goddess, alpha: 0, duration: 220, ease: 'Quad.easeOut',
        onComplete: function () {
          self.goddess.setTexture(key);
          self.layoutStage();
          self.tweens.add({ targets: self.goddess, alpha: 0.96, duration: 520, ease: 'Quad.easeIn' });
        }
      });
    }
    // 모드 전환 파동
    if (this.orbCenter) this.tap(this.orbCenter.x, this.orbCenter.y, true);
  };

  /* ---------- 탭 파동 ---------- */
  CosmicScene.prototype.tap = function (x, y, silent) {
    if (!this.cfg) return;
    var self = this;
    var glow = this.cfg.glow, glow2 = this.cfg.glow2;
    var sf = this.scaleFactor || 1;
    this.rippleCount++;
    this.tweens.add({ targets: [this.orb], scale: { from: this.orbBase * 1.18, to: this.orbBase }, duration: 500, ease: 'Quad.easeOut' });

    var rings = [
      { delay: 0, to: 1.55, a: 0.85, tint: glow2 },
      { delay: 140, to: 1.25, a: 0.55, tint: glow },
      { delay: 300, to: 1.95, a: 0.35, tint: glow2 }
    ];
    rings.forEach(function (r) {
      var ring = self.add.image(x, y, 'ring').setDepth(7)
        .setBlendMode(Phaser.BlendModes.ADD).setTint(r.tint)
        .setScale(0.12 * sf).setAlpha(0);
      self.tweens.add({
        targets: ring, scale: r.to * sf, alpha: { from: r.a, to: 0 },
        delay: r.delay, duration: 1150, ease: 'Cubic.easeOut',
        onComplete: function () { ring.destroy(); }
      });
    });

    // 힐링 파티클 (사방으로 퍼지며 떠오름)
    var n = silent ? 8 : 14;
    for (var i = 0; i < n; i++) {
      var ang = Math.random() * Math.PI * 2;
      var dist = 28 + Math.random() * 95 * sf;
      var px = x + Math.cos(ang) * dist * 0.45;
      var py = y + Math.sin(ang) * dist * 0.45;
      var sp = this.add.image(px, py, Math.random() < 0.35 ? 'star' : 'spark').setDepth(7)
        .setBlendMode(Phaser.BlendModes.ADD).setTint(i % 2 ? glow2 : glow)
        .setScale(0.14 + Math.random() * 0.24).setAlpha(0.85);
      this.tweens.add({
        targets: sp,
        x: px + Math.cos(ang) * dist * 0.75,
        y: py + Math.sin(ang) * dist * 0.75 - 24 - Math.random() * 46,
        alpha: 0, scale: 0.04,
        duration: 850 + Math.random() * 650, ease: 'Cubic.easeOut',
        onComplete: (function (img) { return function () { img.destroy(); }; })(sp)
      });
    }
  };

  /* ---------- 프레임 업데이트 ---------- */
  CosmicScene.prototype.update = function (time, delta) {
    var A = window.InyeonAudio;
    var level = (A && A.playing) ? A.getLevel() : 0;
    this.smLevel += (level - this.smLevel) * Math.min(1, delta * 0.008 + 0.04);
    var lv = this.smLevel;
    var breath = 0.5 + 0.5 * Math.sin(time * 0.00105);
    var sf = this.scaleFactor || 1;

    if (this.orb) {
      this.orb.setScale(this.orbBase * (1 + 0.05 * breath + lv * 0.5));
      this.orb.setAlpha(0.72 + 0.16 * breath + lv * 0.34);
    }
    if (this.orbGlow) {
      this.orbGlow.setScale(this.orbGlowBase * (1 + 0.08 * breath + lv * 0.55));
      this.orbGlow.setAlpha(0.24 + 0.10 * breath + lv * 0.3);
    }
    if (this.goddess && this.goddess.alpha > 0.01 && typeof this.goddessBaseY === 'number') {
      this.goddess.y = this.goddessBaseY + Math.sin(time * 0.0011) * 4 * sf;
    }

    // 주파수 스펙트럼 링
    var g = this.specGfx;
    if (!g || !this.orbCenter) return;
    g.clear();
    var cx = this.orbCenter.x, cy = this.orbCenter.y;
    var accent = Phaser.Display.Color.HexStringToColor((this.cfg && this.cfg.accent) || '#ff8fc4').color;
    var accent2 = Phaser.Display.Color.HexStringToColor((this.cfg && this.cfg.accent2) || '#ffd9a8').color;
    var spec = (A && A.playing) ? A.getSpectrum() : null;
    var baseR = 46 * sf;
    var N = 56;
    var rot = time * 0.00025;
    var binCount = spec ? spec.length : 0;

    // 내부 원
    g.lineStyle(1.5, accent, 0.28 + lv * 0.35);
    g.strokeCircle(cx, cy, baseR + 14 * sf + lv * 6 * sf);

    for (var i = 0; i < N; i++) {
      var a = (i / N) * Math.PI * 2 + rot - Math.PI / 2;
      var v;
      if (spec && binCount) {
        // 로그 스케일로 150Hz~3.5kHz 구간 샘플링
        var frac = Math.pow(i / (N - 1), 1.7);
        var bin = Math.min(binCount - 1, Math.floor(5 + frac * 135));
        v = spec[bin] / 255;
        // 반대편도 대칭으로 부드럽게
        var binM = Math.min(binCount - 1, Math.floor(5 + Math.pow((N - 1 - i) / (N - 1), 1.7) * 135));
        v = Math.max(v, spec[binM] / 255 * 0.5);
      } else {
        v = 0.16 + 0.14 * Math.sin(time * 0.0016 + i * 0.55) + 0.08 * Math.sin(time * 0.0007 + i * 1.7);
        v = Math.max(0.04, v);
      }
      var len = (4 + v * 26 + lv * 16) * sf;
      var r1 = baseR + 24 * sf;
      var r2 = r1 + len;
      var x1 = cx + Math.cos(a) * r1, y1 = cy + Math.sin(a) * r1;
      var x2 = cx + Math.cos(a) * r2, y2 = cy + Math.sin(a) * r2;
      var col = (i % 2 === 0) ? accent2 : accent;
      g.lineStyle(Math.max(1.2, 1.6 * sf), col, 0.30 + v * 0.6);
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokePath();
      // 끝점 반짝임
      if (v > 0.28) {
        g.fillStyle(col, 0.55 * Math.min(1, v));
        g.fillCircle(x2, y2, Math.max(1, 1.6 * sf));
      }
    }
  };

  window.InyeonCosmicScene = CosmicScene;
})();
