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
    await page.locator('#up-next').waitFor();
    A.match(await page.locator('#up-next').innerText(),/치명타 피해/);
    A.match(await page.locator('#up-next').innerText(),/공격력 \(58\.3K\)/);
    await page.locator('#up-wallet').fill('');
    A.match(await page.locator('#up-next').innerText(),/치명타 피해/);
    await page.locator('#up-0-level').fill('20');
    await page.locator('#up-1-level').fill('20');
    await page.locator('#up-2-level').fill('200');
    await page.locator('#up-3-level').fill('100');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('stacklab:upgrade-form:v1')).fields['up-3-level'] === '100');
    await page.getByRole('link', {name:'스테이지 클리어 각',exact:true}).click();
    await page.waitForURL('**/alkongi-stage/');
    const frame = page.frameLocator('iframe[src="/alkongi-stage/"]');
    await frame.getByRole('heading',{name:'스테이지 클리어 각',exact:true}).waitFor();
    A.match(await frame.locator('#as-player').innerText(),/육성 저장값.*치확 50%/);
    A.equal(await frame.locator('#as-count').inputValue(),'3');
    for (const [id,value] of Object.entries({'mob-hp':'2K','mob-damage':'0','boss-hp':'3K','boss-damage':'1'}))
      await frame.locator('#as-'+id).fill(value);
    A.match(await frame.locator('#as-result').innerText(),/올크리로 클리어 가능/);
    A.match(await frame.locator('#as-result').innerText(),/256회/);
    A.equal(await frame.locator('#as-mob-hp').inputValue(),'2');
    A.equal(await frame.locator('#as-mob-hp-unit').inputValue(),'K');
    await frame.locator('#as-mob-hp').fill('1.65');
    await frame.locator('#as-boss-hp').fill('0.0031');
    await frame.locator('#as-boss-hp-unit').selectOption('M');
    A.match(await frame.locator('#as-result').innerText(),/32회/);
    await frame.locator('#as-mob-hp-unit').selectOption('');
    await frame.locator('#as-mob-hp').fill('0.5');
    A.match(await frame.locator('#as-result').innerText(),/32회/);
    await frame.locator('#as-mob-hp').fill('2.01k');
    A.match(await frame.locator('#as-result').innerText(),/256회/);
    for(const [width,height] of [[1440,900],[390,740],[320,600]]) {
      await page.setViewportSize({width,height});
      const box = await frame.locator('.as-result').boundingBox();
      A.ok(box && box.y + box.height <= height - (width < 760 ? 60 : 0), 'result fits ' + width + '×' + height + ': ' + (box?.y+box?.height));
      A.equal(await frame.locator('html').evaluate(el=>el.scrollWidth > el.clientWidth),false);
    }
    await frame.locator('#as-boss-damage').fill('2K');
    A.match(await frame.locator('#as-result').innerText(),/올크리여도 클리어 불가/);
    await frame.getByRole('button',{name:'세부 보기',exact:true}).click();
    await frame.locator('#as-speed').fill('1.1');
    await frame.getByRole('button',{name:'닫기',exact:true}).click();
    await page.goto(url+'/alkongi-stage/');
    A.match(await page.locator('#as-result').innerText(),/올크리여도 클리어 불가/);
    A.equal(await page.locator('#as-speed').inputValue(),'1.1');
    A.equal(await page.locator('#as-boss-hp').inputValue(),'0.0031');
    A.equal(await page.locator('#as-boss-hp-unit').inputValue(),'M');
    await page.evaluate(() => {
      const key = 'stacklab:alkongi-stage:v1';
      const prior = JSON.parse(localStorage.getItem(key));
      prior['as-boss-hp'] = '530.4K';
      delete prior['as-boss-hp-unit'];
      localStorage.setItem(key, JSON.stringify(prior));
    });
    await page.reload();
    A.equal(await page.locator('#as-boss-hp').inputValue(),'530.4');
    A.equal(await page.locator('#as-boss-hp-unit').inputValue(),'K');
    A.deepEqual(errors,[]); A.deepEqual(missing,[]);
    console.log('Alkongi browser: saved growth stats, live clear dashboard, mobile fit, modal and restore OK');
  } finally {
    await browser?.close();
    await new Promise(r=>server.close(r));
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
