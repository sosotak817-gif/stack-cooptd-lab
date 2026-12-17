'use strict';
const assert = require('node:assert/strict');
const U = require('./ui/upgrade-core.js');
const stat = (value, gain, cost, level = 0) => ({ level, value, gain, costs: [cost, cost * 10, cost * 100] });
const nearly = (a, b, relative = 1e-8) => assert(Math.abs(a - b) <= Math.max(1, Math.abs(b)) * relative, a + ' ≈ ' + b);

assert.equal(U.parseGold('1.1', 'M'), 1100000);
assert.equal(U.parseGold('257k'), 257000);
assert.equal(U.parseGold('1,234.56789', 'B'), 1234567890000);
assert.equal(U.parseGold('.001K'), 1);
assert.equal(U.parseGold('1000T'), 1e15);
for (const invalid of ['', '1e2', '-6', '1MM', '1.001', '1001T', 'Infinity', '1,,2', '1,0M']) assert(Number.isNaN(U.parseGold(invalid)), invalid);
assert.deepEqual(U.goldParts(' 1.1m '), ['1.1', 'M']);
assert.deepEqual(U.buttons(127), [1, 2, 7]);
assert.throws(() => U.prepare(U.DEFAULTS, 110), /상한/);
assert.throws(() => U.prepare(U.DEFAULTS.map((s,i) => i ? s : { ...s, value: NaN })), /공격력/);
assert.throws(() => U.stageBudgets(10, 'custom', [4, 11]), /사용자 지정/);
assert.deepEqual(U.stageBudgets(10, 'custom', [2, 7]), [2, 7, 10]);
assert.deepEqual(U.stageBudgets(10e6, 5), [2e6,4e6,6e6,8e6,10e6]);

const flat = U.priceModel([7, 70, 700]);
assert.equal(flat.total(123), 861);
assert.equal(flat.rawRange(24, 100), 700);
assert(flat.samples.every(s => s.error === 0));
const model = U.priceModel(U.DEFAULTS[3].costs);
assert(model.split);
for (const s of model.samples) nearly(s.estimate, s.observed);
const odd = U.priceModel([100, 500, 600]);
assert(odd.inconsistent);
assert(odd.samples.some(s => s.error !== 0));
assert.throws(() => U.priceModel([0, 10, 100]), /강화 비용/);
for (let i = 1; i < 250; i++) assert(model.total(i + 1) - model.total(i) >= model.total(i) - model.total(i - 1) - 1);

const cfg = U.prepare(U.DEFAULTS);
const initial = U.measure(cfg, [0,0,0,0]);
nearly(initial.critical, 10700 * 14.1);
nearly(initial.average, 10700 * (1 + .67 * 13.1));
nearly(initial.combat, initial.average * 50000);
const scenarios = [
 ['balanced', [true,true,true,true]], ['attack', [true,false,true,true]],
 ['survival', [false,true,false,false]], ['critical', [true,true,false,true]]
];
for (const [strategy, eligible] of scenarios) {
  const config = U.prepare(U.DEFAULTS, 100, strategy);
  const all = U.plans(config, 1100000, 1e8, U.stageBudgets(1e8, 10));
  let prev = [0,0,0,0], spent = 0;
  for (const p of all.stages) {
    assert(p.used <= p.budget);
    assert.equal(p.available, p.budget - p.used);
    assert.equal(p.stepUsed + spent, p.used);
    assert(p.score >= p.greedyScore);
    const run = prev.slice();
    p.order.forEach(({ i, n }) => { run[i] += n; assert(n > 0); });
    assert.deepEqual(run, p.counts);
    assert.deepEqual(p.increase, p.counts.map((n, i) => n - prev[i]));
    assert.equal(p.used, p.byStat.reduce((a,b) => a+b, 0));
    assert(p.counts.every((n,i) => eligible[i] || !n));
    prev = p.counts;
    spent = p.used;
  }
  assert(all.full.used <= 1e8);
  assert(all.now.used <= 1100000);
}

const cap = U.prepare([stat(80, 4, 500), stat(10, 20, 500), stat(99.8, .3, 1), stat(200, 5, 500)], 100, 'attack');
assert.equal(U.plan(cap, 200).counts[2], 1);
assert.equal(U.plan(cap, 200).metrics.values[2], 100);
assert.equal(U.measure(cap, [0,0,0,0]).values[2], 99.8);
assert.deepEqual(U.plan(cfg, 0).counts, [0,0,0,0]);
assert.deepEqual(U.plan(cfg, 300).counts, [0,0,0,0]);
assert(U.plans(cfg, 100, 400, [100,400]).saving.needed > 0);

const counterexample = U.prepare([stat(100, 10, 5), stat(100, 15, 8), stat(0, 1, 100), stat(100, 10, 100)]);
const refined = U.plan(counterexample, 8);
assert.deepEqual(refined.counts,[0,1,0,0]);
assert(refined.score > refined.greedyScore);
const applied = U.applyCompleted(cfg,[1,0,0,0],1100000);
assert.equal(applied.stats[0].level,1061);
assert.equal(applied.stats[0].value,10710);
assert.equal(applied.wallet,1056000);
assert(applied.stats[0].estimated);
assert.equal(applied.stats[1].level,980);
assert.deepEqual(applied.stats[1].costs,U.DEFAULTS[1].costs);
assert(applied.stats[0].costs.every(Number.isSafeInteger));
assert.throws(() => U.applyCompleted(cfg,[1,0,0,0],0), /보유 골드/);

const huge = U.prepare([stat(100, 1, 1), stat(100, 1, 1), stat(80, 1, 1), stat(100, 1, 1)]);
const before = performance.now();
const large = U.plans(huge, 1e15, 1e15, U.stageBudgets(1e15, 10));
const elapsed = performance.now() - before;
assert.equal(large.full.used, 1e15);
assert.equal(large.staged.used, 1e15);
assert(large.full.approximate);
assert(elapsed < 5000, 'bounded search over enormous flat-cost plans: ' + elapsed + 'ms');
console.log('upgrade: price fitting, budget strategies, bounded search and completed upgrades OK (' + Math.round(elapsed) + 'ms large-budget case)');

const source = require('./ui/upgrade-observations.js');
const sourceObservations = source.prices;
assert.equal(new Set(sourceObservations.map(row => row.slice(0, 3).join(':'))).size, sourceObservations.length);
assert.deepEqual(U.CURRENT_LEVELS, [1280, 1257, 337, 397]);
const observations = U.mergeObservations(sourceObservations);
const healthAt = l => U.calibratedModel(1, l, observations);
assert.equal(healthAt(980).total(1), 34700);
assert.equal(healthAt(999).total(1), 36700);
assert(healthAt(990).reference(990, 1).gold >= 34700 && healthAt(990).reference(990, 1).gold <= 36700);
assert.equal(healthAt(990).reference(990, 1).mode, 'interpolated');
assert.deepEqual(healthAt(1000).reference(1000, 1), { gold: 36800, mode: 'observed' });
assert.equal(healthAt(1010).reference(1010, 1).mode, 'interpolated');
assert.equal(healthAt(980).reference(980, 10).gold, 352000);
nearly(healthAt(980).total(10), 352000, .001);
nearly(healthAt(980).slope10, 111.1111111111);
nearly(healthAt(980).slope100, 107.0707070707);
assert(healthAt(980).rightSlope > healthAt(980).slope10);
const critDmg = U.calibratedModel(3, 272, observations);
assert.equal(critDmg.reference(272, 10).gold, 1300000);
nearly(critDmg.total(10), 1300000, .01);
assert(Number.isFinite(critDmg.total(100)));
assert(critDmg.slope100 > critDmg.slope10 * 3);
assert.equal(U.calibratedModel(0, 1040, observations).reference(1040, 10).mode, 'interpolated');
const extra = U.mergeObservations(sourceObservations, [[1,990,1,35500],[1,1010,1,38000]]);
assert.equal(U.calibratedModel(1, 990, extra).total(1), 35500);
assert.equal(U.calibratedModel(1, 1005, extra).reference(1005, 1).mode, 'interpolated');
assert.throws(() => U.mergeObservations(sourceObservations, [[1,1000,1,30000]]), /더 낮습니다/);
const calibratedSurvival = U.prepare(U.DEFAULTS, 100, 'survival', observations);
const healthCurve = healthAt(980);
const budget990 = healthCurve.total(10);
const buyTen = U.plan(calibratedSurvival, budget990);
assert.equal(buyTen.counts[1], 10);
assert.equal(buyTen.used, budget990);
assert.equal(U.plan(calibratedSurvival, budget990 - 1).counts[1], 9);
const tenDone = U.applyCompleted(calibratedSurvival, buyTen.counts, budget990);
assert.equal(tenDone.stats[1].level, 990);
assert.equal(tenDone.stats[1].costs[0], healthAt(990).reference(990, 1).gold);
nearly(healthAt(980).rawRange(10, 15), healthAt(990).rawRange(0, 15));
assert(Number.isFinite(healthAt(0).total(100)));
console.log('upgrade calibration: screenshot anchors, button slopes, interpolation, measured overrides, cumulative budget and rebasing OK');

assert.deepEqual(U.statAtLevel(0, 1061), { value: 10710, gain: 10 });
assert.deepEqual(U.statAtLevel(1, 999), { value: 50950, gain: 50 });
assert.deepEqual(U.statAtLevel(1, 1000), { value: 51000, gain: 50 });
assert.deepEqual(U.statAtLevel(2, 285), { value: 67, gain: .2 });
assert.deepEqual(U.statAtLevel(3, 272), { value: 1410, gain: 5 });
assert.equal(U.statAtLevel(2, 500).value, 100);
assert(Number.isNaN(U.statAtLevel(2, 2.5).value));
assert.equal(U.calibratedModel(0, 1061, observations).total(1), 44200);
const currentLevels = U.CURRENT_LEVELS;
for (const [i, level, before, after, price] of [
  [0, 1061, 10710, 10720, 44200], [1, 1009, 51450, 51500, 37800],
  [2, 285, 67, 67.2, 345700], [3, 278, 1440, 1445, 136600]
]) {
  assert.equal(U.statAtLevel(i, level).value, before);
  assert.equal(U.statAtLevel(i, level + 1).value, after);
  const model = U.calibratedModel(i, level, observations);
  assert.deepEqual(model.reference(level, 1), { gold: price, mode: 'observed' });
  assert.equal(model.total(1), price);
}
assert.equal(healthAt(1008).reference(1008, 1).mode, 'interpolated');
assert.equal(healthAt(1009).reference(1009, 10).mode, 'interpolated');

const walletConfig = U.prepare(currentLevels.map((level, i) => ({ ...U.DEFAULTS[i], ...U.statAtLevel(i, level), level })), 100, 'balanced', observations);
const survival = U.prepare(walletConfig.items, 100, 'survival', observations);
assert.equal(U.plan(survival, 79399).counts[1], 0);
assert.equal(U.plan(survival, 79400).counts[1], 1);
assert.equal(U.plan(survival, 79400).used, 79400);
for (const [i, level, value, ...costs] of [
  [0, 1154, 11640, 58300, 591700, 6700000],
  [1, 1175, 59750, 62100, 630100, 7200000],
  [2, 318, 73.6, 565000, 6000000, 129200000],
  [3, 313, 1615, 207300, 2100000, 39600000]
]) {
  assert.equal(U.statAtLevel(i, level).value, value);
  const model = U.calibratedModel(i, level, observations);
  U.BUNDLES.forEach((n, j) => {
    assert.deepEqual(model.reference(level, n), { gold: costs[j], mode: 'observed' });
    nearly(model.total(n), costs[j], .001);
  });
  assert(model.total(101) > model.total(100));
}
for (const wallet of [0, 1600, 89300, 168300]) {
  const suggestion = U.plan(walletConfig, wallet);
  assert(suggestion.used <= wallet);
  assert.equal(suggestion.available, wallet - suggestion.used);
}
console.log('upgrade level-only input: screenshot stats and wallet limits OK');

const fresh = [[1280,12900,85000,862300,9900000],[1257,63850,79400,805000,9200000],
  [337,77.4,749800,8000000,171500000],[397,2035,564800,5900000,108000000]];
for (const [i, [lv, value, ...costs]] of fresh.entries()) {
  const m = U.calibratedModel(i, lv, observations);
  const full = observations.filter(([stat]) => stat === i);
  assert.equal(m.observationCount, full.length);
  assert.equal(m.bundleCount, full.filter(([, , n]) => n !== 1).length);
  assert.equal(U.statAtLevel(i, lv).value, value);
  U.BUNDLES.forEach((n, j) => assert.deepEqual(m.reference(lv, n), {gold:costs[j], mode:'observed'}));
  assert.equal(m.reference(lv + 100, 1), null);
  for (const [, at, n, cost] of full) nearly(U.calibratedModel(i, at, observations).total(n), cost, n === 1 ? 0 : .01);
  const old = U.calibratedModel(i, full[0][1] - 30, observations);
  for (let j = 1; j < 450; j++) assert(old.rawRange(j, 1) >= old.rawRange(j - 1, 1));
}
const noOldWindow = observations.filter(([i, l, n]) => !(i === 0 && l === 1020 && n === 10));
assert.notEqual(U.calibratedModel(0, 1020, observations).total(10),U.calibratedModel(0, 1020, noOldWindow).total(10));
assert.equal(U.statAtLevel(2, 450).value, 100);
console.log('all-history calibration: observed prices, older-window effect and monotonicity OK');
