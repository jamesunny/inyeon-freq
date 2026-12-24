#!/usr/bin/env python3
"""인연주파수 라이브 스모크 검증 — Vercel · GitHub Pages
사용: python3 tools/test_live.py [url ...]
기본값: https://inyeon-freq.vercel.app/  https://jamesunny.github.io/inyeon-freq/
"""
import os
import sys
import time

_VL = '/workspace/vendor-libs/root/usr/lib/x86_64-linux-gnu'
if os.path.isdir(_VL):
    os.environ['LD_LIBRARY_PATH'] = _VL + ':/workspace/vendor-libs/root/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')

from playwright.sync_api import sync_playwright

OUT = os.environ.get('SHOT_DIR', '/workspace/downloads')
os.makedirs(OUT, exist_ok=True)
URLS = sys.argv[1:] or ['https://inyeon-freq.vercel.app/', 'https://jamesunny.github.io/inyeon-freq/']

RESULTS = []


def check(url_tag, name, cond, extra=''):
    RESULTS.append((url_tag, name, bool(cond), extra))
    print(('PASS ' if cond else 'FAIL ') + f'[{url_tag}] ' + name + ((' — ' + str(extra)) if extra != '' else ''))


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


JS_HIT = """(sel) => {
  const el = document.querySelector(sel);
  if (!el) return { ok: false, why: 'missing' };
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return { ok: false, why: 'zero-size' };
  if (r.top < -0.5 || r.left < -0.5 || r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5) return { ok: false, why: 'outside', r: [Math.round(r.top), Math.round(r.bottom), innerHeight] };
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { ok: !!(hit && (hit === el || el.contains(hit))), hit: hit ? (hit.id || hit.className || hit.tagName) : null };
}"""


def run_url(browser, url, tag, shot):
    errors, console_err, bad_resp = [], [], []
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR', is_mobile=True, has_touch=True, device_scale_factor=2)
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.on('console', lambda m: console_err.append(m.text) if m.type == 'error' else None)
    page.on('response', lambda r: bad_resp.append(f'{r.status} {r.url}') if r.status >= 400 else None)

    page.goto(url, wait_until='load')
    page.wait_for_timeout(2600)

    check(tag, 'title contains 인연주파수', '인연주파수' in page.title(), page.title())
    check(tag, 'home rendered (brand + hero + 3 mode cards)', page.inner_text('.brand-name').strip() == '인연주파수' and page.inner_text('#heroModeName').strip() == '인연주파수' and page.locator('.mode-card').count() == 3)
    check(tag, 'Phaser 3 CANVAS scene active', page.evaluate('() => !!(window.__phaserGame && window.__phaserGame.renderer.type === Phaser.CANVAS && window.__phaserScene && window.__phaserScene.sys.isActive())'))
    check(tag, 'goddess art loaded in Phaser', page.evaluate('() => { const s = window.__phaserScene; return !!(s.goddess && s.goddess.texture && s.goddess.texture.getSourceImage && s.goddess.texture.getSourceImage().width > 0); }'))
    imgs = page.evaluate("() => Array.from(document.querySelectorAll('.mode-card img')).map(i => i.complete && i.naturalWidth > 0)")
    check(tag, 'mode art webp loaded', len(imgs) >= 3 and all(imgs), imgs)
    check(tag, 'no horizontal overflow', page.evaluate('document.documentElement.scrollWidth - window.innerWidth') <= 2)
    check(tag, 'play button & bottom nav clickable', page.evaluate(JS_HIT, '#playBtn')['ok'] and page.evaluate(JS_HIT, '#bottomNav')['ok'])
    page.screenshot(path=os.path.join(OUT, shot))

    # 재생 (부자 모드)
    page.click('.mode-card[data-mode="buja"]')
    page.wait_for_timeout(500)
    page.click('#playBtn')
    ok = wait_until(lambda: page.evaluate("() => { const d = window.InyeonApp.debug(); return d.playing && d.audio.ctxState === 'running' && d.level > 0.02 && d.audio.modeId === 'buja'; }"), timeout=8)
    d = page.evaluate('() => window.InyeonApp.debug()')
    check(tag, 'live play: audio context running + signal', ok, (d['audio']['ctxState'], d['audio']['modeId'], round(d['level'], 3)))
    page.wait_for_timeout(5200)
    eng = page.evaluate('() => { const A = window.InyeonAudio; return { sched: !!A.schedTimer, tones: A.toneNodes.length, voices: A.pianoActive.length }; }')
    check(tag, 'live audio: Hz tones + felt piano scheduler', eng['sched'] and eng['tones'] >= 10 and eng['voices'] >= 1, eng)
    page.click('#playBtn')
    page.wait_for_timeout(600)
    check(tag, 'live pause: stopped + listen time recorded', page.evaluate("() => { const d = window.InyeonApp.debug(); return !d.playing && !d.audio.playing && d.todaySec >= 5 && d.streak >= 1; }"), page.evaluate('() => { const d = window.InyeonApp.debug(); return {playing: d.playing, todaySec: d.todaySec, streak: d.streak}; }'))

    # 진단
    page.click('#bottomNav [data-nav="diagnose"]')
    page.wait_for_timeout(400)
    page.fill('#diagName', '형선')
    page.fill('#diagBirth', '1981-11-17')
    page.fill('#diagWish', '좋은 인연을 만나고 싶어요')
    page.click('#diagSubmit')
    page.wait_for_timeout(600)
    rtxt = page.inner_text('#diagResult')
    check(tag, 'live diagnose: score + Hz + affirmation', ('%' in rtxt) and ('Hz' in rtxt) and page.locator('#diagResult .affirm-text').count() == 1, rtxt[:50].replace('\n', ' | '))

    # 프리미엄 시트
    page.click('#bottomNav [data-nav="premium"]')
    page.wait_for_timeout(400)
    check(tag, 'live premium: 3 packs', page.locator('#packList .pack-card').count() == 3)
    page.click('.pack-card[data-pack="p963"] [data-action="open"]')
    page.wait_for_timeout(500)
    stxt = page.inner_text('#packSheetBody')
    check(tag, 'live sheet: price + pay methods + promo + trial + preview', all(k in stxt for k in ['4,900원', '신용/체크카드', '프로모 코드', '24시간 체험 열람', '30초 미리듣기']))
    page.click('#packSheetClose')
    page.wait_for_timeout(300)

    # 기록
    page.click('#bottomNav [data-nav="record"]')
    page.wait_for_timeout(400)
    check(tag, 'live record: streak >= 1 & week chart', page.inner_text('#streakNum').strip() != '0' and page.locator('#weekChart .wk-col').count() == 7, page.inner_text('#streakNum'))

    check(tag, 'zero page errors', len(errors) == 0, errors[:2])
    check(tag, 'zero console errors', len(console_err) == 0, console_err[:3])
    check(tag, 'no 4xx/5xx responses', len(bad_resp) == 0, bad_resp[:3])
    ctx.close()

    # 짧은 뷰포트 390×660
    ctx2 = browser.new_context(viewport={'width': 390, 'height': 660}, locale='ko-KR', is_mobile=True, has_touch=True, device_scale_factor=2)
    p2 = ctx2.new_page()
    errs2 = []
    p2.on('pageerror', lambda e: errs2.append(str(e)))
    p2.goto(url, wait_until='load')
    p2.wait_for_timeout(2200)
    geo = p2.evaluate("""() => { const q = s => { const r = document.querySelector(s).getBoundingClientRect(); return {t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height)}; }; return { vh: innerHeight, nav: q('#bottomNav'), mp: q('#miniPlayer'), play: q('#playBtn') }; }""")
    check(tag, 'short660: nav & mini player inside viewport, play clickable', geo['nav']['b'] <= geo['vh'] and geo['mp']['b'] <= geo['nav']['t'] + 1 and p2.evaluate(JS_HIT, '#playBtn')['ok'] and not errs2, geo)
    ctx2.close()


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        try:
            for i, url in enumerate(URLS):
                tag = 'vercel' if 'vercel.app' in url else ('pages' if 'github.io' in url else f'site{i}')
                shot = f'inyeon-live-{tag}.png'
                print(f'\n=== LIVE {tag}: {url} ===')
                run_url(browser, url, tag, shot)
        finally:
            browser.close()
    fails = [r for r in RESULTS if not r[2]]
    print('\n========== SUMMARY ==========')
    print(f'{len(RESULTS) - len(fails)}/{len(RESULTS)} passed')
    for r in fails:
        print('FAIL:', r[0], r[1], '—', r[3])
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
