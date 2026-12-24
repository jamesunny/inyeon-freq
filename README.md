# 인연주파수 (Inyeon Frequency)

> 좋은 인연을 끌어당기는 사랑 주파수, 다시 이어지는 재회 주파수, 풍요를 부르는 부자 주파수.
> 528Hz · 639Hz · 432Hz · 888Hz · 741Hz 주파수 톤 위에 따뜻한 펠트 피아노 선율과 싱잉볼/빗소리 앰비언트를 얹은 모바일 힐링 사운드 웹앱.

## 라이브
- Vercel: https://inyeon-freq.vercel.app
- GitHub Pages: https://jamesunny.github.io/inyeon-freq/

## 주요 기능
- **3대 주파수 모드**: 💘 인연주파수(528Hz·639Hz) / 💞 재회주파수(432Hz·639Hz+528Hz) / 💰 부자주파수(888Hz·741Hz)
- **실제 Web Audio API 힐링 사운드 엔진** (`js/audio.js`)
  - 순수 사인파 + 옥타브 + 바이노럴 비트 Hz 톤 레이어 (볼륨 조절)
  - **펠트/로즈 피아노 레이어**: FM tine + 사인 + 트라이앵글 + 2배음 파셜 → 로패스 펠트 필터, 부드러운 어택·긴 릴리즈의 아르페지오 & 코드 패드, 모드별 조성/코드 진행(인연 C·재회 A minor 432Hz 튜닝·부자 D), 생성 IR 리버브 + 핑퐁 딜레이 (ON/OFF · 볼륨)
  - 앰비언트 레이어: 🥣 싱잉볼(비화성 파셜 + 긴 감쇠) / 🌧️ 빗소리(필터드 노이즈 + 느린 스웰) (없음·싱잉볼·빗소리 · 볼륨)
  - 타이머 3분 / 10분 / 30분 / ∞ 무한, iOS Safari 사용자 탭 안에서 `AudioContext.resume()` 언락
- **Phaser 3 (CANVAS) 코스믹 씬** (`js/scene.js`): 모드별 딥 미드나잇 배경, 별빛 파티클, 오라 네뷸라, AnalyserNode 반응형 오라 오브 · 원형 주파수 스펙트럼, 여신 일러스트(Screen 블렌드), 탭 시 파동 링 + 힐링 파티클 + 확언 문구
- **맞춤 주파수 진단** (`js/diagnose.js`): 이름·생년월일·오늘의 소원·상대방 이니셜 → 공명 점수 · 추천 Hz · 오늘의 확언 카드 · 공유/복사
- **기록** (`js/store.js`): 연속 청취 스트릭, 7일 차트, 소원 노트, 최근 진단 기록 (localStorage)
- **프리미엄 주파수 팩**: `963Hz 초강력 재회 부스터` · `888Hz+40Hz 딥 부자 마인드셋` · `맞춤 1:1 파동 리포트`
  - 잠금해제 시트(미리보기·가격/할인·결제 수단·프로모 코드·체험 열람·30초 미리듣기)
  - 프로모 코드: `LOVE528`(963 부스터) · `RICH888`(888+40) · `REPORT1`(리포트) — 24시간 체험 열람
  - ※ 결제는 체험용 데모이며 실제 청구되지 않습니다.

## 구조
```
index.html          모바일 세로뷰 (100dvh + env(safe-area-inset-bottom), 데스크톱 중앙 430px 프레임)
css/app.css         딥 미드나잇 · 코스믹 로즈골드 · 샴페인골드 · 에메랄드 테마
js/modes.js         주파수 모드 · 프리미엄 팩 · 확언 데이터
js/audio.js         Web Audio 힐링 사운드 엔진
js/scene.js         Phaser 3 코스믹 씬
js/diagnose.js      개인 맞춤 주파수 진단 · 리포트 생성
js/store.js         localStorage 상태(기록·설정·잠금해제)
js/app.js           UI 와이어링
vendor/phaser.min.js  Phaser 3.90.0
assets/art/*.webp   생성 일러스트 (PROMPTS.md)
tools/test_flow.py  로컬 Playwright E2E (390×844 · 390×660 · 1320×900)
tools/test_live.py  라이브 검증
```

## 로컬 실행
```
python3 -m http.server 8080
# http://localhost:8080
```
