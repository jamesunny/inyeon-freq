# 인연주파수 아트 프롬프트 · 생성 기록

모든 일러스트는 이미지 생성 CLI(`images`)로 생성한 뒤 WebP로 경량화했습니다.
텍스트·워터마크가 없는 원본 PNG는 `/workspace/work/art-src/inyeon-freq/` 에 보관했습니다.

공통 스타일: deep midnight indigo cosmos, cosmic rose-gold / champagne-gold / emerald / violet ribbons,
ethereal Korean healing-app goddess illustration, painterly, soft volumetric glow, no text / no letters / no watermark.

| 파일 | 비율 | 용도 | 프롬프트 요약 |
| --- | --- | --- | --- |
| `hero.webp` | 9:16 | OG·런치 배너·프리로드 | 별빛 우주에 떠 있는 운명의 여신 — 로즈골드·샴페인빛 한복풍 천의, 빛실 리본(로즈·바이올렛·에메랄드), 금빛 오브 |
| `mode-inyeon.webp` | 3:4 | 💘 인연주파수 여신 (Phaser Screen 블렌드) | 로즈골드·복숭아빛 천의의 사랑과 인연의 여신, 빛으로 된 붉은 인연의 실과 하트 별 |
| `mode-jaehoe.webp` | 3:4 | 💞 재회주파수 여신 | 달 아래 바이올렛·라일락 천의의 재회의 여신, 다시 이어지는 보라·분홍 빛실 두 가닥 |
| `mode-buja.webp` | 3:4 | 💰 부자주파수 여신 | 에메랄드·샴페인골드 천의의 풍요의 여신, 빛의 황금나무와 에메랄드 보석 빛 |
| `pack-963.webp` | 1:1 | 프리미엄 963Hz 재회 부스터 | 별빛 연꽃에서 솟는 황금빛 승천 광주, 동심 광환, 빛깃털 |
| `pack-888.webp` | 1:1 | 프리미엄 888Hz+40Hz 딥 부자 마인드셋 | 짙은 에메랄드 산 위 금빛 더블 인피니티 루프, 황금 물방울 빛 |
| `pack-report.webp` | 1:1 | 프리미엄 맞춤 1:1 파동 리포트 | 빛의 심장 포털에서 퍼지는 황금 파동 천체차트, 별자리 문양, 빛 두루마리 |
| `og.webp` | 16:9 | Open Graph / Twitter 카드 | 오른쪽 여신과 금빛 오브, 왼쪽 별빛 우주로 뻗는 로즈·바이올렛·에메랄드 리본 |

## WebP 변환

`PIL (Pillow 13)` · LANCZOS 리샘플 · method=6 · 품질 78~80
- hero 860×1529 (125KB) · mode-* 720×960 (62~75KB) · pack-* 560×560 (34~46KB) · og 1200×675 (46KB)
- 모든 `<img>`에 width/height(또는 CSS 고정 높이)를 지정해 **CLS 0** 을 유지합니다.
