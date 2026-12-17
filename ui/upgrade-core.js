/* Independent cost, combat and budget models; no site or game state. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./upgrade-observations.js'));
  else root.StackUpgrade = factory(root.StackUpgradeObservations);
})(globalThis, function (observed) {
  'use strict';
  const UNITS = { '': 1, K: 1e3, M: 1e6, B: 1e9, T: 1e12 };
  const MAX_GOLD = 1e15;
  const STATS = ['공격력', '체력', '치명타 확률', '치명타 피해'];
  const STRATEGIES = { balanced: '균형형', attack: '공격형', survival: '생존형', critical: '올크리형' };
  const PRESETS = [1e6, 5e6, 1e7, 2e7, 5e7, 1e8, 1e9];
  const BUNDLES = [1, 10, 100];
  const CURRENT_LEVELS = observed.current.map(row => row[0]);
  const statGains = observed.current.map(([, value, next]) => Number((next - value).toFixed(6)));
  const DEFAULTS = observed.referenceLevels.map((level, i) => ({
    level, ...statAtLevel(i, level),
    costs: BUNDLES.map(n => observed.prices.find(([stat, at, count]) => stat === i && at === level && count === n)[3])
  }));
  const SEARCH_STEPS = 20;
  const SEARCH_WIDTH = 14;
  const MAX_GREEDY_STEPS = 2500;
  const numberPattern = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;

  function goldParts(raw) {
    const match = /^((?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)\s*([KMBT]?)$/i.exec(String(raw).trim());
    return match ? [match[1].replaceAll(',', ''), match[2].toUpperCase()] : null;
  }

  function parseGold(raw, unit = '') {
    const parts = goldParts(raw);
    if (!parts || !Object.hasOwn(UNITS, unit) || (parts[1] && unit && parts[1] !== unit)) return NaN;
    const [whole, decimal = ''] = parts[0].split('.');
    const places = Math.log10(UNITS[parts[1] || unit]);
    if (/[1-9]/.test(decimal.slice(places))) return NaN;
    const digits = whole + decimal.slice(0, places).padEnd(places, '0');
    const gold = Number(digits);
    return Number.isSafeInteger(gold) && gold <= MAX_GOLD ? gold : NaN;
  }

  function parseNumber(raw) {
    const value = String(raw).trim();
    return numberPattern.test(value) ? Number(value) : NaN;
  }

  function geometric(c, logRate, n) {
    if (!n) return 0;
    return logRate === 0 ? c * n : c * (Math.expm1(logRate * n) / Math.expm1(logRate));
  }

  function fitRate(c, n, target) {
    if (target <= c * n) return 0;
    let low = 0, high = 1;
    while (geometric(c, high, n) < target) high *= 2;
    for (let i = 0; i < 54; i++) {
      const mid = (low + high) / 2;
      if (geometric(c, mid, n) < target) low = mid;
      else high = mid;
    }
    return (low + high) / 2;
  }

  function priceModel(costs) {
    if (costs.length !== 3 || !costs.every(x => Number.isSafeInteger(x) && x > 0 && x <= MAX_GOLD)) {
      throw Error('강화 비용은 1골드 이상의 숫자로 입력해 주세요.');
    }
    const [c, ten, hundred] = costs;
    // Fit both cumulative samples in log space with the observed single price fixed.
    const errorAt = r => [ten, hundred].reduce((sum, target, i) =>
      sum + Math.log(geometric(c, r, BUNDLES[i + 1]) / target) ** 2, 0);
    let low = 0, high = Math.max(fitRate(c, 10, ten), fitRate(c, 100, hundred));
    for (let i = 0; i < 54; i++) {
      const a = (2 * low + high) / 3, b = (low + 2 * high) / 3;
      if (errorAt(a) <= errorAt(b)) high = b;
      else low = a;
    }
    const single = (low + high) / 2;
    const mismatch = Math.max(...[ten, hundred].map((target, i) =>
      Math.abs(geometric(c, single, BUNDLES[i + 1]) / target - 1)));
    const early = fitRate(c, 10, ten);
    const tenth = c * Math.exp(early * 9);
    const tail = hundred - ten;
    // Price at index 10 is fitted from the later sample. If its fitted continuation
    // would decrease the cost of a single purchase, fall back to the global fit.
    const continuous = c * Math.exp(early * 10);
    const tailStart = Math.min(continuous, tail / 90);
    const late = tailStart > 0 ? fitRate(tailStart, 90, tail) : 0;
    const inconsistent = ten < 10 * c || tail + 1e-6 < 90 * tenth;
    const split = mismatch > .015 && !inconsistent;
    const rawRange = (start, count) => {
      if (!count) return 0;
      if (!split) return geometric(c * Math.exp(single * start), single, count);
      const first = Math.max(0, Math.min(count, 10 - start));
      const prior = first ? geometric(c * Math.exp(early * start), early, first) : 0;
      const rest = count - first;
      return prior + (rest ? geometric(tailStart * Math.exp(late * Math.max(0, start - 10)), late, rest) : 0);
    };
    // Ceil cumulative cost once per stat; differences remain consistent across stages.
    const total = n => {
      const raw = rawRange(0, n);
      if (!Number.isFinite(raw) || raw > MAX_GOLD) return Infinity;
      const nearest = Math.round(raw);
      return Math.abs(raw - nearest) <= 1e-7 ? nearest : Math.ceil(raw);
    };
    const samples = BUNDLES.map((n, i) => {
      const estimate = rawRange(0, n);
      return { n, observed: costs[i], estimate, error: estimate / costs[i] - 1 };
    });
    return { total, rawRange, samples, rates: split ? [early, late] : [single], split, inconsistent };
  }

  function mergeObservations(base, additions = []) {
    const rows = new Map();
    for (const row of [...base, ...additions]) {
      if (!Array.isArray(row) || row.length !== 4) throw Error('관측 가격 형식을 확인해 주세요.');
      const [stat, level, count, gold] = row;
      if (!Number.isInteger(stat) || stat < 0 || stat >= STATS.length ||
          !Number.isSafeInteger(level) || level < 0 || level > MAX_GOLD ||
          !BUNDLES.includes(count) || !Number.isSafeInteger(gold) || gold < count || gold > MAX_GOLD) {
        throw Error('스탯, 레벨, 버튼 횟수와 양의 골드 가격을 확인해 주세요.');
      }
      rows.set([stat, level, count].join(':'), row.slice());
    }
    const result = [...rows.values()].sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
    for (let i = 1; i < result.length; i++) {
      const [stat,, count, gold] = result[i];
      const [prevStat,, prevCount, prevGold] = result[i - 1];
      if (stat === prevStat && count === prevCount && gold < prevGold) {
        throw Error(STATS[stat] + ' ×' + count + ': 높은 레벨의 가격이 더 낮습니다. 같은 스탯과 버튼의 화면인지 확인해 주세요.');
      }
    }
    return result;
  }

  function neighboring(rows, level) {
    let low = 0, high = rows.length;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (rows[mid][0] <= level) low = mid + 1;
      else high = mid;
    }
    return [rows[low - 1], rows[low]];
  }

  function linearSeed(stat, level, observations) {
    const defaultStat = DEFAULTS[stat];
    const byBundle = new Map(BUNDLES.map(n => [n, []]));
    for (const [i, at, n, cost] of observations) if (i === stat) byBundle.get(n).push([at, cost]);
    const single = byBundle.get(1);
    // The known per-click cost is the anchor. x10/x100 are separate measured
    // totals, not fictitious single-click observations or undisclosed discounts.
    if (!single.length) throw Error(STATS[stat] + ': ×1 기준 가격이 필요합니다.');
    const first = single[0], last = single.at(-1);
    const atDefault = n => byBundle.get(n).find(([at]) => at === defaultStat.level)?.[1] ?? defaultStat.costs[BUNDLES.indexOf(n)];
    const base = atDefault(1), ten = atDefault(10), hundred = atDefault(100);
    const averageSlope = (n, total) => 2 * (total - n * base) / (n * (n - 1));
    const slope10 = averageSlope(10, ten), slope100 = averageSlope(100, hundred);
    const edge = base + Math.max(0, slope10) * 10;
    const tailSlope = 2 * (hundred - ten - 90 * edge) / (90 * 89);
    const split = slope10 >= 0 && tailSlope >= 0;
    const startSlope = split ? slope10 : Math.max(0, slope100);
    const endSlope = split ? tailSlope : startSlope;
    const deltaBetween = (a, b) => (b[1] - a[1]) / (b[0] - a[0]);
    const hasMeasuredSlope = single.length > 1;
    const leftSlope = hasMeasuredSlope ? deltaBetween(first, single[1]) : startSlope;
    const recentSlope = hasMeasuredSlope ? deltaBetween(single.at(-2), last) : startSlope;
    // Direct x1 observations win near the current level. If they cover only
    // the first part of the reference batch, keep the x100 anchor for the tail.
    const cut = defaultStat.level + 10;
    const nearby = hasMeasuredSlope && last[0] > defaultStat.level && last[0] <= cut;
    let firstTen = 0;
    if (nearby) {
      for (let at = defaultStat.level; at < cut; at++) {
        const [left, right] = neighboring(single, at);
        firstTen += right ? left[1] + (at - left[0]) * deltaBetween(left, right)
          : last[1] + (at - last[0]) * recentSlope;
      }
    }
    const tailStart = last[1] + (cut - last[0]) * recentSlope;
    const inferredTail = (hundred - firstTen - 90 * tailStart) / 4005;
    const useTail = nearby && inferredTail >= 0;
    // A complete newer screenshot sets the projection from its own level
    // onward. Measured singles still control the preceding intervals.
    const latestTen = byBundle.get(10).find(([at]) => at === last[0])?.[1];
    const latestHundred = byBundle.get(100).find(([at]) => at === last[0])?.[1];
    const latestSlope = (latestTen - 10 * last[1]) / 45;
    const latestEdge = last[1] + 10 * latestSlope;
    const latestTailSlope = (latestHundred - latestTen - 90 * latestEdge) / 4005;
    const latestFit = last[0] > defaultStat.level && latestSlope >= 0 && latestTailSlope >= 0;
    const rightSlope = latestFit ? latestTailSlope : useTail ? inferredTail : hasMeasuredSlope ? recentSlope : endSlope;
    const breakpoint = latestFit ? last[0] + 10 : !hasMeasuredSlope || useTail ? Math.max(last[0], cut) : last[0];
    const localSlope = latestFit ? latestSlope : hasMeasuredSlope ? recentSlope : startSlope;

    function reference(at, n) {
      const [left, right] = neighboring(byBundle.get(n) || [], at);
      if (left?.[0] === at) return { gold: left[1], mode: 'observed' };
      if (left && right) {
        return { gold: Math.round(left[1] + (right[1] - left[1]) * ((at - left[0]) / (right[0] - left[0]))), mode: 'interpolated' };
      }
      return null;
    }

    function linear(at, count, anchor, slope) {
      if (!count) return 0;
      const start = anchor[1] + (at - anchor[0]) * slope;
      if (slope <= 0) return Math.max(1, start) * count;
      const atMinimum = Math.max(0, Math.min(count, Math.ceil((1 - start) / slope)));
      const fitCount = count - atMinimum;
      return atMinimum + fitCount * (start + slope * atMinimum) + slope * fitCount * (fitCount - 1) / 2;
    }

    function projection(at, count) {
      const before = Math.max(0, Math.min(count, breakpoint - at));
      const afterStart = at + before;
      const tailAnchor = [breakpoint, last[1] + (breakpoint - last[0]) * localSlope];
      return linear(at, before, last, localSlope) + linear(afterStart, count - before, tailAnchor, rightSlope);
    }

    function rawRange(start, count) {
      let at = level + start, remaining = count, cost = 0;
      while (remaining > 0) {
        if (at < first[0]) {
          const span = Math.min(remaining, first[0] - at);
          cost += linear(at, span, first, leftSlope);
          at += span;
          remaining -= span;
        } else if (at >= last[0]) {
          return cost + projection(at, remaining);
        } else {
          const [left, right] = neighboring(single, at);
          const span = Math.min(remaining, right[0] - at);
          const delta = (right[1] - left[1]) / (right[0] - left[0]);
          cost += span * (left[1] + delta * (at - left[0])) + delta * span * (span - 1) / 2;
          at += span;
          remaining -= span;
        }
      }
      return cost;
    }

    function total(n) {
      const raw = rawRange(0, n);
      if (!Number.isFinite(raw) || raw > MAX_GOLD) return Infinity;
      const nearest = Math.round(raw);
      return Math.abs(raw - nearest) < 1e-7 ? nearest : Math.ceil(raw);
    }

    const samples = BUNDLES.map(n => {
      const ref = reference(level, n);
      const estimate = rawRange(0, n);
      return { n, observed: ref?.gold, referenceMode: ref?.mode, estimate,
        error: ref ? estimate / ref.gold - 1 : null };
    });
    return { calibrated: true, total, rawRange, reference, samples, slope10, slope100, leftSlope, rightSlope,
      projectionStartSlope: localSlope, latestFit, firstLevel: first[0], lastLevel: last[0] };
  }

  const historyCache = STATS.map(() => new Map());

  function fitHistory(stat, rows, seed) {
    const key = JSON.stringify(rows);
    const cache = historyCache[stat];
    if (cache.has(key)) return cache.get(key);
    const singles = rows.filter(([, , n]) => n === 1);
    const first = Math.min(...rows.map(([, at]) => at));
    const end = Math.max(...rows.map(([, at, n]) => at + n));
    // Avoid allocating the gap between far-apart custom inputs.
    if (end - first > 4000) return null;
    const prices = Float64Array.from({ length: end - first }, (_, i) => seed.rawRange(first + i, 1));
    const lower = new Float64Array(prices.length).fill(1);
    const upper = new Float64Array(prices.length).fill(Infinity);
    for (const [, at, , gold] of singles) {
      lower.fill(gold, at - first, prices.length);
    }
    for (let i = singles.length - 1; i >= 0; i--) {
      const [, at, , gold] = singles[i];
      upper.fill(gold, 0, at - first + 1);
    }
    const bundles = rows.filter(([, , n]) => n > 1).map(([, at, n, gold]) =>
      ({ start: at - first, n, gold, movable: Array.from({length: n}, (_, i) => i + at - first)
        .filter(i => lower[i] !== upper[i]) }));
    const corrections = new Float64Array(prices.length);
    const weights = new Float64Array(prices.length);
    function project() {
      // Pool adjacent decreasing blocks. Monotone per-level bounds retain exact ×1 anchors.
      const blocks = [];
      for (let i = 0; i < prices.length; i++) {
        blocks.push({ sum: prices[i], length: 1 });
        while (blocks.length > 1) {
          const b = blocks.at(-1), a = blocks.at(-2);
          if (a.sum / a.length <= b.sum / b.length) break;
          a.sum += b.sum;
          a.length += b.length;
          blocks.pop();
        }
      }
      let i = 0;
      for (const { sum, length } of blocks) {
        for (let k = 0; k < length; k++, i++) prices[i] = Math.max(lower[i], Math.min(upper[i], sum / length));
      }
    }
    for (let pass = 0; pass < 240; pass++) {
      corrections.fill(0);
      weights.fill(0);
      for (const { start, n, gold, movable } of bundles) {
        let sum = 0;
        for (let i = start; i < start + n; i++) sum += prices[i];
        // Treat short and long bundles as sums over overlapping windows.
        // Average their proposed relative corrections where windows overlap.
        const free = movable.reduce((value, i) => value + prices[i], 0);
        if (!free) continue;
        const change = (gold - sum) / free;
        for (const i of movable) {
          corrections[i] += change;
          weights[i]++;
        }
      }
      let maxChange = 0;
      for (let i = 0; i < prices.length; i++) {
        if (!weights[i]) continue;
        const delta = corrections[i] / weights[i];
        prices[i] *= 1 + .65 * delta;
        maxChange = Math.max(maxChange, Math.abs(delta));
      }
      project();
      if (maxChange < 1e-9) break;
    }
    const sum = new Float64Array(prices.length + 1);
    for (let i = 0; i < prices.length; i++) sum[i + 1] = sum[i] + prices[i];
    const leftSpan = Math.min(10, prices.length - 1), rightSpan = Math.min(20, prices.length - 1);
    const fit = { first, end, sum, prices, bundles: bundles.length,
      leftSlope: leftSpan > 0 ? (prices[leftSpan] - prices[0]) / leftSpan : 0,
      rightSlope: rightSpan > 0 ? (prices.at(-1) - prices.at(-1 - rightSpan)) / rightSpan : 0 };
    if (cache.size >= 4) cache.delete(cache.keys().next().value);
    cache.set(key, fit);
    return fit;
  }

  function calibratedModel(stat, level, observations) {
    const rows = observations.filter(([i]) => i === stat);
    const seed = linearSeed(stat, 0, rows);
    const fit = fitHistory(stat, rows, seed);
    if (!fit) return linearSeed(stat, level, rows);
    const { first, end, sum, prices, leftSlope, rightSlope } = fit;
    function edgeRange(at, count, anchor, price, slope) {
      const start = price + (at - anchor) * slope;
      const floor = slope ? Math.max(0, Math.min(count, Math.ceil((1 - start) / slope))) : 0;
      const rest = count - floor;
      return floor + rest * (Math.max(1, start + floor * slope) + slope * (rest - 1) / 2);
    }
    function rawRange(start, count) {
      let at = level + start, remain = count, cost = 0;
      if (at < first && remain) {
        const n = Math.min(remain, first - at);
        cost += edgeRange(at, n, first, prices[0], leftSlope);
        at += n; remain -= n;
      }
      if (at < end && remain) {
        const n = Math.min(remain, end - at);
        // Direct singles avoid cancellation across a large cumulative sum.
        cost += n === 1 ? prices[at - first] : sum[at + n - first] - sum[at - first];
        at += n; remain -= n;
      }
      if (remain) cost += edgeRange(at, remain, end - 1, prices.at(-1), rightSlope);
      return cost;
    }
    function total(n) {
      const raw = rawRange(0, n);
      if (!Number.isFinite(raw) || raw > MAX_GOLD) return Infinity;
      return Math.ceil(raw - 1e-7);
    }
    function reference(at, n) {
      const source = seed.reference(at, n);
      if (source?.mode === 'observed') return source;
      // Keep observed button totals untouched; show the same fit used by the
      // planner for missing data. A covered bundle need not have a same-size
      // observation on both sides (other windows provide constraints).
      if (at >= first && at + n <= end) {
        return { gold: Math.round(rawRange(at - level, n)), mode: 'interpolated' };
      }
      return null;
    }
    const samples = BUNDLES.map(n => {
      const ref = seed.reference(level, n);
      const estimate = rawRange(0, n);
      return { n, observed: ref?.gold, referenceMode: ref?.mode, estimate,
        error: ref ? estimate / ref.gold - 1 : null };
    });
    return { ...seed, reference, rawRange, total, samples, historicalFit: true,
      observationCount: rows.length, bundleCount: fit.bundles, rightSlope };
  }

  // Infer the level-zero value from the screenshot anchor and the button increment.
  function statAtLevel(i, level) {
    const stat = observed.current[i];
    if (!stat || !Number.isSafeInteger(level) || level < 0 || level > MAX_GOLD) return { value: NaN, gain: NaN };
    const gain = statGains[i];
    const value = Number((stat[1] + (level - stat[0]) * gain).toFixed(6));
    return { value: i === 2 ? Math.min(100, value) : value, gain };
  }

  function prepare(stats, cap = 100, strategy = 'balanced', observations = null) {
    if (!Number.isFinite(cap) || cap <= 0 || cap > 100) throw Error('치명타 확률 상한은 0% 초과, 100% 이하여야 합니다.');
    if (!Object.hasOwn(STRATEGIES, strategy)) throw Error('강화 전략을 선택해 주세요.');
    if (stats.length !== STATS.length) throw Error('스탯 네 가지를 입력해 주세요.');
    const rows = observations ? mergeObservations(observations) : null;
    const items = stats.map((stat, i) => {
      const { level, value, gain } = stat;
      if (!Number.isSafeInteger(level) || level < 0 || level > MAX_GOLD ||
          !Number.isFinite(value) || value < 0 || value > 1e24 || (!value && i !== 2) ||
          !Number.isFinite(gain) || gain <= 0 || gain > 1e12 ||
          (i === 2 && value > 100)) {
        throw Error(STATS[i] + ': 현재 레벨·수치·증가량을 확인해 주세요.');
      }
      let model;
      try { model = rows ? calibratedModel(i, level, rows) : priceModel(stat.costs); }
      catch (e) { throw Error(STATS[i] + ': ' + e.message); }
      const enabled = strategy === 'survival' ? i === 1 : strategy === 'attack' ? i !== 1 : strategy === 'critical' ? i !== 2 : true;
      const limit = Math.min(Number.MAX_SAFE_INTEGER - level,
        i === 2 ? Math.max(0, Math.ceil((cap - value) / gain - 1e-10)) : MAX_GOLD);
      return { ...stat, originalValue: value, model, limit: enabled ? limit : 0 };
    });
    return { items, cap, strategy };
  }

  function measure(cfg, counts) {
    const values = cfg.items.map(({ value, gain }, i) => value + gain * counts[i]);
    values[2] = Math.min(cfg.cap, values[2]);
    const [normal, health, chance, critPercent] = values;
    const critical = normal * critPercent / 100;
    const average = normal + chance / 100 * (critical - normal);
    const combat = average * health;
    const score = { balanced: combat, attack: average, survival: health, critical: critical * health }[cfg.strategy];
    return { values, normal, critical, average, health, combat, score };
  }

  function add(counts, i, n = 1) {
    const next = counts.slice();
    next[i] += n;
    return next;
  }

  function rank(cfg, counts) {
    const score = measure(cfg, counts).score;
    return cfg.items.map(({ model, limit }, i) => {
      const cost = counts[i] < limit ? model.total(counts[i] + 1) - model.total(counts[i]) : Infinity;
      const logGain = Number.isFinite(cost) ? Math.log1p((measure(cfg, add(counts, i)).score - score) / score) : 0;
      return { i, cost, logGain, efficiency: logGain / cost };
    }).sort((a, b) => b.efficiency - a.efficiency || a.i - b.i);
  }

  // Separate pure one-step performance from score per gold and from the wallet plan.
  function nextUpgrade(cfg) {
    const counts = [0, 0, 0, 0], base = measure(cfg, counts).score;
    const rows = rank(cfg, counts).map(row => {
      const eligible = cfg.items[row.i].limit > 0;
      return { ...row, eligible, gain: eligible ? (measure(cfg, add(counts,row.i)).score - base) / base : 0 };
    });
    const candidates = rows.filter(row => row.eligible && row.gain > 0);
    const byGain = candidates.slice().sort((a,b) => b.gain - a.gain || a.i - b.i);
    return { byGain, byEfficiency:candidates.filter(row => Number.isFinite(row.cost)), rows };
  }

  function paid(cfg, counts) {
    return cfg.items.map((item, i) => item.model.total(counts[i]));
  }

  function spent(cfg, counts) {
    return paid(cfg, counts).reduce((a, b) => a + b, 0);
  }

  function append(order, i, n) {
    const last = order.at(-1);
    if (last?.i === i) last.n += n;
    else order.push({ i, n });
  }

  function affordable(item, count, money) {
    const base = item.model.total(count);
    let lo = 0, hi = Math.min(item.limit - count, Math.floor(money));
    while (lo < hi) {
      const mid = lo + Math.ceil((hi - lo) / 2);
      if (item.model.total(count + mid) - base <= money) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  function greedy(cfg, budget, start, batch) {
    let counts = start.slice(), used = spent(cfg, counts);
    const order = [];
    let approximate = false;
    let steps = 0;
    for (; steps < MAX_GREEDY_STEPS; steps++) {
      const remaining = budget - used;
      const available = rank(cfg, counts).filter(x => x.logGain > 0 && x.cost <= remaining);
      if (!available.length) break;
      const { i } = available[0];
      const item = cfg.items[i];
      let n = 1;
      if (batch && (!available[1] || (steps >= 256 && remaining / available[0].cost > 512))) {
        const max = affordable(item, counts[i], remaining);
        // Bulk steps are exact if only one stat can improve this strategy; otherwise bounded approximations.
        const choices = cfg.items.filter((x, j) => j !== i && counts[j] < x.limit);
        if (!choices.length) n = max;
        else if (max > 1) {
          n = Math.max(1, Math.floor(max / 64));
          if (n > 1) approximate = true;
        }
      }
      const next = add(counts, i, n);
      used += item.model.total(next[i]) - item.model.total(counts[i]);
      counts = next;
      append(order, i, n);
    }
    // Collapsing the final pass keeps even huge, flat-cost budgets tractable.
    if (steps === MAX_GREEDY_STEPS) {
      approximate = true;
      for (let pass = 0; pass < STATS.length; pass++) {
        const candidate = rank(cfg, counts).find(x => x.logGain > 0 && x.cost <= budget - used);
        if (!candidate) break;
        const { i } = candidate, item = cfg.items[i];
        const n = affordable(item, counts[i], budget - used);
        used += item.model.total(counts[i] + n) - item.model.total(counts[i]);
        counts = add(counts, i, n);
        append(order, i, n);
      }
    }
    return { counts, order, used, score: measure(cfg, counts).score, approximate };
  }

  function prefer(a, b) {
    return a.score > b.score || (a.score === b.score && a.used < b.used);
  }

  function refine(cfg, budget, baseline) {
    const prefix = baseline.order.map(x => ({ ...x }));
    const from = baseline.counts.slice();
    let rewound = 0;
    while (prefix.length && rewound < SEARCH_STEPS - 3) {
      const last = prefix.at(-1), n = Math.min(last.n, SEARCH_STEPS - 3 - rewound);
      from[last.i] -= n;
      last.n -= n;
      rewound += n;
      if (!last.n) prefix.pop();
    }
    if (!rewound) return baseline;
    let beam = [{ counts: from, order: [], used: spent(cfg, from), score: measure(cfg, from).score }], best = baseline;
    for (let j = 0; j < SEARCH_STEPS; j++) {
      const seen = new Map();
      for (const previous of beam) {
        const { counts } = previous;
        for (const { i, logGain, cost } of rank(cfg, counts)) {
          if (logGain <= 0 || cost > budget - previous.used) continue;
          const next = add(counts, i);
          const key = next.join(',');
          if (seen.has(key)) continue;
          const order = previous.order.map(x => ({ ...x }));
          append(order, i, 1);
          const state = { counts: next, order, used: spent(cfg, next), score: measure(cfg, next).score, approximate: baseline.approximate };
          seen.set(key, state);
          if (prefer(state, best)) {
            const fullOrder = prefix.map(x => ({ ...x }));
            for (const run of order) append(fullOrder, run.i, run.n);
            best = { ...state, order: fullOrder };
          }
        }
      }
      beam = [...seen.values()].sort((a, b) => b.score - a.score || a.used - b.used).slice(0, SEARCH_WIDTH);
      if (!beam.length) break;
    }
    return best;
  }

  function validateBudget(budget) {
    if (!Number.isSafeInteger(budget) || budget < 0 || budget > MAX_GOLD) throw Error('골드는 0~1,000T 범위의 정수로 환산되어야 합니다.');
  }

  function plan(cfg, budget, start = [0, 0, 0, 0]) {
    validateBudget(budget);
    const baseline = greedy(cfg, budget, start, true);
    const best = refine(cfg, budget, baseline);
    return { ...best, available: budget - best.used, byStat: paid(cfg, best.counts),
      metrics: measure(cfg, best.counts), greedyScore: baseline.score };
  }

  function stageBudgets(goal, divisions, custom) {
    validateBudget(goal);
    if (divisions === 'custom') {
      if (!custom.length || custom.length > 20 || custom.some((n, i) =>
        !Number.isSafeInteger(n) || n <= 0 || n > goal || (i > 0 && n <= custom[i - 1]))) {
        throw Error('사용자 지정 누적 예산을 목표 예산 이내에서 오름차순으로 최대 20개 입력해 주세요.');
      }
      return custom.at(-1) === goal ? custom : [...custom, goal];
    }
    if (![4, 5, 10].includes(divisions)) throw Error('단계 수를 선택해 주세요.');
    // Deduplicate tiny integer budgets (e.g. 1 gold divided into ten steps).
    return [...new Set(Array.from({ length: divisions }, (_, i) => Math.floor(goal * ((i + 1) / divisions))))];
  }

  function plans(cfg, wallet, goal, budgets) {
    validateBudget(wallet);
    validateBudget(goal);
    const now = plan(cfg, wallet);
    const full = goal === wallet ? now : plan(cfg, goal);
    let count = [0, 0, 0, 0];
    const stages = budgets.map(budget => {
      const stage = plan(cfg, budget, count);
      const increase = stage.counts.map((n, i) => n - count[i]);
      const stepUsed = stage.used - spent(cfg, count);
      count = stage.counts;
      return { ...stage, budget, increase, stepUsed };
    });
    return { now, full, stages, staged: stages.at(-1), saving: savingAdvice(cfg, wallet, now) };
  }

  function savingAdvice(cfg, wallet, now) {
    const best = rank(cfg, [0, 0, 0, 0]).find(x => x.logGain > 0 && Number.isFinite(x.cost));
    if (best && best.cost > wallet) return { ...best, needed: best.cost - wallet, from: 'current' };
    const next = rank(cfg, now.counts).find(x => x.logGain > 0 && Number.isFinite(x.cost));
    return next && next.cost > now.available ? { ...next, needed: next.cost - now.available, from: 'after' } : null;
  }

  function buttons(n) {
    return [Math.floor(n / 100), Math.floor(n % 100 / 10), n % 10];
  }

  function applyCompleted(cfg, counts, wallet) {
    const used = spent(cfg, counts);
    if (used > wallet) throw Error('완료 표시한 강화가 보유 골드를 넘습니다.');
    const stats = cfg.items.map((item, i) => ({
      level: item.level + counts[i], value: counts[i] > 0 ? Number(measure(cfg, counts).values[i].toPrecision(14)) : item.originalValue,
      gain: item.gain, estimated: !!counts[i] || item.estimated,
      costs: counts[i] ? BUNDLES.map(n => {
        const raw = item.model.rawRange(counts[i], n);
        return Number.isFinite(raw) && raw <= MAX_GOLD ? Math.max(1, Math.round(raw)) : null;
      }) : item.costs.slice()
    }));
    return { stats, wallet: wallet - used };
  }

  return { UNITS, STATS, STRATEGIES, DEFAULTS, CURRENT_LEVELS, PRESETS, BUNDLES, parseGold, goldParts, parseNumber, priceModel, mergeObservations, calibratedModel,
    statAtLevel, prepare, measure, rank, nextUpgrade, plan, plans, stageBudgets, savingAdvice, buttons, applyCompleted };
});
