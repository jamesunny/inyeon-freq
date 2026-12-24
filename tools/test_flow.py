#!/usr/bin/env python3
"""인연주파수(inyeon-freq) 로컬 E2E 검증 — Playwright
  · 390×844 (iPhone 14) : 홈 · 3대 모드 전환 · Web Audio 재생/일시정지/레이어/타이머 · 탭 파동 ·
      맞춤 진단 · 기록(스트릭·소원 노트) · 프리미엄 시트(미리듣기·프로모·체험·결제) · 리포트 · 이미지 200 · 콘솔 에러 0
  · 390×660 (iOS Safari 짧은 뷰포트) : 하단 버튼 잘림 없음 · 시트/네비 클릭 가능
  · 1320×900 (데스크톱) : 중앙 430px 모바일 프레임
"""
import http.server
import json
import os
import socketserver
import threading
import time

_VL = '/workspace/vendor-libs/root/usr/lib/x86_64-linux-gnu'
if os.path.isdir(_VL):
    os.environ['LD_LIBRARY_PATH'] = _VL + ':/workspace/vendor-libs/root/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get('SHOT_DIR', '/workspace/downloads')
os.makedirs(OUT, exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), lambda *a, **kw: Quiet(*a, directory=ROOT, **kw))
srv.daemon_threads = True
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/index.html'

RESULTS = []


def check(name, cond, extra=''):
    RESULTS.append((name, bool(cond), extra))
    print(('PASS ' if cond else 'FAIL ') + name + ((' — ' + str(extra)) if extra != '' else ''))


JS_HIT = """(sel) => {
  const el = typeof sel === 'string' ? document.querySelector(sel) : sel;
  if (!el) return { ok: false, why: 'missing' };
  const r = el.getBoundingClientRect();
  const vw = window.innerWidth, vh = window.innerHeight;
  const rect = { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), vh };
  if (r.width <= 0 || r.height <= 0) return { ok: false, why: 'zero-size', rect };
  if (r.top < -0.5 || r.left < -0.5 || r.bottom > vh + 0.5 || r.right > vw + 0.5) return { ok: false, why: 'outside-viewport', rect };
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const hit = document.elementFromPoint(x, y);
  const ok = !!(hit && (hit === el || el.contains(hit)));
  return { ok, why: ok ? '' : 'blocked', hit: hit ? (hit.id || hit.className || hit.tagName) : null, rect };
}"""

JS_DBG = "() => window.InyeonApp.debug()"


def hit_ok(page, sel):
    return page.evaluate(JS_HIT, sel)


def wait_until(fn, timeout=8.0, step=0.12):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            if fn():
                return True
        except Exception:
            pass
        time.sleep(step)
    return False


def dbg(page):
    return page.evaluate(JS_DBG)


CLS_INIT = """
window.__cls = 0; window.__clsEntries = [];
try {
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (!e.hadRecentInput) { window.__cls += e.value; window.__clsEntries.push(+e.value.toFixed(4)); }
    }
  }).observe({ type: 'layout-shift', buffered: true });
} catch (e) {}
"""

LEVEL_JS = """async () => {
  const A = window.InyeonAudio;
  if (!A || !A.analyser) return { error: 'no-analyser' };
  const an = A.analyser;
  const buf = new Float32Array(an.fftSize);
  let peak = 0, maxRms = 0, sum = 0, n = 0;
  const t0 = performance.now();
  while (performance.now() - t0 < 1800) {
    an.getFloatTimeDomainData(buf);
    let s = 0;
    for (let i = 0; i < buf.length; i++) { const v = buf[i]; if (Math.abs(v) > peak) peak = Math.abs(v); s += v * v; }
    const r = Math.sqrt(s / buf.length);
    if (r > maxRms) maxRms = r;
    sum += r; n++;
    await new Promise(r => setTimeout(r, 45));
  }
  return {
    peak: +peak.toFixed(4), maxRms: +maxRms.toFixed(4), avgRms: +(sum / n).toFixed(4),
    peakDb: +(20 * Math.log10(peak || 1e-6)).toFixed(1), rmsDb: +(20 * Math.log10(maxRms || 1e-6)).toFixed(1)
  };
}"""


# =====================================================================
# A. 모바일 390×844 — 메인 플로우
# =====================================================================
def run_mobile(browser):
    errors, console_err, bad_resp = [], [], []
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR', is_mobile=True, has_touch=True, device_scale_factor=2)
    ctx.add_init_script(CLS_INIT)
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.on('console', lambda m: console_err.append(m.text) if m.type == 'error' else None)
    page.on('response', lambda r: bad_resp.append(f'{r.status} {r.url}') if r.status >= 400 else None)

    page.goto(URL, wait_until='load')
    page.wait_for_timeout(2200)

    # ---- 타이틀 · 기본 레이아웃 ----
    check('title contains 인연주파수', '인연주파수' in page.title(), page.title())
    check('brand name is 인연주파수', page.inner_text('.brand-name').strip() == '인연주파수', page.inner_text('.brand-name'))
    check('hero title is 인연주파수', page.inner_text('#heroModeName').strip() == '인연주파수', page.inner_text('#heroModeName'))
    check('no horizontal overflow (390×844)', page.evaluate('document.documentElement.scrollWidth - window.innerWidth') <= 2, page.evaluate('document.documentElement.scrollWidth - window.innerWidth'))
    check('dynamic viewport: phone fills 100dvh', page.evaluate('() => Math.abs(document.getElementById("phone").getBoundingClientRect().bottom - window.innerHeight) <= 1 && Math.abs(document.getElementById("phone").getBoundingClientRect().height - window.innerHeight) <= 1'))

    # ---- Phaser 3 CANVAS ----
    check('Phaser 3 game booted', page.evaluate('() => !!(window.__phaserGame && window.__phaserGame.canvas)'))
    check('Phaser version 3.x', page.evaluate('() => window.Phaser && window.Phaser.VERSION && window.Phaser.VERSION.indexOf("3.") === 0'), page.evaluate('() => window.Phaser && window.Phaser.VERSION'))
    check('Phaser renderer is CANVAS', page.evaluate('() => window.__phaserGame.renderer.type === Phaser.CANVAS'), page.evaluate('() => window.__phaserGame ? window.__phaserGame.renderer.type : null'))
    check('Phaser canvas has size', page.evaluate('() => { const c=window.__phaserGame.canvas; const r=c.getBoundingClientRect(); return Math.round(r.width) >= 388 && Math.round(r.height) >= 800; }'), page.evaluate('() => { const c=window.__phaserGame.canvas; const r=c.getBoundingClientRect(); return Math.round(r.width)+"x"+Math.round(r.height); }'))
    check('Phaser scene active (cosmic)', page.evaluate('() => !!(window.__phaserScene && window.__phaserScene.sys.isActive())'))
    check('Phaser scene has goddess + orb + spectrum', page.evaluate('() => { const s=window.__phaserScene; return !!(s.goddess && s.goddess.texture.key === "art-inyeon" && s.orb && s.specGfx); }'))

    # ---- 일러스트 WebP 로드 ----
    imgs = page.evaluate("""() => Array.from(document.querySelectorAll('.mode-card img')).map(i => ({src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth, h: i.naturalHeight}))""")
    check('visible mode-card art <img> loaded (naturalWidth>0)', len(imgs) >= 3 and all(i['ok'] for i in imgs), [(i['src'], i['w'], i['h']) for i in imgs])
    art_check = page.evaluate("""async (files) => { const out = {}; await Promise.all(files.map(f => new Promise(res => { const im = new Image(); im.onload = () => { out[f] = im.naturalWidth + 'x' + im.naturalHeight; res(); }; im.onerror = () => { out[f] = 'ERR'; res(); }; im.src = f; }))); return out; }""",
                              ['assets/art/hero.webp', 'assets/art/mode-inyeon.webp', 'assets/art/mode-jaehoe.webp', 'assets/art/mode-buja.webp', 'assets/art/pack-963.webp', 'assets/art/pack-888.webp', 'assets/art/pack-report.webp', 'assets/art/og.webp'])
    bad = {k: v for k, v in art_check.items() if v == 'ERR'}
    check('all 8 art webp assets load (200)', not bad, bad if bad else list(art_check.values()))
    cls = page.evaluate('() => window.__cls')
    check('CLS ≈ 0 (<= 0.02)', cls <= 0.02, cls)

    # ---- 홈 화면 주요 버튼 뷰포트 내 ----
    for sel, label in [('#playBtn', '재생 버튼'), ('#bottomNav', '하단 네비'), ('#miniPlayer', '미니 플레이어')]:
        h = hit_ok(page, sel)
        check(f'home: {label} inside viewport & clickable', h['ok'], h)
    h = hit_ok(page, '.mode-card[data-mode="inyeon"]')
    check('home: 인연 모드 카드 clickable', h['ok'], h)
    page.screenshot(path=os.path.join(OUT, 'inyeon-home.png'))

    # ---- 3대 모드 전환 (Phaser 씬 + UI 동기화) ----
    r0 = dbg(page)['vibe']['ripples']
    page.click('.mode-card[data-mode="jaehoe"]')
    page.wait_for_timeout(900)
    d = dbg(page)
    check('mode switch → 재회주파수 UI', d['modeId'] == 'jaehoe' and page.inner_text('#heroModeName').strip() == '재회주파수' and page.get_attribute('#phone', 'data-mode') == 'jaehoe', page.inner_text('#heroModeName'))
    check('mode switch → Phaser goddess art swapped to jaehoe', page.evaluate('() => window.__phaserScene.goddess.texture.key') == 'art-jaehoe', page.evaluate('() => window.__phaserScene.goddess.texture.key'))
    check('mode switch → scene mode updated + ripple fired', d['vibe']['mode'] == 'jaehoe' and d['vibe']['ripples'] > r0, d['vibe'])

    page.click('.mode-card[data-mode="buja"]')
    page.wait_for_timeout(700)
    check('mode switch → 부자주파수', dbg(page)['modeId'] == 'buja' and page.inner_text('#heroModeName').strip() == '부자주파수')

    # ---- 재생 (Web Audio) : 부자 모드 재생 → 확인 → 정지 ----
    page.click('#playBtn')
    ok = wait_until(lambda: dbg(page)['playing'] and dbg(page)['audio']['ready'] and dbg(page)['audio']['ctxState'] == 'running', timeout=5)
    check('play: audio context running', ok, dbg(page)['audio'])
    page.wait_for_timeout(1400)
    d = dbg(page)
    check('play: level > 0 (real signal in analyser)', d['level'] > 0.04, d['level'])
    eng = page.evaluate('() => { const A=window.InyeonAudio; return { sched: !!A.schedTimer, step: A.sched ? A.sched.step + A.sched.bar*8 : -1, tones: A.toneNodes.length, pianoActive: A.pianoActive.length, cfg: A.cfg && A.cfg.name, master: A.nodes.master.gain.value, toneBus: A.toneBus.gain.value, pianoBus: A.pianoBus.gain.value, hz: A.settings.hz }; }')
    check('audio: Hz tone layer nodes created', eng['tones'] >= 10, eng['tones'])
    check('audio: felt piano scheduler running', eng['sched'] and eng['cfg'] == '부자주파수', eng)
    check('audio: piano voices sounding', eng['pianoActive'] >= 1, eng['pianoActive'])
    check('audio: layer gains follow settings', eng['toneBus'] > 0.3 and eng['pianoBus'] > 0.4 and eng['master'] > 0.4, eng)
    page.wait_for_timeout(600)

    # ---- 사운드 레이어: 피아노 OFF / 앰비언트 / Hz 볼륨 ----
    page.click('.switch')  # 라벨 클릭 → 체크 해제
    page.wait_for_timeout(400)
    g1 = page.evaluate('() => ({on: window.InyeonAudio.settings.pianoOn, bus: window.InyeonAudio.pianoBus.gain.value})')
    check('layer: piano toggle off → piano bus muted', g1['on'] is False and g1['bus'] < 0.02, g1)
    page.click('.switch')
    page.wait_for_timeout(400)
    g2 = page.evaluate('() => ({on: window.InyeonAudio.settings.pianoOn, bus: window.InyeonAudio.pianoBus.gain.value})')
    check('layer: piano toggle on → piano bus restored', g2['on'] is True and g2['bus'] > 0.4, g2)

    page.click('#ambientGroup .chip[data-ambient="bowl"]')
    page.wait_for_timeout(900)
    amb1 = page.evaluate('() => ({kind: window.InyeonAudio.settings.ambient, nodes: window.InyeonAudio.ambientNodes.length, timers: window.InyeonAudio.ambientTimers.length})')
    check('layer: singing bowl ambient starts', amb1['kind'] == 'bowl' and amb1['nodes'] > 3 and amb1['timers'] >= 1, amb1)
    page.click('#ambientGroup .chip[data-ambient="rain"]')
    page.wait_for_timeout(700)
    amb2 = page.evaluate('() => ({kind: window.InyeonAudio.settings.ambient, nodes: window.InyeonAudio.ambientNodes.length})')
    check('layer: rain ambient starts', amb2['kind'] == 'rain' and amb2['nodes'] >= 6, amb2)

    # Hz 톤 볼륨 슬라이더 (0.55 → 0.20)
    page.evaluate("""() => { const el = document.getElementById('hzVol'); el.value = 20; el.dispatchEvent(new Event('input', {bubbles: true})); }""")
    page.wait_for_timeout(400)
    hzv = page.evaluate('() => ({hz: window.InyeonAudio.settings.hz, bus: window.InyeonAudio.toneBus.gain.value, label: document.getElementById("hzVolVal").textContent})')
    check('layer: pure Hz volume slider changes tone bus', abs(hzv['hz'] - 0.2) < 0.01 and hzv['bus'] < 0.35 and hzv['label'] == '20', hzv)
    page.evaluate("""() => { const el = document.getElementById('hzVol'); el.value = 55; el.dispatchEvent(new Event('input', {bubbles: true})); }""")
    page.wait_for_timeout(300)

    # 오디오 신호 품질(피크·RMS — 클리핑 없이 들릴 만한 레벨인지)
    lv = page.evaluate(LEVEL_JS)
    check('audio: audible level without clipping (peak < 0.99, RMS > -40dB)', lv.get('peak', 1) < 0.99 and lv.get('rmsDb', -99) > -40, lv)

    # ---- 타이머 ----
    page.click('#timerGroup .chip[data-min="3"]')
    page.wait_for_timeout(400)
    t1 = dbg(page)
    check('timer: 3분 chip → remaining ≈ 180s', t1['timerMin'] == 3 and 175 <= t1['remaining'] <= 180, (t1['timerMin'], t1['remaining']))
    check('timer: mini player shows mm:ss', ':' in page.inner_text('#mpRemain'), page.inner_text('#mpRemain'))
    page.click('#timerGroup .chip[data-min="0"]')
    page.wait_for_timeout(300)
    check('timer: ∞ 무한 → shows ∞', page.inner_text('#mpRemain').strip() == '∞', page.inner_text('#mpRemain'))

    # ---- 화면 탭 → 파동 링 + 힐링 파티클 + 확언 문구 ----
    r_before = page.evaluate('() => window.__phaserScene.rippleCount')
    page.mouse.click(70, 200)
    page.wait_for_timeout(350)
    fa = page.locator('.float-affirm').count()
    r_after = page.evaluate('() => window.__phaserScene.rippleCount')
    check('tap: Phaser ripple spawned', r_after > r_before, f'{r_before} -> {r_after}')
    check('tap: affirmation phrase floats up', fa >= 1 and len(page.locator('.float-affirm').first.inner_text().strip()) > 4, fa)

    # ---- 재생 중 모드 전환 ----
    page.click('.mode-card[data-mode="inyeon"]')
    page.wait_for_timeout(1500)
    d2 = dbg(page)
    check('playing: switch mode to 인연 while playing', d2['modeId'] == 'inyeon' and d2['playing'] and d2['audio']['modeId'] == 'inyeon', (d2['modeId'], d2['audio']['modeId']))
    page.evaluate("() => { document.getElementById('mainScroll').scrollTop = 0; }")
    page.wait_for_timeout(900)
    page.screenshot(path=os.path.join(OUT, 'inyeon-play.png'))

    # 지금 재생 중 화면(재회) 확인용 아님 — 부자 모드 스크린샷
    page.click('.mode-card[data-mode="buja"]')
    page.evaluate("() => { document.getElementById('mainScroll').scrollTop = 0; }")
    page.wait_for_timeout(2300)
    d3 = dbg(page)
    check('playing: 부자 모드 audio active', d3['modeId'] == 'buja' and d3['audio']['modeId'] == 'buja' and d3['level'] > 0.03, (d3['audio']['modeId'], round(d3['level'], 3)))
    page.screenshot(path=os.path.join(OUT, 'inyeon-wealth.png'))

    # ---- 일시정지 ----
    page.click('#playBtn')
    page.wait_for_timeout(600)
    d4 = dbg(page)
    check('pause: playing false & audio cleared', (not d4['playing']) and (not d4['audio']['playing']) and d4['audio']['modeId'] is None, d4['audio'])
    check('pause: listen time recorded (>= 5s)', d4['todaySec'] >= 5, d4['todaySec'])
    check('pause: streak counts today (>= 1일)', d4['streak'] >= 1, d4['streak'])

    # ---- 스크롤 → 사운드 레이어 카드 ----
    page.evaluate("() => { document.getElementById('mainScroll').scrollTop = 520; }")
    page.wait_for_timeout(500)
    page.screenshot(path=os.path.join(OUT, 'inyeon-layers.png'))
    h = hit_ok(page, '#masterVol')
    check('home: sound layer sliders reachable after scroll', h['ok'], h)
    page.evaluate("() => { document.getElementById('mainScroll').scrollTop = 0; }")
    page.wait_for_timeout(300)

    # ---- 맞춤 진단 ----
    page.click('#bottomNav [data-nav="diagnose"]')
    page.wait_for_timeout(450)
    check('nav: 진단 view visible', page.is_visible('#view-diagnose'))
    page.fill('#diagName', '형선')
    page.fill('#diagBirth', '1981-11-17')
    page.fill('#diagWish', '좋은 인연을 만나고 싶어요')
    page.fill('#diagInitials', 'J')
    page.click('#diagSubmit')
    page.wait_for_timeout(700)
    res_txt = page.inner_text('#diagResult')
    check('diagnose: result card shows resonance score', '%' in res_txt and '님의 오늘 공명' in res_txt, res_txt[:60].replace('\n', ' | '))
    check('diagnose: recommends a frequency Hz + mode', ('Hz' in res_txt) and ('주파수' in res_txt))
    check('diagnose: today affirmation card rendered', page.locator('#diagResult .affirm-text').count() == 1 and len(page.inner_text('#diagResult .affirm-text')) > 8, page.inner_text('#diagResult .affirm-text'))
    dsex = page.evaluate('() => ({id: window.InyeonApp.state.lastDiag.modeId, score: window.InyeonApp.state.lastDiag.score, life: window.InyeonApp.state.lastDiag.lifePath})')
    check('diagnose: result stored (mode/score/lifePath)', dsex['id'] == 'inyeon' and 62 <= dsex['score'] <= 99 and dsex['life'] == 11, dsex)
    page.screenshot(path=os.path.join(OUT, 'inyeon-diagnose.png'))

    page.click('#resCopy')
    page.wait_for_timeout(400)
    check('diagnose: copy shows toast', ('복사' in page.inner_text('#toast')) or (page.locator('#toast.hide').count() == 0), page.inner_text('#toast'))

    page.click('#resListen')
    page.wait_for_timeout(1500)
    d5 = dbg(page)
    check('diagnose: "이 주파수 듣기" returns home & plays recommended mode', d5['view'] == 'home' and d5['playing'] and d5['modeId'] == 'inyeon' and d5['audio']['ctxState'] == 'running', (d5['view'], d5['modeId'], d5['playing']))
    page.click('#playBtn')
    page.wait_for_timeout(500)

    # ---- 기록 ----
    page.click('#bottomNav [data-nav="record"]')
    page.wait_for_timeout(450)
    check('nav: 기록 view visible', page.is_visible('#view-record'))
    check('record: streak >= 1일', page.inner_text('#streakNum').strip() not in ('0', ''), page.inner_text('#streakNum'))
    check('record: today listen time > 0', page.inner_text('#todayMin').strip() not in ('0분', '0초', ''), page.inner_text('#todayMin'))
    check('record: 7-day chart has 7 columns', page.locator('#weekChart .wk-col').count() == 7, page.locator('#weekChart .wk-col').count())
    page.fill('#noteInput', '이번 주 안에 좋은 소식이 오기를')
    page.click('#noteSave')
    page.wait_for_timeout(400)
    check('record: wish note saved & listed', page.locator('#noteList .note-item').count() == 1 and '좋은 소식' in page.inner_text('#noteList'), page.inner_text('#noteList')[:60])
    saved = page.evaluate('() => JSON.parse(localStorage.getItem("inyeon_freq_v1")).notes.length')
    check('record: wish note persisted in localStorage', saved == 1, saved)
    check('record: diagnosis history listed', '인연주파수' in page.inner_text('#diagHistory'), page.inner_text('#diagHistory')[:60])
    page.screenshot(path=os.path.join(OUT, 'inyeon-record.png'))

    # ---- 프리미엄 ----
    page.click('#bottomNav [data-nav="premium"]')
    page.wait_for_timeout(450)
    check('nav: 프리미엄 view visible', page.is_visible('#view-premium'))
    check('premium: 3 packs listed', page.locator('#packList .pack-card').count() == 3, page.locator('#packList .pack-card').count())
    ptxt = page.inner_text('#packList')
    check('premium: pack names (963/888+40/리포트) & prices/discount', all(k in ptxt for k in ['963Hz 초강력 재회 부스터', '888Hz+40Hz 딥 부자 마인드셋', '맞춤 1:1 파동 리포트', '4,900원', '6,900원', '19,900원', '% OFF']), ptxt[:120].replace('\n', ' | '))
    page.screenshot(path=os.path.join(OUT, 'inyeon-premium.png'))

    # 시트 열기
    page.click('.pack-card[data-pack="p963"] [data-action="open"]')
    page.wait_for_timeout(500)
    check('sheet: p963 unlock sheet opens', page.is_visible('#packSheet') and page.is_visible('#sheetBackdrop'))
    axtxt = page.inner_text('#packSheetBody')
    check('sheet: sample preview + price + pay methods + promo + trial', all(k in axtxt for k in ['30초 미리듣기', '4,900원', '9,900원', '50% OFF', '신용/체크카드', '카카오페이', 'Apple Pay', '프로모 코드', '24시간 체험 열람']), axtxt[:100].replace('\n', ' | '))
    check('sheet: pay method buttons (3)', page.locator('#payMethods .pay-btn').count() == 3)
    h = hit_ok(page, '#payBtn')
    check('sheet: pay button inside viewport & clickable', h['ok'], h)
    page.screenshot(path=os.path.join(OUT, 'inyeon-sheet.png'))

    # 잘못된 프로모 코드
    page.fill('#promoInput', 'WRONGCODE')
    page.click('#promoBtn')
    page.wait_for_timeout(350)
    check('sheet: invalid promo code rejected', '맞지 않' in page.inner_text('#toast'), page.inner_text('#toast'))

    # 30초 미리듣기
    page.click('#previewBtn')
    page.wait_for_timeout(1600)
    d6 = dbg(page)
    check('preview: 30s sample plays premium 963 mode', d6['playing'] and d6['audio']['modeId'] == 'p963' and d6['preview'] and d6['preview']['packId'] == 'p963', (d6['modeId'], d6['preview'], round(d6['level'], 3)))
    check('preview: countdown under 30s', 0 < d6['remaining'] <= 30, d6['remaining'])
    check('preview: sheet closed after starting preview', not page.is_visible('#packSheet'))
    page.click('#playBtn')  # 미리듣기 정지
    page.wait_for_timeout(500)

    # 프로모 코드 LOVE528 → 24시간 체험
    page.click('.pack-card[data-pack="p963"] [data-action="open"]')
    page.wait_for_timeout(450)
    page.fill('#promoInput', 'love528')
    page.click('#promoBtn')
    page.wait_for_timeout(600)
    p963_status = page.get_attribute('.pack-card[data-pack="p963"]', 'data-status')
    check('promo LOVE528 → 963 pack trial unlocked', p963_status == 'trial', p963_status)
    check('promo: sheet shows trial status + listen button', ('체험 열람 중' in page.inner_text('#packSheetBody')) and page.locator('#sheetListen').count() == 1, page.inner_text('#packSheetBody')[:80].replace('\n', ' | '))
    page.click('#sheetListen')
    page.wait_for_timeout(1600)
    d7 = dbg(page)
    check('premium: unlock lets us play 963Hz 재회 부스터', d7['view'] == 'home' and d7['playing'] and d7['modeId'] == 'p963' and d7['audio']['modeId'] == 'p963' and d7['level'] > 0.03, (d7['modeId'], d7['audio']['modeId'], round(d7['level'], 3)))
    check('premium: now card shows 프리미엄 badge', page.inner_text('#nowBadge').strip() == '프리미엄' and 'premium' in (page.get_attribute('#nowBadge', 'class') or ''), page.inner_text('#nowBadge'))
    page.click('#playBtn')
    page.wait_for_timeout(400)

    # 체험 열람 버튼 (p888) → 결제(데모) 잠금해제 → 리포트 결제 → 리포트 보기
    page.click('#bottomNav [data-nav="premium"]')
    page.wait_for_timeout(400)
    page.click('.pack-card[data-pack="p888"] [data-action="open"]')
    page.wait_for_timeout(450)
    page.click('#payMethods .pay-btn[data-pay="kakaopay"]')
    page.wait_for_timeout(150)
    check('sheet: pay method selection toggles', 'active' in (page.get_attribute('#payMethods .pay-btn[data-pay="kakaopay"]', 'class') or ''))
    page.click('#payBtn')
    page.wait_for_timeout(1100)
    check('payment (demo): p888 unlocked & owned', page.get_attribute('.pack-card[data-pack="p888"]', 'data-status') == 'owned', page.get_attribute('.pack-card[data-pack="p888"]', 'data-status'))
    u = page.evaluate('() => JSON.parse(localStorage.getItem("inyeon_freq_v1")).unlocks')
    check('payment (demo): unlock persisted with method kakaopay', 'p888' in u and u['p888']['method'] == 'kakaopay', u)
    page.click('#sheetClose2')
    page.wait_for_timeout(300)

    # 체험 열람 버튼으로 리포트 잠금해제
    page.click('.pack-card[data-pack="report"] [data-action="trial"]')
    page.wait_for_timeout(500)
    check('trial: report pack unlocked via 체험 열람', page.get_attribute('.pack-card[data-pack="report"]', 'data-status') == 'trial')
    page.click('.pack-card[data-pack="report"] [data-action="report"]')
    page.wait_for_timeout(500)
    check('report: 1:1 report sheet opens', page.is_visible('#reportSheet'))
    rtxt = page.inner_text('#reportBody') if page.locator('#reportBody').count() else page.inner_text('#reportSheetBody')
    check('report: has 4 sections + score + listen button', all(k in rtxt for k in ['오늘의 파동 분석', '주파수 처방', '7일 청취 플랜', '나만의 소원 문장', '형선', '%']), rtxt[:100].replace('\n', ' | '))
    h = hit_ok(page, '#reportSheetClose')
    check('report: close button inside viewport & clickable', h['ok'], h)
    page.screenshot(path=os.path.join(OUT, 'inyeon-report.png'))
    page.click('#reportSheetClose')
    page.wait_for_timeout(300)

    # p888 지금 듣기
    page.click('.pack-card[data-pack="p888"] [data-action="play"]')
    page.wait_for_timeout(1600)
    d8 = dbg(page)
    check('premium: p888 (888Hz+40Hz) plays', d8['view'] == 'home' and d8['playing'] and d8['modeId'] == 'p888' and d8['audio']['modeId'] == 'p888' and d8['level'] > 0.03, (d8['modeId'], d8['audio']['modeId'], round(d8['level'], 3)))
    page.click('#playBtn')
    page.wait_for_timeout(500)

    # ---- 에러 검사 ----
    app_err = dbg(page)['errors']
    check('zero app-level errors', len(app_err) == 0, app_err[:3])
    check('zero page errors (mobile)', len(errors) == 0, errors[:3])
    check('zero console errors (mobile)', len(console_err) == 0, console_err[:5])
    check('no 4xx/5xx responses (mobile)', len(bad_resp) == 0, bad_resp[:5])
    ctx.close()


# =====================================================================
# B. iOS Safari 짧은 뷰포트 390×660
# =====================================================================
def run_mobile_short(browser):
    errors, console_err, bad_resp = [], [], []
    ctx = browser.new_context(viewport={'width': 390, 'height': 660}, locale='ko-KR', is_mobile=True, has_touch=True, device_scale_factor=2)
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.on('console', lambda m: console_err.append(m.text) if m.type == 'error' else None)
    page.on('response', lambda r: bad_resp.append(f'{r.status} {r.url}') if r.status >= 400 else None)

    page.goto(URL, wait_until='load')
    page.wait_for_timeout(2000)

    geo = page.evaluate("""() => { const q = s => { const r = document.querySelector(s).getBoundingClientRect(); return {t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height)}; };
      return { vh: innerHeight, vw: innerWidth, phone: q('#phone'), nav: q('#bottomNav'), mp: q('#miniPlayer'), play: q('#playBtn'), hero: q('#heroStage'), mode: q('.mode-row'), scroll: q('#mainScroll') }; }""")
    check('short660: phone fills dynamic viewport (no root scroll)', abs(geo['phone']['b'] - geo['vh']) <= 1 and page.evaluate('document.scrollingElement.scrollHeight - window.innerHeight <= 1'), geo)
    check('short660: bottom nav ends inside viewport', geo['nav']['b'] <= geo['vh'], geo['nav'])
    check('short660: mini player inside viewport above nav', geo['mp']['b'] <= geo['nav']['t'] + 1 and geo['mp']['t'] >= 0, geo['mp'])
    check('short660: play button fully visible & clickable', hit_ok(page, '#playBtn')['ok'], hit_ok(page, '#playBtn'))
    check('short660: hero stage keeps visible height (>= 100)', geo['hero']['h'] >= 100, geo['hero']['h'])
    check('short660: mode row visible on first screen', geo['mode']['b'] <= geo['mp']['t'] + 1 and geo['mode']['t'] >= geo['hero']['t'], geo['mode'])
    for sel, label in [('.mode-card[data-mode="inyeon"]', '인연 카드'), ('.mode-card[data-mode="jaehoe"]', '재회 카드'), ('.mode-card[data-mode="buja"]', '부자 카드')]:
        h = hit_ok(page, sel)
        check(f'short660: {label} clickable without scrolling', h['ok'], h)
    check('short660: no horizontal overflow', page.evaluate('document.documentElement.scrollWidth - window.innerWidth') <= 2)
    page.screenshot(path=os.path.join(OUT, 'inyeon-660-home.png'))

    # 재생 → 하단 잘림 없음 확인
    page.click('.mode-card[data-mode="buja"]')
    page.click('#playBtn')
    page.wait_for_timeout(1800)
    d = dbg(page)
    check('short660: playing buja works', d['playing'] and d['audio']['ctxState'] == 'running' and d['level'] > 0.03, (d['playing'], round(d['level'], 3)))
    check('short660: play button stays in viewport while playing', hit_ok(page, '#playBtn')['ok'])
    page.screenshot(path=os.path.join(OUT, 'inyeon-660-play.png'))
    page.click('#playBtn')
    page.wait_for_timeout(400)

    # 진단 폼: 제출 버튼이 스크롤로 닿아 클릭됨
    page.click('#bottomNav [data-nav="diagnose"]')
    page.wait_for_timeout(400)
    page.fill('#diagName', '형선')
    page.locator('#diagSubmit').scroll_into_view_if_needed()
    page.wait_for_timeout(200)
    h = hit_ok(page, '#diagSubmit')
    check('short660: diagnose submit reachable & clickable', h['ok'], h)
    page.click('#diagSubmit')
    page.wait_for_timeout(600)
    check('short660: diagnose result rendered', '%' in page.inner_text('#diagResult'))

    # 프리미엄 시트: 시트 안의 결제 버튼이 뷰포트 안에서 클릭 가능
    page.click('#bottomNav [data-nav="premium"]')
    page.wait_for_timeout(400)
    page.locator('.pack-card[data-pack="p963"] [data-action="open"]').scroll_into_view_if_needed()
    page.wait_for_timeout(200)
    page.click('.pack-card[data-pack="p963"] [data-action="open"]')
    page.wait_for_timeout(500)
    geo2 = page.evaluate("() => { const r = document.getElementById('packSheet').getBoundingClientRect(); const c = document.getElementById('packSheetClose').getBoundingClientRect(); return { sheetT: Math.round(r.top), sheetB: Math.round(r.bottom), closeT: Math.round(c.top), closeB: Math.round(c.bottom), vh: innerHeight }; }")
    check('short660: sheet fits inside viewport & close button clickable', geo2['sheetB'] <= geo2['vh'] + 1 and geo2['closeB'] <= geo2['vh'] and hit_ok(page, '#packSheetClose')['ok'], geo2)
    page.screenshot(path=os.path.join(OUT, 'inyeon-660-sheet.png'))
    page.click('#packSheetClose')
    page.wait_for_timeout(300)

    # 기록 화면 하단 네비 동작
    page.click('#bottomNav [data-nav="record"]')
    page.wait_for_timeout(400)
    check('short660: record view visible & nav clickable', page.is_visible('#view-record') and hit_ok(page, '#bottomNav [data-nav="home"]')['ok'])

    check('short660: zero page/console errors', len(errors) == 0 and len(console_err) == 0 and len(bad_resp) == 0, (errors[:2], console_err[:2], bad_resp[:2]))
    ctx.close()


# =====================================================================
# C. 데스크톱 1320×900 — 중앙 430px 모바일 프레임
# =====================================================================
def run_desktop(browser):
    errors = []
    ctx = browser.new_context(viewport={'width': 1320, 'height': 900}, locale='ko-KR', device_scale_factor=1)
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.goto(URL, wait_until='load')
    page.wait_for_timeout(2000)
    geo = page.evaluate("""() => { const p = document.getElementById('phone').getBoundingClientRect(); const b = document.body.getBoundingClientRect(); return { w: Math.round(p.width), h: Math.round(p.height), l: Math.round(p.left), r: Math.round(p.right), bw: Math.round(b.width), bh: Math.round(b.height) }; }""")
    check('desktop: phone frame max-width 430 centered', geo['w'] <= 430 and abs((geo['l'] + geo['r']) / 2 - 660) <= 2, geo)
    check('desktop: body fills viewport without scroll', geo['bh'] <= 900 and page.evaluate('document.scrollingElement.scrollHeight - window.innerHeight <= 1'), geo)
    check('desktop: zero page errors', len(errors) == 0, errors[:2])
    page.screenshot(path=os.path.join(OUT, 'inyeon-desktop.png'))
    ctx.close()


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        try:
            print('\n=== A. Mobile 390×844 ===')
            run_mobile(browser)
            print('\n=== B. iOS Safari short 390×660 ===')
            run_mobile_short(browser)
            print('\n=== C. Desktop 1320×900 ===')
            run_desktop(browser)
        finally:
            browser.close()

    fails = [r for r in RESULTS if not r[1]]
    print('\n========== SUMMARY ==========')
    print(f'{len(RESULTS) - len(fails)}/{len(RESULTS)} passed')
    for name, ok, extra in fails:
        print('FAIL:', name, '—', extra)
    import sys
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
