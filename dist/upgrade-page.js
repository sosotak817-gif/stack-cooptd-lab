(() => {
  'use strict';
  const U = window.StackUpgrade;
  const store = window.StackUpgradeStore;
  const $ = id => document.getElementById(id);
  const form = $('up-form'), results = $('up-results'), status = $('up-status');
  const options = Object.keys(U.UNITS).map(unit => '<option value="' + unit + '">' + (unit || '기본') + '</option>').join('');
  const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 6 });
  const percent = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 3 });
  const condensed = new Intl.NumberFormat('en', { maximumFractionDigits: 3, useGrouping: false });
  let delay, active, stamp, previewCount = 1;
  const spriteNames = ['attack', 'health', 'chance', 'damage'];
  const icon = (name, className = '') => '<img class="up-icon ' + className + '" src="/assets/alkongi/' + name + '.png" alt="" width="32" height="32">';
  const notes = {
    balanced: '평균 공격 피해와 생존력을 같이 높입니다. 체력에 비례해 공격 기회가 늘어난다는 가정입니다.',
    attack: '체력을 제외하고 치명타 확률을 포함한 평균 공격 피해를 최대화합니다.',
    survival: '최대 체력만 평가하기 때문에 체력 강화만 추천합니다.',
    critical: '모든 공격이 치명타라는 가정입니다. 치명타 확률은 투자하지 않으며 실제 클리어 확률이 아닙니다.'
  };

  function gold(g) {
    if (!Number.isFinite(g)) return '범위 초과';
    for (const unit of ['T', 'B', 'M', 'K']) {
      if (g >= U.UNITS[unit]) return condensed.format(g / U.UNITS[unit]) + unit;
    }
    return number.format(g);
  }

  function goldInput(id, label) {
    return '<div class="up-field"><label for="' + id + '">' + label + '</label><div class="up-money"><input inputmode="decimal" id="' + id + '" maxlength="26" autocomplete="off"><select aria-label="' + label + ' 단위" id="' + id + '-unit">' + options + '</select></div></div>';
  }

  function statField(i, key, label, mode = 'decimal') {
    return '<label class="up-field">' + label + '<input id="up-' + i + '-' + key + '" inputmode="' + mode + '" maxlength="26" autocomplete="off"></label>';
  }

  $('up-gold-fields').innerHTML = goldInput('up-wallet', '현재 보유 골드') + goldInput('up-goal', '목표 투자 예산');
  $('up-presets').innerHTML = U.PRESETS.map(x => '<button type="button" data-preset="' + x + '">' + gold(x) + '</button>').join('');
  $('up-stats').innerHTML = U.STATS.map((name, i) => '<section class="up-tile up-game-stat up-s' + i + '">'
    + '<div class="up-stat-top">' + icon(spriteNames[i], 'up-stat-icon') + '<div><h3>' + name + '</h3>'
    + '<p class="up-stat-level" id="up-preview-level-' + i + '"></p></div></div>'
    + '<div class="up-stat-preview" id="up-preview-' + i + '"></div>'
    + '<details class="up-stat-edit"><summary>수치 편집</summary>'
    + statField(i, 'level', '현재 레벨', 'numeric') + statField(i, 'value', i > 1 ? '현재 수치 (%)' : '현재 수치')
    + statField(i, 'gain', i > 1 ? '1회 증가량 (%p)' : '1회 증가량')
    + '<div class="up-actions"><button type="button" data-reset-stat="' + i + '">스탯 초기화</button></div></details></section>').join('');
  $('up-costs').innerHTML = U.STATS.map((name, i) => '<section class="up-tile up-s' + i + '"><h3 class="up-icon-title">' + icon(spriteNames[i]) + name + '</h3>'
    + U.BUNDLES.map(n => goldInput('up-' + i + '-cost-' + n, n + '회 비용')).join('')
    + '<p class="up-warn" id="up-est-' + i + '" hidden>완료한 강화로 갱신된 예상값 · 실제 게임 비용으로 수정 가능</p></section>').join('');

  const moneyFields = ['up-wallet', 'up-goal', ...U.STATS.flatMap((_, i) => U.BUNDLES.map(n => 'up-' + i + '-cost-' + n))];
  const fields = [...moneyFields.flatMap(id => [id, id + '-unit']),
    ...U.STATS.flatMap((_, i) => ['level', 'value', 'gain'].map(key => 'up-' + i + '-' + key)),
    'up-strategy', 'up-cap', 'up-division', 'up-custom'];
  let estimates = [false, false, false, false].map(() => [false, false, false]);

  function setGold(id, value) {
    const unit = value === null ? '' : ['T', 'B', 'M', 'K'].find(unit => value >= U.UNITS[unit]) || '';
    // Convert integer digits to a decimal string without floating-point drift.
    const places = Math.log10(U.UNITS[unit]);
    const digits = String(value ?? 0).padStart(places + 1, '0');
    const decimal = places ? digits.slice(-places).replace(/0+$/, '') : '';
    $(id).value = value === null ? '' : (places ? digits.slice(0, -places) : digits) + (decimal ? '.' + decimal : '');
    $(id + '-unit').value = unit;
  }

  function setStat(i, stat) {
    for (const key of ['level', 'value', 'gain']) $('up-' + i + '-' + key).value = stat[key];
    U.BUNDLES.forEach((n, j) => setGold('up-' + i + '-cost-' + n, stat.costs[j]));
    estimates[i] = Array.isArray(stat.estimated) ? stat.estimated.slice() : U.BUNDLES.map(() => !!stat.estimated);
  }

  function reset() {
    U.DEFAULTS.forEach((s, i) => setStat(i, s));
    setGold('up-wallet', 1100000);
    setGold('up-goal', 10000000);
    $('up-strategy').value = 'balanced';
    $('up-cap').value = 100;
    $('up-division').value = 5;
    $('up-custom').value = '';
  }
  reset();
  const saved = store.load();
  if (saved) {
    for (const id of fields) {
      const field = $(id), savedValue = saved.fields?.[id];
      if (typeof savedValue !== 'string' || savedValue.length > 500) continue;
      if (field.tagName !== 'SELECT' || [...field.options].some(o => o.value === savedValue)) field.value = savedValue;
    }
    estimates = estimates.map((row, i) => row.map((_, j) => saved.estimates?.[i]?.[j] === true));
  }

  function snapshot() {
    return { fields: Object.fromEntries(fields.map(id => [id, $(id).value])), estimates: estimates.map(x => x.slice()) };
  }

  function parseMoney(id) { return U.parseGold($(id).value, $(id + '-unit').value); }
  function renderPreview() {
    $('up-preview-buttons').querySelectorAll('button').forEach(btn => {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.preview) === previewCount));
    });
    const cap = U.parseNumber($('up-cap').value);
    for (let i = 0; i < U.STATS.length; i++) {
      const level = U.parseNumber($('up-' + i + '-level').value);
      const from = U.parseNumber($('up-' + i + '-value').value);
      const gain = U.parseNumber($('up-' + i + '-gain').value);
      const cost = parseMoney('up-' + i + '-cost-' + previewCount);
      const estimated = estimates[i][U.BUNDLES.indexOf(previewCount)];
      const suffix = i > 1 ? '%' : '';
      let count = previewCount;
      if (i === 2 && Number.isFinite(cap) && gain > 0) {
        count = Math.min(count, Math.max(0, Math.ceil((cap - from) / gain - 1e-10)));
      }
      const raw = from + gain * count;
      const to = i === 2 && Number.isFinite(cap) ? Math.max(from, Math.min(cap, raw)) : raw;
      const capped = i === 2 && count < previewCount;
      $('up-preview-level-' + i).textContent = Number.isFinite(level)
        ? 'Lv. ' + level + (count ? ' → ' + (level + count) : '') : 'Lv. —';
      $('up-preview-' + i).innerHTML = '<p class="up-stat-values"><span>' + (Number.isFinite(from) ? number.format(from) + suffix : '—')
        + '</span><span aria-label="에서">▸</span><strong>' + (Number.isFinite(to) ? number.format(to) + suffix : '—')
        + '</strong></p><p class="up-cost-chip">' + icon('gold', 'up-coin')
        + (capped ? (count ? '상한으로 ' + count + '회까지만 유효' : '확률 상한 도달') : Number.isFinite(cost) ? gold(cost) + (estimated ? ' 예상' : '') : '비용 미입력')
        + '</p>';
    }
  }

  function refreshInputs() {
    $('up-custom-wrap').hidden = $('up-division').value !== 'custom';
    renderPreview();
    $('up-strategy-note').textContent = notes[$('up-strategy').value];
    estimates.forEach((flags, i) => { $('up-est-' + i).hidden = !flags.some(Boolean); });
  }
  function message(msg, error = false) {
    status.textContent = msg;
    status.classList.toggle('up-error', error);
  }
  function setEstimate(id) {
    const match = /^up-([0-3])-cost-(1|10|100)(?:-unit)?$/.exec(id);
    if (match) estimates[Number(match[1])][U.BUNDLES.indexOf(Number(match[2]))] = false;
  }
  function normalizeMoney(id) {
    const match = U.goldParts($(id).value);
    if (match && match[1]) {
      $(id).value = match[0];
      $(id + '-unit').value = match[1];
      return true;
    }
    return false;
  }
  for (const id of moneyFields) {
    $(id).addEventListener('paste', e => {
      const parsed = U.goldParts(e.clipboardData.getData('text'));
      if (!parsed?.[1]) return;
      e.preventDefault();
      $(id).value = parsed[0];
      $(id + '-unit').value = parsed[1];
      setEstimate(id);
      queue();
    });
    $(id).addEventListener('blur', () => { if (normalizeMoney(id)) queue(); });
  }

  function queue() {
    refreshInputs();
    store.save(snapshot());
    clearTimeout(delay);
    if (active) {
      active = null;
      results.querySelectorAll('button,input').forEach(el => { el.disabled = true; });
      $('up-quick').textContent = '추천을 다시 계산하는 중…';
    }
    delay = setTimeout(() => calculate(false), 240);
  }

  form.addEventListener('input', event => {
    setEstimate(event.target.id);
    queue();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    calculate(true);
  });
  form.addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!btn || btn.type === 'submit') return;
    if (btn.dataset.preview) { previewCount = Number(btn.dataset.preview); renderPreview(); return; }
    if (btn.id === 'up-reset') { previewCount = 1; reset(); }
    else if (btn.id === 'up-wallet-to-goal') {
      normalizeMoney('up-wallet');
      const wallet = parseMoney('up-wallet');
      if (!Number.isFinite(wallet)) { message('현재 보유 골드를 먼저 확인해 주세요.', true); return; }
      setGold('up-goal', wallet);
    } else if (btn.dataset.preset) setGold('up-goal', Number(btn.dataset.preset));
    else if (btn.dataset.resetStat !== undefined) {
      const i = Number(btn.dataset.resetStat);
      setStat(i, U.DEFAULTS[i]);
    } else return;
    calculate(false);
  });

  function calculate(manual) {
    clearTimeout(delay);
    for (const id of moneyFields) normalizeMoney(id);
    refreshInputs();
    const snap = snapshot();
    store.save(snap);
    const key = JSON.stringify(snap);
    if (active && stamp === key) { if (manual) message('계산을 완료했습니다.'); return; }
    try {
      const stats = U.STATS.map((_, i) => ({
        level: U.parseNumber($('up-' + i + '-level').value),
        value: U.parseNumber($('up-' + i + '-value').value),
        gain: U.parseNumber($('up-' + i + '-gain').value),
        costs: U.BUNDLES.map(n => parseMoney('up-' + i + '-cost-' + n)),
        estimated: estimates[i].slice()
      }));
      const cfg = U.prepare(stats, U.parseNumber($('up-cap').value), $('up-strategy').value);
      const wallet = parseMoney('up-wallet'), goal = parseMoney('up-goal'), mode = $('up-division').value;
      if (!Number.isFinite(wallet) || !Number.isFinite(goal)) throw Error('보유 골드와 목표 예산을 확인해 주세요. 1.1M이나 257K처럼 입력할 수 있습니다.');
      const custom = mode === 'custom' ? $('up-custom').value.split(/[;\n]+/).map(text => text.trim()).filter(Boolean).map(text => U.parseGold(text)) : [];
      const budgets = U.stageBudgets(goal, mode === 'custom' ? mode : Number(mode), custom);
      const data = U.plans(cfg, wallet, goal, budgets);
      active = { ...data, cfg, wallet, goal, base: U.measure(cfg, [0, 0, 0, 0]) };
      stamp = key;
      render();
      message(manual ? '계산을 완료했습니다.' : '');
    } catch (error) {
      active = null;
      results.replaceChildren();
      $('up-quick').textContent = '입력값을 확인해 주세요.';
      message(error.message, true);
    }
  }

  const pct = p => {
    const percentValue = p * 100;
    if (percentValue !== 0 && Math.abs(percentValue) < .001) return p > 0 ? '+0.001% 미만' : '−0.001% 미만';
    return (p > 0 ? '+' : '') + percent.format(percentValue) + '%';
  };
  const growth = (value, from) => value / from - 1;
  const value = (n, i) => number.format(n) + (i > 1 ? '%' : '');
  const card = (heading, content) => '<section class="up-card"><div class="up-head"><h2>' + heading + '</h2></div>' + content + '</section>';
  const dataList = entries => '<dl class="up-data">' + entries.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('') + '</dl>';
  const buttons = n => U.buttons(n).map((count, j) => count ? '×' + [100, 10, 1][j] + ' 버튼 ' + number.format(count) + '회' : '').filter(Boolean).join(' · ');

  function orderText(order) {
    return order.map(({ i, n }, j) => (j + 1) + '. ' + U.STATS[i] + ' +' + number.format(n) + '회 (' + buttons(n) + ')').join('\n') || '추천 강화 없음';
  }

  function orderList(order, check) {
    if (!order.length) return '<p class="up-muted">예산 내에서 이 전략의 성능을 높일 강화가 없습니다.</p>';
    return '<ol class="up-runs">' + order.map(({ i, n }, j) => {
      const text = (j + 1) + '. ' + U.STATS[i] + ' +' + number.format(n) + '회 · ' + buttons(n);
      return '<li class="up-s' + i + '">' + (check ? '<label><input type="checkbox" data-run="' + j + '"><span>' + text + '</span></label>' : '<span class="up-run-readonly">' + text + '</span>') + '</li>';
    }).join('') + '</ol>';
  }

  function orderDetails(title, order, checked = false) {
    return '<details data-plan-order="' + (checked ? 'now' : order) + '"><summary>' + title + '</summary><div></div></details>';
  }

  function costAudit() {
    return '<details><summary>비용 모델 검증: 1회 · 10회 · 100회</summary><div class="up-grid">' + active.cfg.items.map(({ model, estimated }, i) =>
      '<section class="up-tile up-s' + i + '"><h3>' + U.STATS[i] + '</h3><p>' + (model.split ? '1~10회 / 11회 이후' : '단일 지수') + ' · 레벨당 '
      + model.rates.map(x => pct(Math.expm1(x))).join(' / ') + '</p>'
      + model.samples.map(({ n, observed, estimate, error }, j) => '<p>' + n + '회 ' + (estimated?.[j] ? '이전 추정 ' : '입력 ') + gold(observed) + '<br>예측 ' + gold(estimate) + ' (' + pct(error) + ')</p>').join('')
      + (model.inconsistent ? '<p class="up-warn">입력값이 일관된 상승 비용과 맞지 않아 근사했습니다. 게임 수치를 다시 확인해 주세요.</p>' : '') + '</section>').join('') + '</div></details>';
  }

  function render() {
    const { cfg, base, now, full, stages, staged, saving, goal, wallet } = active;
    // Histogram uses the actual log efficiency normalized to a one-million-gold equivalent.
    const ranking = U.rank(cfg, [0, 0, 0, 0]).map(x => ({ ...x, normalized: Math.expm1(Math.min(700, x.efficiency * 1e6)) }));
    const max = Math.max(...ranking.map(x => x.normalized)) || 1;
    const fmtRank = n => n > 1e6 ? '+' + (n * 100).toExponential(2) + '%' : pct(n);
    const order = now.order[0];
    $('up-quick').innerHTML = order ? '<span>보유 골드 ' + gold(wallet) + ' · 첫 추천</span><strong>' + U.STATS[order.i] + ' +' + number.format(order.n) + '회</strong><span>전략 점수 ' + pct(growth(now.score, base.score)) + ' 예상</span>'
      : '<span>현재 보유 골드 ' + gold(wallet) + '</span><strong>가능한 추천 없음</strong>';
    const efficiency = '<p class="up-muted">동일한 효율이 유지된다고 가정한 100만 골드당 전략 점수 증가율입니다. 실제 100만 골드 투자 결과와는 다릅니다.</p><ol class="up-rank">' + ranking.map(({ i, normalized, logGain }) =>
      '<li class="up-s' + i + '"><label for="up-meter-' + i + '">' + icon(spriteNames[i]) + U.STATS[i] + '</label><meter id="up-meter-' + i + '" min="0" max="1" value="' + normalized / max + '"></meter><output>' + (logGain > 0 ? fmtRank(normalized) : '미반영') + '</output></li>').join('') + '</ol>' + costAudit();
    const walletView = dataList([
      ['추천 횟수', now.counts.map((n, i) => n ? U.STATS[i] + ' ' + number.format(n) + '회' : '').filter(Boolean).join(' · ') || '없음'],
      ['예상 사용 / 잔여 골드', gold(now.used) + ' / ' + gold(now.available)],
      ['전략 점수 증가', pct(growth(now.score, base.score))]
    ]) + (saving ? '<p class="up-note"><strong>골드를 모은다면:</strong> ' + (saving.from === 'after' ? '추천대로 강화한 후 남은 골드에서 ' : '지금 강화하지 않고 ') + gold(saving.needed) + '을 더 모으면 다음 고효율 후보인 ' + U.STATS[saving.i] + ' 1회에 도전할 수 있습니다. 기다리기의 장기 우위를 보장하지는 않습니다.</p>' : '')
      + orderDetails('보유 골드 강화 순서 · 완료 체크', 0, true);
    const capNote = cfg.items[2].originalValue > cfg.cap ? '<p class="up-warn">전투 계산은 입력한 치명타 확률을 설정한 상한으로 제한합니다.</p>' : '';
    const targets = capNote + '<div class="up-grid">' + U.STATS.map((name, i) =>
      '<section class="up-tile up-s' + i + '"><h3 class="up-icon-title">' + icon(spriteNames[i]) + name + '</h3>' + dataList([
        ['레벨', number.format(cfg.items[i].level) + ' → ' + number.format(cfg.items[i].level + full.counts[i])],
        ['수치', value(cfg.items[i].originalValue, i) + ' → ' + value(full.metrics.values[i], i)],
        ['강화', number.format(full.counts[i]) + '회'],
        ['예상 투자 골드', gold(full.byStat[i])],
        ['수치 변화', cfg.items[i].originalValue ? pct(growth(full.metrics.values[i], cfg.items[i].originalValue)) : '기준 0%']
      ]) + '</section>').join('') + '</div>';
    const scores = [['normal', '일반 공격 피해'], ['critical', '치명타 공격 피해'], ['average', '평균 공격 피해'],
      ['health', '최대 체력'], ['combat', '추정 종합 전투 효율'], ['score', U.STRATEGIES[cfg.strategy] + ' 전략 점수']];
    const metrics = dataList(scores.map(([prop, name]) => [name, number.format(base[prop]) + ' → ' + number.format(full.metrics[prop]) + ' (' + pct(growth(full.metrics[prop], base[prop])) + ')'])
      .concat([['예상 사용 골드', gold(full.used)], ['잔여 골드', gold(full.available)]]));
    const compare = '<p class="up-muted">단계별 계획은 직전의 강화와 잔여 골드를 이어받습니다. 일괄 계획과 단계별 계획을 각각 계산했으며, 전역 최적을 보장하지 않습니다.</p>'
      + dataList([['목표 예산', gold(goal)], ['일괄 투자 점수 증가', pct(growth(full.score, base.score))], ['단계 투자 점수 증가', pct(growth(staged.score, base.score))],
        ['일괄 탐욕 대비 조합 탐색', pct(growth(full.score, full.greedyScore))]]);
    const stageRows = '<div class="up-steps">' + stages.map(({ budget, used, available, stepUsed, increase, counts, metrics, score }, j) =>
      '<details class="up-tile"><summary>' + (j + 1) + '단계 · 누적 ' + gold(budget) + ' <span>점수 ' + pct(growth(score, base.score)) + '</span></summary>'
      + dataList([['이번 / 누적 예상 사용', gold(stepUsed) + ' / ' + gold(used)], ['누적 예산 잔여', gold(available)]])
      + '<div class="up-step-stats">' + U.STATS.map((name, i) => '<p>' + name + ' <b>+' + number.format(increase[i]) + '회</b><br>누적 ' + number.format(counts[i])
        + '회 · Lv. ' + number.format(cfg.items[i].level + counts[i]) + '<br>' + value(metrics.values[i], i) + '</p>').join('') + '</div>'
      + orderDetails('이번 단계 강화 순서', j) + '</details>').join('') + '</div>';
    const ratios = full.byStat.map(n => full.used ? n / full.used : 0);
    const chart = '<div class="up-spendbar" aria-hidden="true">' + ratios.map((r, i) => '<span class="up-s' + i + '" style="width:' + (r * 100) + '%"></span>').join('') + '</div>'
      + '<div class="up-grid up-legend">' + ratios.map((r, i) => '<div class="up-tile up-s' + i + '"><b>' + U.STATS[i] + '</b><br>' + number.format(r * 100) + '% · ' + gold(full.byStat[i]) + '</div>').join('') + '</div>';
    const scoresMax = Math.max(base.score, full.score, ...stages.map(s => s.score));
    const progress = '<div class="up-comparison">' + [['현재', base.score], ...stages.map((s, i) => [(i + 1) + '단계', s.score]), ['일괄', full.score]].map(([name, score]) =>
      '<label>' + name + ' · ' + pct(growth(score, base.score)) + '<progress max="1" value="' + score / scoresMax + '"></progress></label>').join('') + '</div>';
    results.innerHTML = card('현재 강화 효율', efficiency) + card('현재 보유 골드 추천', walletView)
      + card('최종 목표 스탯 · 일괄 투자', targets) + card('성능 변화 · 일괄 투자', metrics)
      + card('단계별 강화 계획', compare + stageRows)
      + card('실제 강화 순서 · 일괄 투자', orderDetails('목표 예산 전체 강화 순서', 'full')
        + '<p class="up-muted">연속 횟수를 게임의 ×100·×10·×1 버튼으로 나눴습니다. 가격은 각 강화 비용이 누적된다는 가정입니다.</p>'
        + ([now, full, ...stages].some(x => x.approximate) ? '<p class="up-warn">큰 예산은 일부 반복 강화를 묶어 탐색하므로 최적 조합을 놓칠 수 있습니다.</p>' : '')
        + '<div class="up-actions"><button type="button" data-copy="plan">강화 계획 복사</button><button type="button" data-copy="summary">결과 요약 복사</button><button type="button" data-copy="share">공유</button></div>')
      + card('골드 투자 비율과 성능 그래프', chart + progress);
  }

  results.addEventListener('toggle', event => {
    const section = event.target, which = section.dataset?.planOrder;
    if (!active || !section.open || !which || section.dataset.ready) return;
    section.dataset.ready = 'true';
    const order = which === 'now' ? active.now.order : which === 'full' ? active.full.order : active.stages[Number(which)].order;
    section.lastElementChild.innerHTML = orderList(order, which === 'now')
      + (which === 'now' && order.length ? '<p class="up-muted">실제로 끝낸 연속 강화 묶음을 순서대로 체크하세요. 골드는 모델의 예상 사용액을 빼며, 실제 골드와 비용은 게임 값으로 수정할 수 있습니다.</p><button type="button" id="up-apply" disabled>체크한 강화 반영</button>' : '');
  }, true);

  results.addEventListener('change', event => {
    if (!active || event.target.dataset.run === undefined) return;
    const checks = [...results.querySelectorAll('input[data-run]')];
    const i = Number(event.target.dataset.run);
    checks.forEach((box, j) => {
      if (event.target.checked && j < i) box.checked = true;
      if (!event.target.checked && j > i) box.checked = false;
    });
    $('up-apply').disabled = !checks.some(box => box.checked);
  });

  function copyText(which) {
    const { wallet, cfg, now, goal, full, stages, base } = active;
    const header = '스택 연구소 · 알콩이 키우기 계산기 (' + U.STRATEGIES[cfg.strategy] + ')\n';
    const summary = '보유 골드 ' + gold(wallet) + ' · 예상 사용 ' + gold(now.used) + ' · 점수 ' + pct(growth(now.score, base.score))
      + '\n목표 예산 ' + gold(goal) + ' · 일괄 예상 사용 ' + gold(full.used) + ' · 점수 ' + pct(growth(full.score, base.score))
      + '\n' + U.STATS.map((name, i) => name + ' +' + full.counts[i] + '회 → Lv. ' + (cfg.items[i].level + full.counts[i])).join('\n') + '\n비용·성능은 추정값입니다.';
    if (which !== 'plan') return header + summary;
    return header + summary + '\n\n[보유 골드]\n' + orderText(now.order)
      + '\n\n[목표 예산 일괄]\n' + orderText(full.order)
      + '\n\n[단계별]\n' + stages.map((stage, i) => (i + 1) + '단계 ' + gold(stage.budget) + '\n' + orderText(stage.order)).join('\n\n');
  }

  async function copyOrShare(which) {
    const text = copyText(which);
    try {
      if (which === 'share' && navigator.share && (!navigator.canShare || navigator.canShare({ text }))) {
        await navigator.share({ title: document.title, text });
        message('공유를 완료했습니다.');
        return;
      }
      let copied = false;
      if (navigator.clipboard?.writeText) {
        try { await navigator.clipboard.writeText(text); copied = true; } catch { /* Embedded browser fallback. */ }
      }
      if (!copied) {
        const box = document.createElement('textarea');
        box.value = text;
        box.style.position = 'fixed';
        box.style.opacity = '0';
        document.body.append(box);
        box.select();
        const ok = document.execCommand('copy');
        box.remove();
        if (!ok) throw Error('copy unavailable');
      }
      message('클립보드에 복사했습니다.');
    } catch (error) {
      if (error.name === 'AbortError') return;
      let box = $('up-copy-fallback');
      if (!box) {
        box = document.createElement('textarea');
        box.id = 'up-copy-fallback';
        box.setAttribute('aria-label', '계산 결과 복사용 텍스트');
        box.readOnly = true;
        results.lastElementChild.append(box);
      }
      box.value = text;
      box.select();
      message('자동 복사를 사용할 수 없습니다. 선택한 텍스트를 직접 복사해 주세요.', true);
    }
  }

  results.addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!active || !btn) return;
    if (btn.dataset.copy) { copyOrShare(btn.dataset.copy); return; }
    if (btn.id !== 'up-apply') return;
    const counts = [0, 0, 0, 0];
    for (const box of results.querySelectorAll('input[data-run]:checked')) {
      const { i, n } = active.now.order[Number(box.dataset.run)];
      counts[i] += n;
    }
    if (!counts.some(Boolean)) return;
    const updated = U.applyCompleted(active.cfg, counts, active.wallet);
    updated.stats.forEach((stat, i) => setStat(i, stat));
    setGold('up-wallet', updated.wallet);
    $('up-cost-details').open = true;
    calculate(false);
    if (active) message('완료한 강화를 반영했습니다. 새 비용은 게임 값으로 수정할 수 있습니다.');
  });

  calculate(false);
})();
