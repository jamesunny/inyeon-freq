/* 인연주파수 — 모드 · 프리미엄 팩 · 확언 데이터
 * 3대 무료 주파수(인연·재회·부자) + 2개 프리미엄 주파수 모드 + 3개 프리미엄 팩
 */
(function () {
  'use strict';

  var MODES = {
    inyeon: {
      id: 'inyeon',
      key: 'inyeon',
      free: true,
      name: '인연주파수',
      emoji: '💘',
      short: '인연',
      tagline: '사랑과 끌림의 파동',
      sub: '528Hz 사랑·끌림 + 639Hz 인연 연결',
      hzLabel: '528Hz · 639Hz',
      hz: [528, 639],
      desc: '528Hz 사랑·끌림의 주파수와 639Hz 인연 연결의 주파수가 함께 울려, 좋은 인연과 따뜻한 마음이 가까워지도록 돕습니다. 따뜻한 펠트 피아노 선율이 주파수 위에 은은하게 얹힙니다.',
      accent: '#ff8fc4',
      accent2: '#ffd9a8',
      accentSoft: 'rgba(255,143,196,.18)',
      bg: ['#140a24', '#2b0f33', '#3d1533'],
      glow: 0xff7eb6,
      glow2: 0xffd9a8,
      art: 'assets/art/mode-inyeon.webp',
      guide: '누군가를 떠올리며 3분만 귀를 기울여 보세요. 인연의 파동은 다정한 마음에서 시작됩니다.',
      bowlBase: 210,
      tones: [
        { hz: 528, gain: 0.050, label: '528Hz 사랑·끌림' },
        { hz: 264, gain: 0.044, label: '264Hz 따뜻한 옥타브' },
        { hz: 639, gain: 0.026, label: '639Hz 인연 연결' }
      ],
      binaural: { l: 264, r: 270, beat: 6, label: '6Hz 세타 바이노럴' },
      chips: ['528Hz 사인파', '639Hz 인연', '6Hz 바이노럴', '펠트 피아노', '리버브+딜레이'],
      piano: {
        tempo: 58,
        tuning: 440,
        pattern: [0, 1, 2, 3, 2, 1, 2, 1],
        chords: [
          [48, 52, 55, 59], // Cmaj7
          [45, 52, 55, 60], // Am7
          [41, 48, 52, 57], // Fmaj7
          [43, 50, 57, 59]  // Gadd9
        ]
      },
      affirmations: [
        '나는 좋은 인연을 자연스럽게 끌어당깁니다',
        '다정한 마음이 따뜻한 인연을 불러옵니다',
        '나는 사랑받을 자격이 있고, 사랑을 잘 알아봅니다',
        '나의 미소는 좋은 사람을 내 곁으로 이끕니다',
        '설레는 마음이 오늘의 하루를 빛나게 합니다',
        '진심은 언제나 진심에게 닿습니다',
        '나는 나를 아끼는 만큼 더 깊이 사랑합니다',
        '따뜻한 시선이 아름다운 만남을 만듭니다',
        '오늘, 나에게 맞는 인연이 한 걸음 다가옵니다',
        '나는 편안하고 다정한 사랑 안에 머뭅니다'
      ]
    },

    jaehoe: {
      id: 'jaehoe',
      key: 'jaehoe',
      free: true,
      name: '재회주파수',
      emoji: '💞',
      short: '재회',
      tagline: '내면 치유와 재회의 공명',
      sub: '432Hz 내면 치유 + 639Hz·528Hz 재회 공명',
      hzLabel: '432Hz · 639Hz+528Hz',
      hz: [432, 639, 528],
      desc: '432Hz 내면 치유의 주파수를 바탕으로 639Hz와 528Hz가 잔잔하게 공명합니다. 상처받은 마음을 부드럽게 어루만져, 다시 이어질 수 있는 평온한 힘을 길러 줍니다.',
      accent: '#b79bff',
      accent2: '#f5d9a8',
      accentSoft: 'rgba(183,155,255,.18)',
      bg: ['#0d0a24', '#221048', '#2a1650'],
      glow: 0xa78bfa,
      glow2: 0xf5d9a8,
      art: 'assets/art/mode-jaehoe.webp',
      guide: '그리운 마음을 있는 그대로 느껴 보세요. 재회의 파동은 먼저 나를 다정하게 안아 주는 데서 시작됩니다.',
      bowlBase: 216,
      tones: [
        { hz: 432, gain: 0.052, label: '432Hz 내면 치유' },
        { hz: 216, gain: 0.044, label: '216Hz 깊은 바탕음' },
        { hz: 639, gain: 0.026, label: '639Hz 관계 회복' },
        { hz: 528, gain: 0.024, label: '528Hz 사랑·용서' }
      ],
      binaural: { l: 216, r: 220, beat: 4, label: '4Hz 세타 바이노럴' },
      chips: ['432Hz 치유', '639+528Hz 공명', '4Hz 바이노럴', '펠트 피아노', '리버브+딜레이'],
      piano: {
        tempo: 52,
        tuning: 432,
        pattern: [0, 2, 3, 2, 1, 2, 4, 2],
        chords: [
          [45, 52, 59, 60], // Am9
          [41, 48, 52, 57], // Fmaj7
          [48, 52, 55, 59], // Cmaj7
          [43, 50, 57, 59]  // Gadd9
        ]
      },
      affirmations: [
        '나는 지난 마음을 내려놓고 나를 먼저 사랑합니다',
        '상처는 치유되고, 마음은 다시 맑아집니다',
        '진심은 시간이 지나도 빛을 잃지 않습니다',
        '나는 평온한 마음으로 다시 마주할 용기를 냅니다',
        '놓아줄 것은 놓아주고, 이어질 인연은 이어집니다',
        '오늘의 나는 어제보다 마음이 한 뼘 자랐습니다',
        '나는 용서와 이해로 내 마음을 가볍게 합니다',
        '다시 만날 인연이라면, 가장 좋은 모습으로 만납니다',
        '내 마음의 파동이 잔잔하고 단단해집니다',
        '나는 나의 이야기를 사랑으로 다시 씁니다'
      ]
    },

    buja: {
      id: 'buja',
      key: 'buja',
      free: true,
      name: '부자주파수',
      emoji: '💰',
      short: '부자',
      tagline: '풍요와 기회를 부르는 파동',
      sub: '888Hz 풍요·재물 + 741Hz 직관·기회',
      hzLabel: '888Hz · 741Hz',
      hz: [888, 741],
      desc: '888Hz 풍요·재물의 주파수와 741Hz 직관·기회의 주파수가 맑고 환하게 울립니다. 풍족한 마음과 좋은 기회를 알아보는 감각을 깨워 줍니다.',
      accent: '#6ee7b7',
      accent2: '#ffe08a',
      accentSoft: 'rgba(110,231,183,.18)',
      bg: ['#06141a', '#0b2a2b', '#123a30'],
      glow: 0x34d399,
      glow2: 0xffe08a,
      art: 'assets/art/mode-buja.webp',
      guide: '이미 가진 것에 감사하며 3분을 들어 보세요. 풍요는 감사하는 마음에서 자라납니다.',
      bowlBase: 222,
      tones: [
        { hz: 888, gain: 0.042, label: '888Hz 풍요·재물' },
        { hz: 444, gain: 0.046, label: '444Hz 단단한 바탕음' },
        { hz: 741, gain: 0.028, label: '741Hz 직관·기회' }
      ],
      binaural: { l: 222, r: 230, beat: 8, label: '8Hz 알파 바이노럴' },
      chips: ['888Hz 풍요', '741Hz 직관', '8Hz 바이노럴', '펠트 피아노', '리버브+딜레이'],
      piano: {
        tempo: 62,
        tuning: 440,
        pattern: [0, 1, 2, 3, 4, 2, 3, 2],
        chords: [
          [50, 54, 57, 61], // Dmaj7
          [47, 54, 57, 62], // Bm7
          [43, 50, 54, 59], // Gmaj7
          [45, 52, 54, 59]  // A6
        ]
      },
      affirmations: [
        '나는 풍요를 받아들일 준비가 되어 있습니다',
        '돈과 기회는 나의 성실함을 타고 찾아옵니다',
        '나는 좋은 기회를 알아보는 맑은 직관을 지녔습니다',
        '오늘 하는 일 하나하나가 풍요를 불러옵니다',
        '나는 감사하는 만큼 더 크게 채워집니다',
        '풍요로운 마음이 풍요로운 현실을 만듭니다',
        '나는 내 재능으로 넉넉하고 당당하게 삽니다',
        '좋은 소식과 좋은 거래가 나에게 다가옵니다',
        '나는 베풀수록 더 넉넉해지는 사람입니다',
        '오늘 나에게 맞는 기회가 환하게 문을 엽니다'
      ]
    },

    /* ===== 프리미엄 모드 ===== */
    p963: {
      id: 'p963',
      key: 'p963',
      free: false,
      premiumOf: 'p963',
      name: '963Hz 초강력 재회 부스터',
      emoji: '✨',
      short: '963 재회 부스터',
      tagline: '재회의 문을 여는 가장 높은 주파수',
      sub: '963Hz 각성 + 432Hz 치유 + 639Hz·528Hz 재회 공명',
      hzLabel: '963Hz · 432Hz · 639Hz+528Hz',
      hz: [963, 432, 639, 528],
      desc: '963Hz 각성의 주파수 위에 432Hz 치유음과 639Hz·528Hz 재회 공명이 겹쳐지는 프리미엄 부스터 모드입니다. 한 옥타브 위의 별빛 같은 펠트 피아노가 함께 울립니다.',
      accent: '#ffe9b0',
      accent2: '#cfb3ff',
      accentSoft: 'rgba(255,233,176,.2)',
      bg: ['#1a0f2e', '#3a1a4a', '#241040'],
      glow: 0xffe0a0,
      glow2: 0xcfb3ff,
      art: 'assets/art/mode-jaehoe.webp',
      packArt: 'assets/art/pack-963.webp',
      guide: '가장 그리운 얼굴을 떠올리며, 가장 평온한 마음으로 들어 보세요.',
      bowlBase: 228,
      tones: [
        { hz: 963, gain: 0.038, label: '963Hz 각성·재회 부스터' },
        { hz: 481.5, gain: 0.034, label: '481.5Hz 부드러운 옥타브' },
        { hz: 432, gain: 0.042, label: '432Hz 내면 치유' },
        { hz: 639, gain: 0.022, label: '639Hz 관계 회복' },
        { hz: 528, gain: 0.022, label: '528Hz 사랑·용서' }
      ],
      binaural: { l: 216, r: 220, beat: 4, label: '4Hz 세타 바이노럴' },
      chips: ['963Hz 부스터', '432/639/528Hz', '4Hz 바이노럴', '별빛 하이 피아노', '딥 리버브'],
      piano: {
        tempo: 56,
        tuning: 432,
        pattern: [0, 2, 3, 4, 3, 2, 4, 2],
        chords: [
          [45, 52, 59, 60], // Am9
          [41, 48, 52, 57], // Fmaj7
          [48, 52, 55, 59], // Cmaj7
          [43, 50, 57, 59]  // Gadd9
        ]
      },
      affirmations: [
        '가장 깊은 진심이 가장 환한 빛으로 이어집니다',
        '963Hz의 빛이 나의 재회를 향한 길을 밝힙니다',
        '나는 온전한 나로 서 있을 때 가장 아름답습니다',
        '이어질 인연은 가장 좋은 때에 다시 만납니다',
        '내 마음의 파동이 별빛처럼 맑고 강해집니다',
        '나는 두려움을 내려놓고 사랑을 선택합니다',
        '다시 만난 우리는 서로를 더 깊이 이해합니다',
        '오늘 밤, 나의 소원이 가장 밝은 주파수에 닿습니다'
      ]
    },

    p888: {
      id: 'p888',
      key: 'p888',
      free: false,
      premiumOf: 'p888',
      name: '888Hz+40Hz 딥 부자 마인드셋',
      emoji: '💎',
      short: '888+40Hz 부자',
      tagline: '40Hz 감마파와 888Hz 풍요의 공명',
      sub: '888Hz 풍요 + 741Hz 직관 + 40Hz 감마 바이노럴',
      hzLabel: '888Hz · 741Hz · 40Hz',
      hz: [888, 741, 40],
      desc: '888Hz 풍요와 741Hz 직관의 주파수에 40Hz 감마파 바이노럴 비트를 겹친 딥 부자 마인드셋 모드입니다. 또렷한 집중과 풍요로운 결단력을 위한 드넓은 파동을 만듭니다.',
      accent: '#ffd76e',
      accent2: '#6ee7b7',
      accentSoft: 'rgba(255,215,110,.2)',
      bg: ['#0b1320', '#132a3a', '#2a2416'],
      glow: 0xffd76e,
      glow2: 0x6ee7b7,
      art: 'assets/art/mode-buja.webp',
      packArt: 'assets/art/pack-888.webp',
      guide: '오늘 해낼 일 하나를 떠올리며, 또렷한 마음으로 들어 보세요.',
      bowlBase: 234,
      tones: [
        { hz: 888, gain: 0.038, label: '888Hz 풍요·재물' },
        { hz: 444, gain: 0.040, label: '444Hz 단단한 바탕음' },
        { hz: 741, gain: 0.026, label: '741Hz 직관·기회' },
        { hz: 200, gain: 0.030, label: '40Hz 감마 바이노럴 (200/240Hz)' }
      ],
      binaural: { l: 200, r: 240, beat: 40, label: '40Hz 감마 바이노럴' },
      chips: ['888Hz 풍요', '40Hz 감마파', '741Hz 직관', '브라이트 피아노', '딥 리버브'],
      piano: {
        tempo: 60,
        tuning: 440,
        pattern: [0, 2, 4, 2, 1, 2, 4, 3],
        chords: [
          [50, 54, 57, 61], // Dmaj7
          [47, 54, 57, 62], // Bm7
          [43, 50, 54, 59], // Gmaj7
          [45, 52, 54, 59]  // A6
        ]
      },
      affirmations: [
        '나는 큰 꿈을 담을 만큼 넓은 그릇을 가지고 있습니다',
        '40Hz의 또렷한 집중이 나의 결단을 돕습니다',
        '888Hz의 풍요가 오늘의 선택마다 함께합니다',
        '나는 두려움 없이 큰일을 계획하고 차분히 해냅니다',
        '돈은 나의 가치를 따라 자연스럽게 흐릅니다',
        '오늘의 작은 실행이 내일의 큰 부를 만듭니다',
        '나는 풍요로운 미래를 이미 내 안에 그리고 있습니다',
        '좋은 기회가 나의 직관 앞에 모여듭니다'
      ]
    }
  };

  var PACKS = [
    {
      id: 'p963',
      modeId: 'p963',
      name: '963Hz 초강력 재회 부스터',
      subtitle: '재회의 문을 여는 가장 높은 주파수',
      badge: 'BEST',
      art: 'assets/art/pack-963.webp',
      price: 9900,
      salePrice: 4900,
      discount: 50,
      previewSec: 30,
      trialHours: 24,
      promo: 'LOVE528',
      features: [
        '963Hz 각성 + 432Hz 치유 + 639Hz·528Hz 재회 공명',
        '별빛 하이 피아노 레이어 (432Hz 튜닝)',
        '4Hz 세타 바이노럴 + 딥 리버브',
        '소원 노트 · 재회 확언 8종'
      ],
      desc: '가장 깊은 곳의 진심이 다시 이어지도록, 963Hz 각성 주파수에 재회의 3중 공명을 겹친 프리미엄 부스터입니다.',
      report: [
        ['추천 청취 시간', '취침 전 10분 + 아침 3분'],
        ['파동 처방', '963Hz(3분) → 432Hz(5분) → 639+528Hz(2분) 순서로 들으면 마음이 차분해집니다.'],
        ['오늘의 문장', '가장 깊은 진심이 가장 환한 빛으로 이어집니다.'],
        ['청취 팁', '그리운 사람의 얼굴을 떠올리며 두 번에 나눠 들어 보세요.']
      ]
    },
    {
      id: 'p888',
      modeId: 'p888',
      name: '888Hz+40Hz 딥 부자 마인드셋',
      subtitle: '40Hz 감마파와 888Hz 풍요의 공명',
      badge: '인기',
      art: 'assets/art/pack-888.webp',
      price: 14900,
      salePrice: 6900,
      discount: 54,
      previewSec: 30,
      trialHours: 24,
      promo: 'RICH888',
      features: [
        '888Hz 풍요 + 741Hz 직관 + 40Hz 감마 바이노럴',
        '브라이트 펠트 피아노 · 딥 리버브 레이어',
        '집중과 결단을 위한 40Hz 감마파',
        '부자 확언 8종 · 부자 주파수 모드 상시 해금'
      ],
      desc: '또렷한 집중과 풍요로운 결단력을 위한 프리미엄 모드. 40Hz 감마파가 888Hz 풍요 주파수와 함께 울려 깊은 몰입을 돕습니다.',
      report: [
        ['추천 청취 시간', '오전 업무 시작 3분 + 오후 재충전 5분'],
        ['파동 처방', '888Hz+40Hz(5분) → 741Hz(3분) 순서로 들으면 집중이 또렷해집니다.'],
        ['오늘의 문장', '오늘의 작은 실행이 내일의 큰 부를 만듭니다.'],
        ['청취 팁', '오늘 해낼 일 하나를 소리 내어 말한 뒤 재생하세요.']
      ]
    },
    {
      id: 'report',
      modeId: null,
      name: '맞춤 1:1 파동 리포트',
      subtitle: '나의 이름·생년월일·소원으로 만드는 심층 리포트',
      badge: '1:1',
      art: 'assets/art/pack-report.webp',
      price: 29900,
      salePrice: 19900,
      discount: 33,
      previewSec: 0,
      trialHours: 24,
      promo: 'REPORT1',
      features: [
        '이름·생년월일·소원 기반 심층 파동 분석',
        '오늘의 공명 점수 · 추천 Hz · 최적 청취 시간',
        '7일 청취 플랜 & 주파수 처방',
        '나만의 확언 문장 카드'
      ],
      desc: '이름과 생년월일, 오늘의 소원을 바탕으로 나에게 맞는 주파수 처방과 7일 청취 플랜을 담은 심층 리포트입니다.',
      report: [
        ['심층 분석', '이름·생년월일의 파동 수(生命數)와 오늘의 날짜 파동을 겹쳐 분석했습니다.'],
        ['7일 청취 플랜', '1~3일: 추천 주파수 5분 · 4~5일: 펠트 피아노와 10분 · 6~7일: 소원 문장과 3분'],
        ['주파수 처방', '아침에는 741Hz로 직관을 깨우고, 저녁에는 추천 Hz로 하루를 정리하세요.'],
        ['소원 문장', '“내가 바라는 것은 이미 나에게 맞는 파동으로 다가오고 있습니다.”']
      ]
    }
  ];

  var PAY_METHODS = [
    { id: 'card', name: '신용/체크카드', icon: '💳' },
    { id: 'kakaopay', name: '카카오페이', icon: '🟡' },
    { id: 'applepay', name: 'Apple Pay', icon: '' }
  ];

  window.INYEON_MODES = MODES;
  window.INYEON_PACKS = PACKS;
  window.INYEON_PAY_METHODS = PAY_METHODS;
  window.INYEON_FREE_MODES = ['inyeon', 'jaehoe', 'buja'];
})();
