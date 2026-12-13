(() => {
  'use strict';
  const U = window.StackUpgrade, S = window.StackAlkongiStage;
  const $ = id => document.getElementById(id);
  const ids = ['as-count','as-mob-hp','as-mob-hp-unit','as-mob-damage','as-boss-hp','as-boss-hp-unit','as-boss-damage','as-speed','as-mode'];
  const key = 'stacklab:alkongi-stage:v1';
  const number = new Intl.NumberFormat('ko-KR',{maximumFractionDigits:2});
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    for (const id of ids) {
      const field = $(id), value = saved?.[id];
      if (typeof value === 'string' && value.length <= 20 &&
          (field.tagName !== 'SELECT' || [...field.options].some(option => option.value === value))) field.value = value;
    }
  } catch {}
  const sci = log => {
    const exp = Math.floor(log);
    const m = Math.round(10 ** (log - exp) * 100) / 100;
    return number.format(m < 10 ? m : 1) + ' × 10^' + (m < 10 ? exp : exp + 1);
  };
  const fmtOdds = log => log + 2 < -2 ? sci(log + 2) + '%' : number.format(10 ** (log + 2)) + '%';
  const fmtAttempts = log => -log >= 6 ? sci(-log) + '회' : number.format(10 ** -log) + '회';
  const gold = id => U.parseGold($(id).value);
  const hpIds = ['as-mob-hp','as-boss-hp'];
  function syncUnit(id) {
    const parts = U.goldParts($(id).value);
    if (!parts?.[1]) return;
    $(id).value = parts[0];
    $(id + '-unit').value = parts[1];
  }
  function hp(id) {
    const field = $(id), unit = $(id + '-unit').value;
    const parts = U.goldParts(field.value);
    if (!parts) return NaN;
    const exact = U.parseGold(field.value, unit);
    return Number.isFinite(exact) ? exact : Number(parts[0]) * U.UNITS[unit];
  }
  // Also migrate the old, single-field values (e.g. 530.4K in local storage).
  hpIds.forEach(syncUnit);
  const metrics = pairs => '<div class="as-metrics">' + pairs.map(([k,v]) => '<p>' + k + '<b>' + v + '</b></p>').join('') + '</div>';

  function render() {
    const saved = window.StackUpgradeStore.load();
    let usedSaved = true;
    const [attack, health, chance, critPercent] = U.CURRENT_LEVELS.map((fallback,i) => {
      const raw = saved?.fields?.['up-' + i + '-level'];
      const level = typeof raw === 'string' && /^\d+$/.test(raw.trim()) ? Number(raw) : NaN;
      const valid = Number.isFinite(U.statAtLevel(i,level).value);
      if (!valid) usedSaved = false;
      return U.statAtLevel(i,valid ? level : fallback).value;
    });
    $('as-player').textContent = (usedSaved ? '육성 저장값' : '미입력 레벨은 예시') + ' · 체력 ' + number.format(health)
      + ' · 치확 ' + number.format(chance) + '%';
    const box = $('as-result'), detail = $('as-detail-results');
    detail.replaceChildren();
    const mobCount = gold('as-count');
    $('as-mob-hp').disabled = $('as-mob-hp-unit').disabled = $('as-mob-damage').disabled = mobCount === 0;
    if (['as-count','as-boss-hp','as-boss-damage',...(mobCount === 0 ? [] : ['as-mob-hp','as-mob-damage'])].some(id => !$(id).value.trim())) {
      box.textContent = '몬스터 체력과 피해를 입력하면 바로 계산해요.';
      return;
    }
    try {
      const result = S.solve({ attack, health, chance, critPercent, mobCount, mobHP:hp('as-mob-hp'), mobDamage:gold('as-mob-damage'),
        bossHP:hp('as-boss-hp'), bossDamage:gold('as-boss-damage'), speed:U.parseNumber($('as-speed').value), parallel:$('as-mode').value === 'parallel' });
      box.innerHTML = '<h3 class="' + (result.possible ? 'as-pass' : 'as-fail') + '">' +
        (result.possible ? '올크리로 클리어 가능' : result.survives ? '치확 0% · 올크리 불가' : '올크리여도 클리어 불가') + '</h3>'
        + metrics(result.possible ? [['필요 치명타',number.format(result.hits)+'타'],['올크리 확률',fmtOdds(result.log10Odds)],
          ['평균 1회 성공',fmtAttempts(result.log10Odds)]] : [['필요 타격',number.format(result.hits)+'타'],['예상 피격 피해',number.format(result.incoming)],['최소 추가 체력',result.survives ? '—' : '+'+ number.format(Math.floor(-result.remaining) + 1)]])
        + '<p class="as-note">' + (result.possible ? '올크리 경로 기준이며, 이 횟수 안에 성공한다는 뜻은 아니에요.' : '회복이나 전투 보너스가 없는 모델 기준이에요.') + '</p>';
      detail.innerHTML = metrics([['치명타 1타',number.format(result.crit)],['쫄병 타격 / 피격',number.format(result.mobHits * mobCount)+' / '+number.format(result.mobReturns)],['보스 타격 / 피격',number.format(result.bossHits)+' / '+number.format(result.bossReturns)]])
        + metrics([['예상 피격 피해',number.format(result.incoming)],['종료 체력',number.format(Math.max(0,result.remaining))],['적 공속',number.format(U.parseNumber($('as-speed').value))+'배']]);
    } catch (error) { box.textContent = error.message; }
  }
  $('as-form').addEventListener('input', event => {
    if (hpIds.includes(event.target.id)) syncUnit(event.target.id);
    try { localStorage.setItem(key, JSON.stringify(Object.fromEntries(ids.map(id => [id,$(id).value])))); } catch {}
    render();
  });
  $('as-form').addEventListener('submit', e => e.preventDefault());
  $('as-open').addEventListener('click', () => $('as-detail').showModal());
  $('as-close').addEventListener('click', () => $('as-detail').close());
  window.addEventListener('storage', e => { if (e.key === 'stacklab:upgrade-form:v1') render(); });
  window.addEventListener('pageshow', render);
  render();
})();
