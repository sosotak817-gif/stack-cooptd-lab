(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.StackAlkongiStage = factory();
})(globalThis, function () {
  'use strict';

  // Snap floating-point noise at exact tick boundaries without rounding ordinary fractions.
  function boundary(n) {
    const rounded = Math.round(n);
    return Math.abs(n - rounded) <= Math.min(1e-7, 8 * Number.EPSILON * Math.max(1, Math.abs(n))) ? rounded : n;
  }
  function solve({ attack, health, chance, critPercent, mobCount, mobHP, mobDamage, bossHP, bossDamage, speed = 1, parallel = false }) {
    if (![attack, health, critPercent, bossHP].every(n => Number.isFinite(n) && n > 0) ||
        !Number.isFinite(chance) || chance < 0 || chance > 100 ||
        !Number.isInteger(mobCount) || mobCount < 0 || mobCount > 100 ||
        !Number.isFinite(bossDamage) || bossDamage < 0 ||
        (mobCount && (!Number.isFinite(mobHP) || mobHP <= 0 || !Number.isFinite(mobDamage) || mobDamage < 0)) ||
        !Number.isFinite(speed) || speed <= 0 || speed > 100) throw Error('체력·피해·마릿수와 공격 속도를 확인해 주세요.');
    const crit = attack * critPercent / 100;
    if (!Number.isFinite(crit) || crit <= 0) throw Error('치명타 1타 피해를 계산할 수 없습니다.');
    const playerHits = hp => Math.max(1, Math.ceil(boundary(hp / crit)));
    // Attack clocks start together. The player wins ties and a defeated monster cannot retaliate.
    const beforeKill = hits => Math.max(0, Math.ceil(boundary(hits * speed)) - 1);
    const mobHits = mobCount ? playerHits(mobHP) : 0;
    const bossHits = playerHits(bossHP);
    const hits = mobCount * mobHits + bossHits;
    const bossReturns = beforeKill(bossHits);
    let mobReturns = 0;
    for (let i = 1; i <= mobCount; i++) mobReturns += beforeKill(mobHits * (parallel ? i : 1));
    if (![hits, mobReturns, bossReturns].every(Number.isSafeInteger)) throw Error('타격 수가 너무 큽니다. 입력 단위를 확인해 주세요.');
    const incoming = (mobCount ? mobReturns * mobDamage : 0) + bossReturns * bossDamage;
    const remaining = health - incoming;
    const survives = remaining > 0;
    const possible = survives && chance > 0;
    const log10Odds = possible ? hits * Math.log10(chance / 100) : -Infinity;
    return { crit, mobHits, bossHits, hits, mobReturns, bossReturns, incoming, remaining,
      survives, possible, log10Odds, probability: possible ? 10 ** log10Odds : 0,
      expectedAttempts: possible ? 10 ** -log10Odds : Infinity };
  }
  return { solve };
});
