'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium } = require('playwright');

async function main() {
  const root = path.resolve('dist');
  const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
  const server = http.createServer((req,res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) return res.writeHead(503, {'Content-Type':'application/json'}).end('{}');
    const file = path.resolve(root, '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, {'Content-Type':types[path.extname(file)] || 'application/octet-stream'});
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    const executablePath = process.env.UPGRADE_CHROMIUM;
    browser = await chromium.launch(executablePath ? {executablePath,args:['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote']} : {});
    const context = await browser.newContext({serviceWorkers:'block', viewport:{width:1440,height:900}});
    // Stub only unit computations, to cover both exact ties and a later winner
    // change deterministically. The actual research button and renderer run.
    await context.addInitScript(() => {
      const NativeWorker = window.Worker;
      window.Worker = class {
        constructor(url, ...args) {
          if (!new URL(url, location.href).pathname.endsWith('/unit-worker.js')) return new NativeWorker(url, ...args);
        }
        terminate() { this.closed = true; }
        postMessage({id,kind,sets}) {
          if (kind !== 'compare') return;
          const values = top.__gemDps;
          setTimeout(() => {
            if (this.closed || !values) return;
            this.onmessage?.({data:{id,rows:sets.map((_,i)=>({dps:values[i]*1e12,components:[],stats:{level:21,lib:20,effAtk:100,speed:1}}))}});
          }, 0);
        }
      };
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto('http://127.0.0.1:' + server.address().port + '/research/?tool=gems');
    const frame = page.frameLocator('iframe[data-research-tool="gems"]');
    const cards = frame.locator('.unit-combo'), badges=frame.locator('.unit-combo .combo-winner-badge');
    await cards.first().waitFor();
    if (await cards.count() < 3) await frame.locator("#unit-add-set").evaluate(el => el.click());
    await cards.nth(2).waitFor({state:"attached"});
    assert.equal(await badges.count(),0,'no winner before results');
    const selectGem = (slot,id) => cards.first().locator('select.gem-pick').nth(slot).evaluate((select,value)=>{
      select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));
    },id);
    await selectGem(2,'');
    await selectGem(0,'battle');
    await selectGem(1,'awakening');
    await selectGem(2,'legion');
    assert.equal(await cards.first().locator('h3').innerText(),'A. 전투 각성 군단');
    assert.equal(await cards.first().locator('h3').getAttribute('title'),'A. 전투의 보석 · 각성의 보석 · 군단의 보석');
    assert.equal(await frame.locator('.combo-jump').first().innerText(),'A. 전투 각성 군단');
    await selectGem(2,'glacier');
    assert.equal(await cards.first().locator('h3').innerText(),'A. 전투 각성 빙하');
    await selectGem(2,'legion');
    async function compare(values) {
      await page.evaluate(v => { window.__gemDps = v; }, values);
      await page.locator('#research-run').click();
    }
    await compare([10,30,20]);
    await cards.nth(1).locator('.combo-winner-badge').waitFor();
    assert.equal(await badges.count(),1);
    assert.equal(await badges.first().innerText(),'1위');
    assert.match(await badges.first().evaluate(b=>getComputedStyle(b).backgroundImage),/linear-gradient/);
    assert.equal(await badges.first().locator('svg[aria-hidden=true]').count(),1);
    assert.notEqual(await cards.nth(1).evaluate(card=>getComputedStyle(card).backgroundImage),
      await cards.nth(0).evaluate(card=>getComputedStyle(card).backgroundImage));
    const captureDir = process.env.GEM_COMPARISON_SCREENSHOTS;
    if (captureDir) {
      fs.mkdirSync(captureDir,{recursive:true});
      await cards.nth(1).locator('h3').scrollIntoViewIfNeeded();
      const a=await cards.first().boundingBox(),c=await cards.nth(2).boundingBox();
      await page.screenshot({path:path.join(captureDir,'보석비교-데스크톱.png'),
        clip:{x:Math.max(0,a.x-8),y:Math.max(0,a.y-8),width:c.x+c.width-a.x+16,height:220}});
    }
    await page.setViewportSize({width:390,height:740});
    const nav = frame.locator('#unit-comparison-nav');
    assert.match(await nav.locator('.combo-jump').nth(1).getAttribute('aria-label'),/^B\. .+ · 1위 비교 카드로 이동$/);
    await cards.nth(1).locator('.combo-winner-badge').waitFor();
    assert.equal(await nav.locator('.combo-nav-item.best').count(),1);
    assert.notEqual(await nav.locator('.combo-nav-item.best').evaluate(card=>getComputedStyle(card).backgroundImage),
      await nav.locator('.combo-nav-item').first().evaluate(card=>getComputedStyle(card).backgroundImage));
    await compare([40,20,40]);
    await cards.nth(2).getByText('공동 1위',{exact:true}).waitFor();
    assert.equal(await badges.count(),2);
    assert.equal(await cards.nth(1).locator('.combo-winner-badge').count(),0);
    assert.equal(await nav.locator('.combo-nav-item.best').count(),2);
    assert.deepEqual(errors,[]);
    console.log('Gem comparison: actual run button, desktop/mobile winner, ties, and winner replacement OK');
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
