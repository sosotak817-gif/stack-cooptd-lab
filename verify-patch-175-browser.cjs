'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const server=http.createServer((req,res)=>{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);let file=path.join(__dirname,'dist',pathname);if(pathname.endsWith('/'))file=path.join(file,'index.html');try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.statusCode=404;res.end('not found');}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;try{browser=await chromium.launch({channel:'msedge',headless:true});}catch{try{browser=await chromium.launch({headless:true});}catch{browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});}}try{
 for(const viewport of [{width:1440,height:900},{width:393,height:852}]){
  const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/units/?unit=mimic');await page.waitForFunction(()=>document.querySelector('#unit-name')?.textContent?.includes('미믹'));
  await page.locator('[data-renew-tabs] [data-view=guide]').click();await page.getByText('해방 능력과 공격력 성장 보기',{exact:true}).click();const skills=await page.locator('#unit-liberation').innerText();assert.ok(skills.includes('4번째 미믹'));assert.ok(skills.includes('7번째 미믹'));assert.ok(skills.includes('미확인'));
  await page.getByText('4번째 소환 · 일반/찬란한 불꽃 15종',{exact:true}).click();
  assert.ok((await page.locator('#unit-liberation').innerText()).includes('방벽 붕괴'));
  await page.getByText('7번째 선물 · 당첨 초마신 성장 조건',{exact:true}).click();await page.getByRole('button',{name:'균등 확률로 초마신 추첨'}).click();assert.notEqual(await page.getByLabel('미믹 당첨 초마신').inputValue(),'');await page.getByLabel('미믹 당첨 초마신').selectOption('clara');assert.ok((await page.locator('#unit-liberation').innerText()).includes('해방 개수 제한 없음'));
  await page.locator('[data-renew-tabs] [data-view=conditions]').click();await page.locator('#unit-altar-open').click();
  const select=page.getByLabel('미믹 선물 불꽃');assert.equal(await select.locator('optgroup').count(),2);
  await page.getByRole('button',{name:'균등 확률로 선물 추첨'}).click();assert.ok((await page.locator('.mimic-gift-settings [role=status]').innerText()).includes('6.67%'));await select.selectOption('f-atkspd-r');await page.locator('#unit-altar-apply').click();
  assert.ok((await page.locator('#unit-altar-open').innerText()).includes('미믹'));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.goto(origin+'/units/?unit=asura');await page.waitForFunction(()=>document.querySelector('#unit-name')?.textContent?.includes('아수라'));
  await page.locator('[data-renew-tabs] [data-view=guide]').click();await page.getByText('해방 능력과 공격력 성장 보기',{exact:true}).click();assert.ok((await page.locator('#unit-liberation').innerText()).includes('5개씩'));
  await page.goto(origin+'/lab/');await page.waitForFunction(()=>window.StackLabAccount?.snapshot()?.you);
  assert.equal(await page.evaluate(()=>typeof CoopMimic.render),'function');
  assert.deepEqual(errors,[]);
  await page.close();console.log('1.7.5 browser',viewport.width,'passed');
 }
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
