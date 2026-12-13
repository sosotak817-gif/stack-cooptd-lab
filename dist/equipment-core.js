(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.StackAlkongiEquipment = factory();
})(globalThis, function () {
  'use strict';
  const NAMES = ['낡은', '일반', '강화', '특수', '마도'];
  const GRADES = ['C', 'B', 'A', 'S', 'SS'];
  const STAGES = ['I', 'II', 'III', 'IV'];
  const TYPES = ['대포', '전차'];
  const BONUS = [0,0,0,0,0,0,0,0,0,0,0,0,10,15,20,30,50,75,120,200];
  const FLAT = [
    [25,50,75,100,300,500,700,1000,1500,2000,2500,3000,4000,5000,6000,7000,8500,10000,11500,13000],
    [100,200,300,400,1200,2000,2800,4000,6000,8000,10000,12000,16000,20000,24000,28000,34000,40000,46000,52000]
  ];
  const CATALOG = FLAT.map((flats, type) => flats.map((flat, rank) => {
    const grade = Math.floor(rank / 4);
    return { rank, name: NAMES[grade] + ' ' + TYPES[type] + ' ' + STAGES[rank % 4],
      grade: GRADES[grade], stage: rank % 4 + 1, flat, bonus: BONUS[rank], icon: '/assets/alkongi/' + (type === 0 && rank >= 12 ? 'equipment-cannon-' + rank : 'equipment-' + type + '-' + grade) + '.png' };
  }));
  // Percentages as shown in the game; array entries run from the first visible tier upward.
  // [Lowest rank, ...percentage columns]. Both summon tracks use the same table.
  const TABLE = {
    1: [0,68,15,10,5,1.5,.5],
    2: [0,60.85,18,12,6,2,.75,.4],
    3: [0,53.10,20,15,7,3,1,.6,.3],
    4: [1,52.60,25,15,4,2,.8,.4,.2],
    5: [1,50.70,25,15,5,2.5,1,.5,.25,.05],
    6: [2,50.70,25,15,5,2.5,1,.5,.25,.05],
    7: [3,50.70,25,15,5,2.5,1,.5,.25,.05],
    8: [4,51.88,25,15,5,2,.75,.30,.05,.02],
    9: [5,51.88,25,15,5,2,.75,.30,.05,.02],
    10: [6,51.88,25,15,5,2,.75,.30,.05,.02],
    11: [7,51.88,25,15,5,2,.75,.30,.05,.02],
    12: [8,52.37,25,15,5,2,.50,.10,.02,.01],
    13: [9,52.37,25,15,5,2,.50,.10,.02,.01],
    14: [10,52.37,25,15,5,2,.50,.10,.02,.01],
    15: [11,52.37,25,15,5,2,.50,.10,.02,.01]
  };
  const MAX_LEVEL = 15;
  const SINGLE = 50, BULK = 500, PACK = 100;
  const threshold = level => 100 * (level - 2) * (level - 1);
  const CAP = threshold(MAX_LEVEL + 1);

  function progression(total) {
    if (!Number.isSafeInteger(total) || total < 0 || total > 1e9) throw Error('누적 뽑기 횟수는 0 이상의 정수로 입력해 주세요.');
    const level = 2 + Math.floor((Math.sqrt(1 + total / 25) - 1) / 2);
    const elapsed = total - threshold(level);
    const required = 200 * (level - 1);
    return { level, elapsed, required, remaining: required - elapsed };
  }

  function totalFromProgress(level, count) {
    if (!Number.isSafeInteger(level) || level < 2 || level > 3000) throw Error('소환 레벨은 Lv.2 이상으로 입력해 주세요.');
    if (!Number.isSafeInteger(count) || count < 0 || count >= 200 * (level - 1)) {
      throw Error('Lv.' + level + '의 진행 횟수는 0~' + (200 * (level - 1) - 1) + '회입니다.');
    }
    return threshold(level) + count;
  }

  function odds(level) {
    const row = TABLE[level];
    if (!row) return null;
    const [start, ...pct] = row;
    return pct.map((percent, i) => ({ rank: start + i, percent }));
  }

  // Log probabilities for P(draw rank <= k) avoid underflow or cancellation in rare upgrades.
  const logCdf = new Map(Object.keys(TABLE).map(key => {
    const list = odds(Number(key));
    const normalizer = list.reduce((a, x) => a + x.percent, 0);
    const result = Array.from({ length: 20 }, (_, k) => {
      const upper = list.reduce((a, x) => a + (x.rank > k ? x.percent : 0), 0) / normalizer;
      return Math.log1p(-Math.min(1, upper));
    });
    return [Number(key), result];
  }));

  function effective(type, rank, base) {
    const item = CATALOG[type]?.[rank];
    return item ? (base + item.flat) * (1 + item.bonus / 100) : base;
  }

  function track(type, input) {
    const { total, equipped, base } = input;
    const start = progression(total);
    if (!Number.isInteger(equipped) || equipped < -1 || equipped > 19) throw Error(TYPES[type] + ' 장착 장비를 선택해 주세요.');
    if (!Number.isFinite(base) || base <= 0 || base > 1e15) throw Error(TYPES[type] + ' 장비 제외 기본 수치를 확인해 주세요.');
    const cap = Math.max(0, CAP - total);
    const before = effective(type, equipped, base);
    const deltas = CATALOG[type].map((_, k) => effective(type, k + 1, base) - effective(type, k, base));
    const first = Math.max(0, equipped), noItem = effective(type, 0, base) - base;
    const expected = new Float64Array(cap + 1);
    const improve = new Float64Array(cap + 1);
    expected[0] = before;
    const logs = new Float64Array(19);
    let blockLeft = start.remaining, level = start.level;
    for (let n = 1; n <= cap; n++) {
      if (!blockLeft) { level++; blockLeft = 200 * (level - 1); }
      const row = logCdf.get(level);
      let gain = equipped < 0 ? noItem : 0;
      for (let k = first; k < 19; k++) {
        logs[k] += row[k];
        gain -= deltas[k] * Math.expm1(logs[k]);
      }
      expected[n] = before + gain;
      improve[n] = equipped < 0 ? 1 : equipped === 19 ? 0 : -Math.expm1(logs[equipped]);
      blockLeft--;
    }
    return { type, total, equipped, start, cap, before, expected, improve };
  }

  const cost = n => Math.floor(n / PACK) * BULK + n % PACK * SINGLE;
  function maxAffordable(money, cap, bulkOnly = false) {
    const packs = Math.min(Math.floor(cap / PACK), Math.floor(money / BULK));
    return packs * PACK + (bulkOnly ? 0 :
      Math.min(cap - packs * PACK, Math.floor((money - packs * BULK) / SINGLE)));
  }

  function intervals(total, n) {
    const parts = [];
    while (n > 0) {
      const { level, remaining } = progression(total);
      const span = Math.min(remaining, n);
      parts.push({ level, draws: span });
      total += span;
      n -= span;
    }
    return parts;
  }

  function unlockAdvice(t) {
    if (!t.cap || t.equipped === 19) return null;
    for (let level = t.start.level; level <= MAX_LEVEL; level++) {
      if (!odds(level).some(row => row.rank > t.equipped)) continue;
      const draws = Math.max(0, threshold(level) - t.total) + 1;
      const nextPack = Math.ceil(draws / PACK) * PACK;
      const planned = nextPack <= t.cap && cost(nextPack) < cost(draws) ? nextPack : draws;
      return { level, draws, planned, cost: cost(planned) };
    }
    return null;
  }

  function optimize(input) {
    const { wallet, objective = 'balanced' } = input;
    if (!Number.isSafeInteger(wallet) || wallet < 0 || wallet > 1e9) throw Error('보유 츄르는 0 이상의 정수로 입력해 주세요.');
    if (!['balanced','attack','health'].includes(objective)) throw Error('추천 기준을 선택해 주세요.');
    const [a,h] = [track(0,input.cannon), track(1,input.tank)];
    const tolerance = 1e-12;
    const choose = (budget, bulkOnly, focus = objective) => {
      const capA = focus === 'health' ? 0 : a.cap, capH = focus === 'attack' ? 0 : h.cap;
      const limitA = maxAffordable(budget, capA, bulkOnly);
      const evaluate = (nA, nH) => {
        const attack = a.expected[nA], health = h.expected[nH];
        const score = focus === 'attack' ? attack / a.before : focus === 'health' ? health / h.before : (attack / a.before) * (health / h.before);
        return { draws: [nA,nH], used: cost(nA) + cost(nH), attack, health, score };
      };
      let best = evaluate(0,0);
      for (let nA = 0; nA <= limitA; nA += bulkOnly ? PACK : 1) {
        const attackCost = cost(nA);
        if (attackCost > budget) continue;
        let nH = maxAffordable(budget - attackCost, capH, bulkOnly);
        if (h.expected[nH] <= h.before) nH = 0;
        const x = evaluate(nA,nH);
        if (x.score > best.score + tolerance ||
            (Math.abs(x.score - best.score) <= tolerance && x.used < best.used)) best = x;
      }
      return { ...best, left: budget - best.used };
    };
    const best = choose(wallet, false);
    const bulkOnly = choose(wallet, true);
    return { objective, wallet, best, bulkOnly,
      tracks: [a,h].map((t,i) => {
        const n = best.draws[i];
        return { type:t.type, total:t.total, equipped:t.equipped, start:t.start, cap:t.cap, before:t.before,
          after:t.expected[n], improvementChance:t.improve[n], draws:n, packs:Math.floor(n/PACK),
          singles:n%PACK, used:cost(n), end:progression(t.total+n), intervals:intervals(t.total,n), unlock:unlockAdvice(t) };
      }) };
  }

  return { CATALOG, TYPES, MAX_LEVEL, CAP, SINGLE, BULK, PACK, odds, threshold, progression, totalFromProgress,
    effective, track, cost, maxAffordable, optimize };
});
