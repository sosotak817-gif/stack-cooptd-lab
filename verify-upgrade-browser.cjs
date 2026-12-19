// Optional: install Playwright and Chromium, then run against the completed build.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

async function main() {
  const root = path.resolve('dist');
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (pathname.startsWith('/api/')) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end('{}');
      return;
    }
    const file = path.resolve(root, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    const override = process.env.UPGRADE_CHROMIUM;
    browser = await chromium.launch({ executablePath: override || undefined, args: override ? ['--no-sandbox', '--disable-dev-shm-usage', '--single-process', '--no-zygote'] : [] });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    const page = await context.newPage();
    const errors = [], missing = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => { if (response.status() === 404 && !response.url().includes('/api/')) missing.push(response.url()); });
    const base = 'http://127.0.0.1:' + server.address().port;
    await page.goto(base + '/');
    const homeLink = page.locator('.dashboard-tools a[href="/upgrade/"]');
    assert.match(await homeLink.innerText(), /\(베타\)/);
    assert.equal(await homeLink.locator('img').getAttribute('src'), '/assets/alkongi/home-face.png');
    await homeLink.click();
    await page.waitForURL('**/upgrade/');
    await page.locator('#up-results h2').first().waitFor();
    assert.match(await page.locator('#up-quick').innerText(), /89.3K/);
    const menuLink = page.locator('.lab-sidebar a[aria-current="page"]');
    assert.equal(await menuLink.getAttribute('href'), '/upgrade/');
    assert.match(await menuLink.innerText(), /\(베타\)/);
    assert.equal(await menuLink.locator('img').getAttribute('src'), '/assets/alkongi/mascot.png');
    assert.equal(await page.locator('#up-goal,#up-division,#up-custom').count(), 0);
    assert.equal(await page.locator('#up-stats input').count(), 4);
    assert.match(await page.locator('#up-preview-0').innerText(), /12,900[\s\S]*85K 관측/);
    assert.match(await page.locator('#up-preview-1').innerText(), /63,850[\s\S]*79.4K 관측/);
    assert.match(await page.locator('#up-preview-2').innerText(), /77.4%[\s\S]*749.8K 관측/);
    assert.match(await page.locator('#up-preview-3').innerText(), /2,035%[\s\S]*564.8K 관측/);
    assert.equal(await page.locator('.up-game-stat img').count(), 8);
    assert.equal(await page.locator('#up-preview-buttons [aria-pressed=true]').innerText(), '×1');
    await page.getByRole('button', { name: '×100', exact: true }).click();
    for (const [i, label] of ['9.9M', '9.2M', '171.5M', '108M'].entries())
      assert((await page.locator('#up-preview-' + i).innerText()).includes(label + ' 관측'));
    await page.getByRole('button', { name: '×10', exact: true }).click();
    for (const [i, label] of ['862.3K', '805K', '8M', '5.9M'].entries())
      assert((await page.locator('#up-preview-' + i).innerText()).includes(label + ' 관측'));
    await page.locator('#up-0-level').fill('1060');
    await page.getByRole('button', { name: '×100', exact: true }).click();
    assert.match(await page.locator('#up-preview-0').innerText(), /11,700/);
    assert.match(await page.locator('#up-preview-0').innerText(), /5.1M/);
    await page.waitForFunction(() => document.querySelector('#up-quick').textContent.includes('89.3K'));
    assert.match(await page.locator('#up-quick').innerText(), /89.3K/);
    await page.getByRole('button', { name: '×10', exact: true }).click();
    assert.match(await page.locator('#up-preview-2').innerText(), /79.4%[\s\S]*8M 관측/);
    assert.ok(await page.locator('#up-0-level').isVisible());


    const fit = async width => {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no horizontal overflow at ' + width);
    };
    await fit(1440);
    await fit(390);
    await page.getByRole('button', { name: '☰ 메뉴' }).click();
    assert.equal(await page.locator('.lab-sidebar a[aria-current="page"]').isVisible(), true);
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'비용 기록',exact:true}).click();
    await page.locator('#up-cost-title').click();
    await page.locator('#up-observation-editor > summary').click();
    await page.getByRole('button', { name: '×1', exact: true }).click();
    await page.locator('#up-1-level').fill('990');
    assert.match(await page.locator('#up-preview-1').innerText(), /K 보정/);
    await page.locator('#up-observation-level').fill('990');
    await page.locator('#up-observation-price').fill('35.5K');
    await page.getByRole('button', { name: '관측값 추가·갱신' }).click();
    assert.match(await page.locator('#up-preview-1').innerText(), /35.5K 관측/);
    await page.reload();
    assert.match(await page.locator('#up-preview-1').innerText(), /35.5K 관측/);
    await page.locator('#up-cost-title').click();
    await page.locator('#up-observation-editor > summary').click();
    await page.getByRole('button', { name: 'Lv. 990 기록 삭제' }).click();
    assert.match(await page.locator('#up-preview-1').innerText(), /K 보정/);
    await page.locator('#up-calibration').uncheck();
    await page.locator('#up-1-cost-1').fill('36');
    await page.locator('#up-1-cost-1-unit').selectOption('K');
    assert.match(await page.locator('#up-preview-1').innerText(), /36K/);
    await page.locator('#up-calibration').check();

    await page.getByRole('button',{name:'계획',exact:true}).click();
    await fit(320);
    await page.locator('#up-wallet').evaluate(input => {
      const clip = new DataTransfer();
      clip.setData('text/plain', '12.5M');
      input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: clip, bubbles: true, cancelable: true }));
    });
    assert.equal(await page.locator('#up-wallet').inputValue(), '12.5');
    assert.equal(await page.locator('#up-wallet-unit').inputValue(), 'M');
    await page.getByRole('button', { name: '계산하기' }).click();
    await page.reload();
    assert.equal(await page.locator('#up-wallet').inputValue(), '12.5');
    assert.match(await page.locator('#up-quick').textContent(), /12.5M/);
    assert.equal(await page.locator('.up-steps, [data-plan-order="full"]').count(), 0);
    await page.locator('#up-cap').fill('200');
    await page.getByRole('button', { name: '계산하기' }).click();
    assert.match(await page.locator('#up-status').innerText(), /확률 상한/);
    await page.locator('#up-cap').fill('100');
    await page.getByRole('button', { name: '계산하기' }).click();
    await page.locator('details[data-plan-order="now"] > summary').click();
    await page.locator('input[data-run="0"]').check();
    const beforeLevels = await page.locator('input[id$="-level"]').evaluateAll(fields => fields.map(x => Number(x.value)));
    await page.locator('#up-apply').click();
    const afterLevels = await page.locator('input[id$="-level"]').evaluateAll(fields => fields.map(x => Number(x.value)));
    assert(afterLevels.some((n, i) => n > beforeLevels[i]));
    assert.match(await page.locator('#up-status').innerText(), /완료한 강화/);
    await page.getByRole('button',{name:'비용 기록',exact:true}).click();
    await page.locator("#up-calibration").uncheck();
    assert(await page.locator('.up-warn[id^=up-est-]:visible').count() > 0);
    await page.locator("#up-calibration").check();
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: text => { window.upCopied = text; return Promise.resolve(); } } }));
    await page.reload();
    await page.locator('button[data-copy="plan"]').click();
    assert.match(await page.evaluate(() => window.upCopied), /\[보유 골드 강화 순서\]/);
    assert.deepEqual(errors, []);
    assert.deepEqual(missing, []);
    console.log('upgrade browser: navigation, desktop/mobile widths, paste, restore, level-derived stats, wallet-only plans, apply and copy OK');
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
