(() => {
  'use strict';
  const E = window.StackAlkongiEquipment, U = window.StackUpgrade;
  const $ = id => document.getElementById(id);
  const decimal = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });
  const pctFmt = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 4 });
  const gold = n => decimal.format(n) + '츄르';
  const pct = n => pctFmt.format(n * 100) + '%';
  const status = $('eq-status'), dialog = $('eq-picker');
  const savedKey = 'stacklab:equipment-form:v1';
  const baseLevels = U.CURRENT_LEVELS;
  let equipped = [8, 6], picking = -1, openedBy = null;

  $('eq-tracks').innerHTML = E.TYPES.map((name, i) => '<section class="up-tile eq-track"><h3>' + name + '</h3>'
    + '<button class="eq-pick-button" type="button" id="eq-equipped-' + i + '" data-pick="' + i + '" aria-haspopup="dialog"></button>'
    + '<div class="up-grid"><label class="up-field">' + 'Lv.<input aria-label="' + name + ' 소환 레벨" id="eq-level-' + i + '" inputmode="numeric" maxlength="4"></label>'
    + '<label class="up-field">진행 횟수<input aria-label="' + name + ' 현재 레벨 뽑기 횟수" id="eq-count-' + i + '" inputmode="numeric" maxlength="7"></label></div>'
    + '<p class="eq-progress" id="eq-progress-' + i + '"></p></section>').join('');
  $('eq-table-level').innerHTML = Array.from({ length:E.MAX_LEVEL }, (_, i) => '<option value="' + (i + 1) + '">Lv.' + (i + 1) + '</option>').join('');
  const fields = ['eq-wallet','eq-objective', ...E.TYPES.flatMap((_, i) => ['level','count','base'].map(k => 'eq-' + k + '-' + i))];
  $('eq-wallet').value = '621';
  E.TYPES.forEach((_, i) => { $('eq-level-' + i).value = '2'; $('eq-count-' + i).value = '0'; });
  function importLevels() {
    const profile = window.StackUpgradeStore.load();
    E.TYPES.forEach((_, i) => {
      const v = profile?.fields?.['up-' + i + '-level'];
      $('eq-base-' + i).value = /^\d{1,9}$/.test(v ?? '') ? v : baseLevels[i];
    });
    return !!profile;
  }
  importLevels();
  try {
    const saved = JSON.parse(localStorage.getItem(savedKey));
    for (const id of fields) {
      const field = $(id), value = saved?.fields?.[id];
      if (typeof value === 'string' && value.length <= 20 &&
          (field.tagName !== 'SELECT' || [...field.options].some(o => o.value === value))) field.value = value;
    }
    if (Array.isArray(saved?.equipped) && saved.equipped.length === 2 &&
        saved.equipped.every(n => Number.isInteger(n) && n >= -1 && n <= 19)) equipped = saved.equipped;
  } catch { /* Optional device-local storage. */ }

  function save() {
    try { localStorage.setItem(savedKey, JSON.stringify({ equipped, fields:Object.fromEntries(fields.map(id => [id,$(id).value])) })); }
    catch { /* Storage can be blocked. */ }
  }

  function int(id) {
    const v = $(id).value.trim();
    return /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(v) ? Number(v.replaceAll(',', '')) : NaN;
  }

  function icon(item, size) {
    return item ? '<img src="' + item.icon + '" alt="" width="' + size + '" height="' + size + '">' : '';
  }
  function bonus(item, i) {
    return item ? (i ? '체력' : '공격력') + ' +' + decimal.format(item.flat) + (item.bonus ? ' · +' + item.bonus + '%' : '') : '장비 보너스 없음';
  }
  function showEquipped() {
    E.TYPES.forEach((name, i) => {
      const choice = E.CATALOG[i][equipped[i]], btn = $('eq-equipped-' + i);
      btn.innerHTML = icon(choice,41) + '<span><strong>' + (choice?.name || '장착 없음')
        + '</strong><small>' + bonus(choice,i) + '</small></span><b aria-hidden="true">›</b>';
      btn.setAttribute('aria-label', name + ' 장착 장비 선택: ' + (choice?.name || '장착 없음'));
    });
  }

  function pick(i, button) {
    picking = i;
    openedBy = button;
    $('eq-picker-title').textContent = E.TYPES[i] + ' 장착 장비 선택';
    const items = E.CATALOG[i];
    $('eq-options').innerHTML = '<button type="button" class="eq-choice eq-none" data-rank="-1" aria-pressed="' + (equipped[i] === -1) + '">장착 없음</button>'
      + Array.from({ length:5 }, (_, group) => {
        const list = items.slice(group * 4, group * 4 + 4);
        return '<fieldset><legend>' + list[0].grade + '등급</legend><div class="eq-choice-grid">'
          + list.map(item => '<button type="button" class="eq-choice" data-rank="' + item.rank
            + '" aria-label="' + item.name + ' 선택" aria-pressed="' + (item.rank === equipped[i]) + '">'
            + icon(item,43) + '<b>' + item.grade + ' · ' + ['I','II','III','IV'][item.stage - 1] + '</b><span>+' + decimal.format(item.flat)
            + (item.bonus ? '<br>+' + item.bonus + '%' : '') + '</span></button>').join('') + '</div></fieldset>';
      }).join('');
    dialog.showModal();
    dialog.querySelector('[aria-pressed=true]')?.focus();
  }
  $('eq-picker-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { openedBy?.focus(); picking = -1; });
  $('eq-options').addEventListener('click', event => {
    const btn = event.target.closest('[data-rank]');
    if (!btn || picking < 0) return;
    equipped[picking] = Number(btn.dataset.rank);
    dialog.close();
    showEquipped();
    recalc();
  });

  function statLabel(track) { return track.type ? '체력' : '공격력'; }
  const growth = (after, before) => pct(after / before - 1);

  function render(result) {
    const { best, bulkOnly, tracks, objective } = result;
    const ended = tracks.some(t => t.end.level > E.MAX_LEVEL);
    const noGain = !best.used;
    const number = n => decimal.format(n);
    const shortPct = n => (n > 0 && n < .0001 ? '&lt;0.01' : n > .9999 ? '&gt;99.99' : number(n * 100)) + '%';
    const clicks = t => [
      t.packs ? '100회 × ' + number(t.packs) : '',
      t.singles ? '1회 × ' + number(t.singles) : ''
    ].filter(Boolean).join(' + ');
    $('eq-results').innerHTML = '<section class="up-card eq-recommendation" aria-labelledby="eq-result-heading">'
      + '<div class="eq-result-head"><h2 id="eq-result-heading">' + (noGain ? '이번엔 츄르 아끼기' : '추천 뽑기') + '</h2>'
      + '<button type="button" data-eq-dialog="eq-detail">세부 보기</button></div>'
      + '<div class="eq-result-metrics"><p>사용 츄르 <b>' + number(best.used) + '</b></p><p>남는 츄르 <b>' + number(best.left) + '</b></p></div>'
      + (noGain ? '<p class="eq-empty">이 예산으로는 상위 장비를 직접 뽑기 어려워요.</p>' :
        '<div class="eq-summary" aria-label="장비별 추천">' + tracks.map(t =>
        '<div class="eq-summary-row"><strong>' + E.TYPES[t.type] + '</strong><span class="eq-action">'
        + (t.draws ? number(t.draws) + '회 <small>' + clicks(t) + '</small>' : '건너뛰기')
        + '</span><span class="eq-chance">' + (t.draws ? '상위 장비 ' + shortPct(t.improvementChance) : '—') + '</span></div>'
      ).join('') + '</div>')
      + (ended ? '<p class="eq-limit">Lv.16 이후 미반영</p>' : '') + '</section>';
    $('eq-detail-body').innerHTML = '<p class="eq-card-sub">'
      + (objective === 'balanced' ? '균형 점수' : objective === 'attack' ? '기대 공격력' : '기대 체력') + ' +' + pct(best.score - 1) + '</p>'
      + (best.draws.some((n,i) => n !== bulkOnly.draws[i]) ? '<p class="eq-card-sub">100회 버튼만 쓸 경우 ' + gold(bulkOnly.used) + ' 사용 · ' + gold(bulkOnly.left) + ' 남김 · 점수 +' + pct(bulkOnly.score - 1) + '</p>' : '')
      + (ended ? '<p class="up-warn">Lv.16부터는 확률표가 확인되지 않아 추가 지출을 추천하지 않습니다.</p>' : '')
      + '<div class="eq-columns">' + tracks.map(t => '<section class="up-tile"><h3 class="eq-track-title">'
        + E.TYPES[t.type] + ' · ' + decimal.format(t.draws) + '회</h3><p class="eq-cost">×100 버튼 ' + decimal.format(t.packs) + '번 · ×1 버튼 '
        + decimal.format(t.singles) + '번 · ' + gold(t.used) + '</p><p>소환 Lv.' + t.start.level + ' → Lv.' + t.end.level
        + ' (' + decimal.format(t.end.elapsed) + '/' + decimal.format(t.end.required) + '회)</p><p>더 좋은 장비를 직접 뽑을 확률 <b>' + pct(t.improvementChance)
        + '</b></p><p>기대 ' + statLabel(t) + ' <b>' + decimal.format(t.before) + ' → ' + decimal.format(t.after) + '</b> (+' + growth(t.after,t.before) + ')</p>'
        + (t.intervals.length ? '<details><summary>어느 레벨에서 뽑나요?</summary><p>' + t.intervals.map(span => 'Lv.' + span.level + ' ' + decimal.format(span.draws) + '회').join(' · ') + '</p></details>' : '')
        + (!t.draws && t.unlock && t.unlock.level > t.start.level ? '<p class="up-muted">현재보다 강한 장비가 처음 나오는 레벨: Lv.' + t.unlock.level
          + '. 첫 가능 뽑기까지 최소 ' + decimal.format(t.unlock.draws) + '회. 가장 싼 버튼 조합으로는 '
          + decimal.format(t.unlock.planned) + '회 (' + gold(t.unlock.cost) + '). 획득 보장은 아닙니다.</p>' : '')
        + '</section>').join('') + '</div>'
      + '<p class="up-muted">기대값은 여러 번 반복했을 때의 평균이며 이번 결과를 보장하지 않습니다. 장비 효과는 (기본 스탯 + 고정 증가량) × (1 + 증가율)로 가정합니다.</p>';
  }

  function recalc() {
    save();
    try {
      const input = E.TYPES.map((name, i) => {
        const level = int('eq-level-' + i), count = int('eq-count-' + i), statLevel = int('eq-base-' + i);
        const base = U.statAtLevel(i, statLevel).value;
        let total;
        try { total = E.totalFromProgress(level,count); }
        catch (err) { $('eq-progress-' + i).textContent = err.message; throw Error(name + ': ' + err.message); }
        const p = E.progression(total);
        $('eq-progress-' + i).textContent = p.level > E.MAX_LEVEL ? '확률표 범위 끝' : '다음 Lv.까지 ' + decimal.format(p.remaining) + '회';
        return { total, equipped:equipped[i], base };
      });
      render(E.optimize({ wallet:int('eq-wallet'), objective:$('eq-objective').value, cannon:input[0], tank:input[1] }));
      status.textContent = '';
    } catch (err) {
      status.textContent = err.message;
      $('eq-results').replaceChildren();
    }
  }
  $('up-form').addEventListener('submit', event => { event.preventDefault(); recalc(); });
  $('up-form').addEventListener('input', event => { if (fields.includes(event.target.id)) recalc(); });
  $('eq-tracks').addEventListener('click', event => {
    const button = event.target.closest('[data-pick]');
    if (button) pick(Number(button.dataset.pick), button);
  });
  $('eq-use-upgrade').addEventListener('click', () => {
    const found = importLevels();
    recalc();
    $('eq-settings-status').textContent = found ? '골드 계산기에서 공격력·체력 레벨을 가져왔어요.' : '저장된 레벨이 없어 사진 예시 레벨을 사용했어요.';
  });

  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-eq-dialog]');
    if (trigger) $(trigger.dataset.eqDialog).showModal();
    const close = event.target.closest('[data-eq-close]');
    if (close) close.closest('dialog').close();
  });

  function drawOdds() {
    const rows = E.odds(Number($('eq-table-level').value));
    $('eq-odds').innerHTML = '<ul class="eq-odds-list">' + rows.map(row => {
      const a = E.CATALOG[0][row.rank], h = E.CATALOG[1][row.rank];
      return '<li><span>' + icon(a,25) + a.name + '</span><span>' + icon(h,25) + h.name
        + '</span><b>' + row.percent.toFixed(2) + '%</b></li>';
    }).join('') + '</ul>';
  }
  $('eq-table-level').value = '2';
  $('eq-table-level').addEventListener('change',drawOdds);
  drawOdds();
  showEquipped();
  recalc();
})();
