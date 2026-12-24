/* 인연주파수 — 개인 맞춤 주파수 진단
 * 이름 · 생년월일 · 오늘의 소원 · 상대방 이니셜 → 공명 점수 · 추천 Hz · 오늘의 확언 카드
 */
(function () {
  'use strict';

  function fnv(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function pick(arr, n) { return arr[Math.abs(n) % arr.length]; }

  var KEYWORDS = {
    buja: ['돈', '부자', '재물', '월급', '사업', '투자', '로또', '수익', '풍요', '금전', '대박', '연봉', '창업', '매출', '돈복', '재산', '고소득', '성공'],
    jaehoe: ['재회', '다시', '그사람', '그 사람', '전남', '전여', '이별', '연락', '보고싶', '헤어', '미련', '첫사랑', '돌아', '그리운', '잊지', '다시 만', '용서'],
    inyeon: ['인연', '사랑', '연애', '소개', '만남', '짝', '결혼', '설렘', '썸', '데이트', '좋아하는', '연인', '애인', '첫인상', '운명']
  };

  var ENERGY = {
    inyeon: ['장미빛 끌림 파동', '복숭아빛 설렘 파동', '로즈골드 인연 파동', '다정한 봄빛 파동'],
    jaehoe: ['보랏빛 재회 파동', '달빛 치유 파동', '라벤더 공명 파동', '은하수 회복 파동'],
    buja: ['에메랄드 풍요 파동', '샴페인골드 기회 파동', '황금빛 재물 파동', '초록빛 성장 파동']
  };

  var BEST_TIME = ['오늘 밤 9시~10시', '오늘 밤 10시~11시', '취침 전 11시~12시', '내일 아침 7시~8시', '오늘 저녁 6시~7시', '오늘 오후 2시~3시'];

  var LUCKY_COLOR = {
    inyeon: ['로즈 핑크', '샴페인 골드', '복숭아 코랄', '웜 화이트'],
    jaehoe: ['라벤더 퍼플', '미드나잇 바이올렛', '실버릴락', '문라이트 화이트'],
    buja: ['에메랄드 그린', '샴페인 골드', '딥 틸', '골든 옐로우']
  };

  var LIFE_PATH_TRAIT = {
    1: '스스로 길을 여는 개척자형 — 주도권을 쥘 때 파동이 가장 환해집니다',
    2: '섬세하게 연결하는 조율자형 — 곁의 사람과 공명할 때 큰 힘이 납니다',
    3: '빛과 표현의 예술가형 — 기쁨을 나눌수록 인연과 풍요가 모입니다',
    4: '단단한 토대의 건설자형 — 꾸준함이 가장 큰 주파수가 됩니다',
    5: '자유로운 변화의 모험가형 — 새로운 흐름을 타면 기회가 열립니다',
    6: '사랑과 책임의 수호자형 — 따뜻한 마음이 사람을 모읍니다',
    7: '깊이 탐구하는 지혜자형 — 고요한 집중 속에서 답을 봅니다',
    8: '풍요를 이루는 성취자형 — 큰 그릇으로 균형 있게 이룹니다',
    9: '완성을 향한 치유자형 — 놓아주고 채울 때 가장 맑아집니다',
    11: '높은 직관의 영감형 — 번뜩이는 감각이 길을 밝힙니다',
    22: '큰 꿈을 현실로 만드는 건설형 — 꾸준함이 기적을 이룹니다',
    33: '넘치는 사랑의 스승형 — 베푸는 마음이 세상을 밝힙니다'
  };

  function lifePath(birth) {
    if (!birth) return null;
    var digits = birth.replace(/[^0-9]/g, '');
    if (!digits) return null;
    var sum = 0;
    for (var i = 0; i < digits.length; i++) sum += Number(digits[i]);
    while (sum > 9 && sum !== 11 && sum !== 22 && sum !== 33) {
      var s = 0;
      while (sum > 0) { s += sum % 10; sum = Math.floor(sum / 10); }
      sum = s;
    }
    return sum;
  }

  function scoreModes(text, initials) {
    var scores = { inyeon: 0, jaehoe: 0, buja: 0 };
    var t = String(text || '').replace(/\s+/g, '');
    Object.keys(KEYWORDS).forEach(function (m) {
      KEYWORDS[m].forEach(function (kw) {
        if (t.indexOf(kw.replace(/\s+/g, '')) >= 0) scores[m] += 2;
      });
    });
    if (initials && initials.trim()) {
      scores.inyeon += 1;
      scores.jaehoe += 1;
    }
    return scores;
  }

  function run(input, dateOverride) {
    input = input || {};
    var name = String(input.name || '').trim() || '빛나는 그대';
    var birth = String(input.birth || '').trim();
    var wish = String(input.wish || '').trim();
    var initials = String(input.initials || '').trim();
    var today = dateOverride || window.InyeonStore.dateStr();

    var seedStr = [name, birth, wish, initials.toLowerCase(), today].join('|');
    var h = fnv(seedStr);
    var h2 = fnv(seedStr + '#affirm');

    // 1) 모드 추천
    var sc = scoreModes(wish, initials);
    var max = Math.max(sc.inyeon, sc.jaehoe, sc.buja);
    var modeId;
    if (max === 0) {
      modeId = ['inyeon', 'jaehoe', 'buja'][h % 3];
    } else {
      var tops = Object.keys(sc).filter(function (k) { return sc[k] === max; });
      if (tops.length === 1) modeId = tops[0];
      else {
        // 동점이면 생년월일·오늘 날짜 해시로 결정
        modeId = tops[h % tops.length];
      }
    }
    var M = window.INYEON_MODES[modeId];

    // 2) 공명 점수 (62~98)
    var score = 62 + (h2 % 37);
    // 오늘의 운세 보정: 소원을 적었으면 +4 (최대 99)
    if (wish) score = Math.min(99, score + 4);

    // 3) 수비수(生命數)
    var lp = lifePath(birth);

    // 4) 확언
    var affirmation = M.affirmations[h2 % M.affirmations.length];

    var result = {
      id: 'd' + Date.now(),
      date: today,
      createdAt: Date.now(),
      name: name,
      birth: birth,
      wish: wish,
      initials: initials,
      score: score,
      modeId: modeId,
      modeName: M.name,
      emoji: M.emoji,
      hzLabel: M.hzLabel,
      hz: M.hz.slice(),
      energy: pick(ENERGY[modeId], h),
      bestTime: pick(BEST_TIME, h2),
      luckyColor: pick(LUCKY_COLOR[modeId], h),
      lifePath: lp,
      lifeTrait: lp ? LIFE_PATH_TRAIT[lp] : null,
      affirmation: affirmation,
      guide: M.guide,
      initialsLine: initials ? initials.toUpperCase() + ' 님과의 파동이 ' + (modeId === 'jaehoe' ? '다시 이어지고 있습니다' : '가까워지고 있습니다') : null,
      scores: sc
    };
    result.shareText = buildShareText(result);
    return result;
  }

  function buildShareText(r) {
    var lines = [
      '✦ 인연주파수 — 오늘의 주파수 진단 ✦',
      r.name + '님의 오늘 공명 점수: ' + r.score + '%',
      '추천 주파수: ' + r.modeName + ' (' + r.hzLabel + ')',
      '오늘의 파동: ' + r.energy,
      '오늘의 확언: “' + r.affirmation + '”',
      '추천 청취 시간: ' + r.bestTime
    ];
    if (r.lifePath) lines.push('생명수 ' + r.lifePath + ' — ' + r.lifeTrait);
    lines.push('https://inyeon-freq.vercel.app');
    return lines.join('\n');
  }

  /* 심층 리포트(프리미엄 '맞춤 1:1 파동 리포트') 생성 */
  function buildReport(diag) {
    var d = diag || window.InyeonStore.lastDiagnosis() || run({ name: '빛나는 그대' });
    var M = window.INYEON_MODES[d.modeId] || window.INYEON_MODES.inyeon;
    var pk = window.INYEON_PACKS.filter(function (p) { return p.id === 'report'; })[0];
    var week = window.InyeonStore.week();
    var weekSum = week.reduce(function (a, b) { return a + b.sec; }, 0);
    var scoreTitle = d.score >= 90 ? '매우 높은 공명' : d.score >= 80 ? '높은 공명' : d.score >= 70 ? '안정적인 공명' : '차분히 깨어나는 공명';
    return {
      name: d.name,
      date: d.date,
      modeId: d.modeId,
      modeName: d.modeName,
      hzLabel: d.hzLabel,
      score: d.score,
      scoreTitle: scoreTitle,
      sections: [
        { title: '1. 오늘의 파동 분석', body: d.name + '님의 이름·생년월일' + (d.birth ? '·' + d.birth : '') + '과 ' + d.date + '의 날짜 파동을 겹쳐 보면, 오늘의 공명도는 ' + d.score + '%로 ' + scoreTitle + ' 구간입니다. 가장 잘 맞는 주파수는 ' + d.modeName + ' (' + d.hzLabel + ')이며, ' + d.energy + '이 흐르고 있습니다.' + (d.lifePath ? ' 생명수 ' + d.lifePath + '의 기질 — ' + d.lifeTrait + '.' : '') },
        { title: '2. 주파수 처방', body: '아침에는 741Hz로 직관을 깨우고, 저녁에는 ' + d.hzLabel + '를 5~10분 들어 보세요. 추천 청취 시간은 ' + d.bestTime + '이며, 행운의 색은 ' + d.luckyColor + '입니다. 펠트 피아노 레이어를 켜면 주파수가 더 부드럽게 스며듭니다.' },
        { title: '3. 7일 청취 플랜', body: '1~3일: ' + d.modeName + ' 5분 · 4~5일: 펠트 피아노와 10분 · 6~7일: 오늘의 확언을 소리 내어 읽고 3분. 최근 7일 청취 시간은 ' + Math.round(weekSum / 60) + '분이며, 매일 같은 시간에 들으면 마음의 파동이 안정됩니다.' },
        { title: '4. 나만의 소원 문장', body: '“' + (d.wish ? d.wish + ' — ' : '') + d.affirmation + '” 이 문장을 재생 버튼을 누를 때마다 한 번씩 마음속으로 따라 읽어 보세요.' }
      ],
      plan: pk ? pk.report : []
    };
  }

  window.InyeonDiagnose = { run: run, buildShareText: buildShareText, buildReport: buildReport };
})();
