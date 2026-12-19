import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import assert from 'node:assert/strict';
const types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',woff2:'font/woff2',webp:'image/webp',png:'image/png'};
const server=createServer(async(req,res)=>{const url=new URL(req.url,'http://localhost');let path=url.pathname;if(path.startsWith('/api/')){res.writeHead(503,{'Content-Type':'application/json'}).end('{}');return;}if(path.endsWith('/'))path+='index.html';try{const bytes=await readFile(process.cwd()+'/dist'+path);res.writeHead(200,{'Content-Type':types[path.split('.').pop()]||'application/octet-stream'}).end(bytes)}catch{res.writeHead(404).end() }});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const b=await chromium.launch({...(process.env.UPGRADE_CHROMIUM?{executablePath:process.env.UPGRADE_CHROMIUM}:{}),args:['--no-sandbox']});
const routes={lab:['전장','덱 설정','DPS','프리셋'],giant:['페이즈 결과','전장','덱 설정','상세 DPS'],stages:['진행 결과','라운드별','덱 비교','조건'],wall:['추천','배치','조건'],growth:['추천','후보 비교','조건'],diagnosis:['진단','실패 구간','조건'],guide:['다음 할 일','단계별 로드맵','용어'],decks:['공략 목록','내 공략','작성'],upgrade:['강화','계획','비용 기록'],equipment:['추천','장비','확률'],'alkongi-stage':['판정','몬스터','전투 가정'],'dealer-tiers':['집계','투표','내 기록'],'gem-tiers':['집계','투표','내 기록'],'dealer-tiers/create':['편집','미리보기'],'gem-tiers/create':['편집','미리보기'],'weekly-puzzle':['오늘의 문제','내 배치','기록'],rankings:['순위','내 기록','배치 비교'],'rankings/achievements':['전체 순위','내 순위'],achievements:['진행 중','완료'],'mobile-assistant':['내 덱 분석','iPhone','Android']};
let failures=[];try{for(const width of [320,1366]){
const page=await b.newPage({viewport:{width,height:820},serviceWorkers:'block'});page.setDefaultTimeout(3600);let errors=[];page.on('pageerror',e=>errors.push(e.message));
for(const [route,names] of Object.entries(routes))try{
 errors=[];await page.goto(base+'/'+route+'/',{waitUntil:'domcontentloaded'});
 const nav=page.locator('[data-renew-tabs]');await nav.waitFor();
 assert.deepEqual(await nav.getByRole('button').allTextContents(),names,route);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),route+' view overflows');
 const tabs=nav.locator('button:not([aria-haspopup])');
 for(const chosen of await tabs.all()){
  const id=await chosen.getAttribute('data-view');await chosen.click();
  assert.equal(await chosen.getAttribute('aria-current'),'true',route+': '+id);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),route+' '+id+' overflows');
 }
 const helps={stages:'#renew-stage-help',wall:'#renew-wall-help',growth:'.growth-basis',diagnosis:'.growth-basis'};
 if(helps[route]){
  const help=page.locator(helps[route]);assert.equal(await help.evaluate(el=>el.open),false);
  await help.locator('summary').click();assert.equal(await help.evaluate(el=>el.open),true);
  await nav.locator('button[data-view="results"]').click();assert.equal(await help.isVisible(),false);
  await nav.locator('button[data-view="conditions"]').click();assert.equal(await help.evaluate(el=>el.open),true);
 }
 if(route==='equipment'){
  await nav.getByRole('button',{name:'소환 확률표',exact:true}).click();
  assert.equal(await page.locator('#eq-rates').isVisible(),true);
  await page.keyboard.press('Escape');
 }
 assert.deepEqual(errors,[]);
 console.log(width,route,'OK');
}catch(e){const msg=width+' '+route+' '+e.message.split('\n')[0];failures.push(msg);console.log(msg)}
for(const route of ['','account','admin','fortune','updates','research','board','boss-sim','charts','dps-compare','dps-rank','lib-sim','tickets','wall-sim'])try{
 errors=[];const res=await page.goto(base+(route?'/'+route+'/':'/'),{waitUntil:'domcontentloaded'});
 assert.equal(res.status(),200);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),route+' view overflows');
 assert.deepEqual(errors,[]);
 console.log(width,route||'home','OK');
}catch(e){const msg=width+' '+route+' '+e.message.split('\n')[0];failures.push(msg);console.log(msg)}
await page.close();
}}finally{await b.close();await new Promise(r=>server.close(r))}
if(failures.length){console.error(failures);process.exitCode=1}
