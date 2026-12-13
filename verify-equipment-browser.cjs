'use strict';
const A = require('node:assert/strict'), P = require('node:path'), F = require('node:fs'), H = require('node:http');
const { chromium } = require('playwright');
(async () => {
  const root = P.resolve('dist');
  const types = { '.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2' };
  const server = H.createServer((req,res) => {
    const url = new URL(req.url, 'http://local'), route = url.pathname;
    if (route.startsWith('/api/')) { res.writeHead(503,{'Content-Type':'application/json'}); return res.end('{}'); }
    const file = P.resolve(root,'.' + route + (route.endsWith('/')?'index.html':''));
    if (!file.startsWith(root+P.sep) || !F.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200,{'Content-Type':types[P.extname(file)] || 'application/octet-stream'});
    F.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0,'127.0.0.1',r));
  let browser;
  try {
    const executablePath = process.env.UPGRADE_CHROMIUM;
    browser = await chromium.launch({executablePath,args:executablePath?['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote']:[]});
    const context = await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
    const page = await context.newPage();
    const errors = [], missing = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.status() === 404 && !r.url().includes('/api/')) missing.push(r.url()); });
    const url = 'http://127.0.0.1:' + server.address().port;
    await page.goto(url+'/upgrade/');
    await page.getByRole('link',{name:'츄르 장비 뽑기',exact:true}).click();
    await page.waitForURL('**/equipment/');
    const frame = page.frameLocator('iframe[src="/equipment/"]');
    await frame.getByRole('heading',{name:'츄르 장비 뽑기',exact:true}).waitFor();
    for (const [width,height] of [[1440,900],[390,740],[320,600]]) {
      await page.setViewportSize({width,height});
      await frame.locator('#eq-level-0').fill('8');
      await frame.locator('#eq-level-1').fill('8');
      const box = await frame.locator('#eq-results').boundingBox();
      A.ok(box && box.y + box.height <= height - (width < 760 ? 60 : 0),
        'dashboard fits above workspace navigation: ' + width + '×' + height + ', bottom ' + (box?.y + box?.height));
    }
    // Also test the direct standalone entry and persisted interaction.
    await page.goto(url+'/equipment/');
    for (const [width,height] of [[1440,900],[390,740],[320,600]]) {
      await page.setViewportSize({width,height});
      A.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false);
      A.ok(await page.evaluate(() => document.querySelector('#eq-results').getBoundingClientRect().bottom <= innerHeight),
        'dashboard buttons fit on direct page: ' + width + '×' + height);
    }
    A.match(await page.locator('#eq-equipped-0').innerText(),/강화 대포 I/);
    A.match(await page.locator('#eq-equipped-1').innerText(),/일반 전차 III/);
    await page.locator('#eq-equipped-0').click();
    A.equal(await page.locator('#eq-picker img').count(),20);
    await page.getByRole('button',{name:'낡은 대포 II 선택',exact:true}).click();
    await page.locator('#eq-equipped-1').click();
    await page.getByRole('button',{name:'낡은 전차 III 선택',exact:true}).click();
    await page.locator('#eq-objective').selectOption('attack');
    await page.locator('#eq-level-0').fill('2');
    await page.locator('#eq-count-0').fill('199');
    await page.locator('#eq-wallet').fill('500');
    A.match(await page.locator('#eq-results').innerText(),/대포\s+100회/);
    A.match(await page.locator('#eq-results').innerText(),/사용 츄르\s+500/);
    A.doesNotMatch(await page.locator('#eq-results').innerText(),/Lv.2 → Lv.3/);
    await page.getByRole('button',{name:'세부 보기',exact:true}).click();
    A.match(await page.getByRole('dialog',{name:'세부 결과'}).innerText(),/Lv.2 → Lv.3/);
    await page.keyboard.press('Escape');
    A.equal(await page.locator('#eq-detail').isVisible(),false);
    A.equal(await page.locator('[data-eq-dialog="eq-detail"]').evaluate(el => el === document.activeElement),true);
    await page.getByRole('button',{name:'캐릭터 레벨 설정',exact:true}).click();
    await page.locator('#eq-base-0').fill('1100');
    await page.locator('#eq-settings [data-eq-close]').click();
    await page.reload();
    A.match(await page.locator('#eq-equipped-0').innerText(),/낡은 대포 II/);
    A.match(await page.locator('#eq-equipped-1').innerText(),/낡은 전차 III/);
    A.equal(await page.locator('#eq-count-0').inputValue(),'199');
    A.equal(await page.locator('#eq-base-0').inputValue(),'1100');
    await page.getByRole('button',{name:'소환 확률표',exact:true}).click();
    await page.locator('#eq-table-level').selectOption('15');
    A.match(await page.locator('#eq-odds').innerText(),/마도 대포 IV/);
    A.match(await page.locator('#eq-odds').innerText(),/마도 전차 IV/);
    A.deepEqual(errors,[]); A.deepEqual(missing,[]);
    if (process.env.EQ_SCREENSHOT) {
      await page.keyboard.press('Escape');
      await page.setViewportSize({width:390,height:740});
      await page.evaluate(() => scrollTo(0,0));
      await page.screenshot({path:process.env.EQ_SCREENSHOT});
    }
    console.log('equipment browser: shared tab, responsive widths, independent icon selection, level crossing, odds and restore OK');
  } finally {
    await browser?.close();
    await new Promise(r=>server.close(r));
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
