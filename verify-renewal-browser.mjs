import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const repo=process.cwd(),mime={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',png:'image/png',webp:'image/webp',woff2:'font/woff2'};
const server=createServer(async(q,s)=>{let path=new URL(q.url,'http://localhost').pathname;if(path==='/api/visitors'&&q.method==='GET'){s.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({days:Array.from({length:7},(_,i)=>({date:'2026-12-'+(14+i),visitors:41+i*3}))}));return}if(path.startsWith('/api/')){s.writeHead(503,{'Content-Type':'application/json'}).end('{}');return}if(path.endsWith('/'))path+='index.html';try{const b=await readFile(repo+'/dist'+path);s.writeHead(200,{'Content-Type':mime[path.split('.').pop()]||'application/octet-stream'}).end(b)}catch{s.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;const b=await chromium.launch({...(process.env.UPGRADE_CHROMIUM?{executablePath:process.env.UPGRADE_CHROMIUM}:{}),args:['--no-sandbox']});
try{for(const width of [320,390,1366]){
 const p=await b.newPage({viewport:{width,height:width===320?600:780},serviceWorkers:'block'});p.setDefaultTimeout(12000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base);await p.evaluate(()=>document.fonts.ready);
 assert.equal(await p.locator('.renewal-home .tool-tile').count(),8);
 assert(await p.evaluate(()=>[...document.querySelectorAll('.renewal-home .tool-tile img')].every(x=>x.complete&&x.naturalWidth>0)));
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const box=await p.getByRole('button',{name:'전체 기능',exact:true}).boundingBox();assert(box.y+box.height<=(width===320?600:780));
 const resume=p.locator('#renew-recent-link');
 assert.equal(await resume.getAttribute('href'),'/research/?start=example');
 assert(await resume.isVisible());
 const fortune=p.getByRole('link',{name:/오늘의 운세 운세 페이지에서 확인/});
 assert.equal(await fortune.getAttribute('href'),'/fortune/');
 const panel=p.getByRole('heading',{name:'최근 7일 방문자',exact:true});
 await panel.waitFor();const daily=await panel.boundingBox();assert(daily.y<(width===320?540:width<760?720:780),'daily modules start on the first viewport');
 const chart=p.getByRole('img',{name:'최근 1주일 일별 방문자',exact:true});await chart.waitFor();assert.equal(await chart.locator('circle').count(),7);
 assert.match(await chart.locator('desc').textContent(),/2026-12-20 59명/);

 assert.match(await p.evaluate(()=>getComputedStyle(document.body).backgroundImage),/deepsea-full/);
 assert.equal(await p.locator('html').getAttribute('data-site-theme'),'stack-default');
 if(width===1366||width===390){
  if(width===390)await p.locator('.lab-mobile-menu').click();
  await p.getByRole('button',{name:'사이트 테마',exact:true}).click();
  await p.getByRole('radio',{name:/크리스마스/}).check();
  assert.match(await p.locator('.renew-home-hero').evaluate(el=>getComputedStyle(el,'::before').backgroundImage),/christmas.webp/);
  const backdrop=()=>p.evaluate(()=>{const style=getComputedStyle(document.body,'::before');return {image:style.backgroundImage,position:style.position,pointerEvents:style.pointerEvents};});
  for(const route of ['','units/','stages/']){
   await p.goto(base+'/'+route);assert.equal(await p.locator('html').getAttribute('data-site-theme'),'christmas');
   const art=await backdrop();assert.match(art.image,/christmas\.webp/);assert.equal(art.position,'fixed');assert.equal(art.pointerEvents,'none');
   const weather=p.locator('.renew-winter-motion');
   assert(await weather.isVisible());assert.equal(await weather.getAttribute('aria-hidden'),'true');
   assert.equal(await weather.evaluate(n=>getComputedStyle(n).pointerEvents),'none');
   assert.equal(await weather.locator('.renew-snowflake:visible').count(),width===390?16:24);
   assert.equal(await weather.locator('.renew-shooting-star').evaluate(n=>getComputedStyle(n).animationName),'renew-meteor');
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(process.env.XMAS_CAPTURE_DIR)await p.screenshot({path:process.env.XMAS_CAPTURE_DIR+'/'+width+'-'+(route.replace('/','')||'home')+'.png'});
  }
  await p.goto(base+'/');
  await p.reload();assert.equal(await p.locator('html').getAttribute('data-site-theme'),'christmas');
  await p.goto(base+'/units/');assert.equal(await p.locator('html').getAttribute('data-site-theme'),'christmas');
  if(width===390)await p.locator('.lab-mobile-menu').click();
  await p.getByRole('button',{name:'사이트 테마',exact:true}).click();
  const toggle=p.getByRole('button',{name:'눈·별똥별 효과'});
  await toggle.click();assert.equal(await toggle.getAttribute('aria-pressed'),'false');
  await p.reload();assert(!(await p.locator('.renew-winter-motion').isVisible()));
  if(width===390)await p.locator('.lab-mobile-menu').click();
  await p.getByRole('button',{name:'사이트 테마',exact:true}).click();
  await toggle.click();assert.equal(await toggle.getAttribute('aria-pressed'),'true');
  await p.emulateMedia({reducedMotion:'reduce'});assert(!(await p.locator('.renew-winter-motion').isVisible()));
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.getByRole('radio',{name:/스택연구소 기본/}).check();
  await p.goto(base+'/');assert.equal(await p.locator('html').getAttribute('data-site-theme'),'stack-default');
  assert.match(await p.evaluate(()=>getComputedStyle(document.body).backgroundImage),/deepsea-full/);
 }

 await p.getByRole('button',{name:'전체 기능',exact:true}).click();await p.locator('#renew-all-tools[open]').waitFor();await p.keyboard.press('Escape');

 await p.goto(base+'/units/');
 await p.getByRole('button',{name:/클라라 · 초마신 변경/}).waitFor();assert(await p.locator('#unit-gem-comparison').isVisible());assert(!(await p.locator('.unit-top-panel').isVisible()));
 await p.getByRole('button',{name:'조건',exact:true}).click();await p.locator('[data-renew-view=conditions]:visible').waitFor();
 await p.reload();await p.locator('[data-renew-view=conditions]:visible').waitFor();
 await p.getByRole('button',{name:'비교',exact:true}).click();
 await p.goBack();await p.locator('[data-renew-view=conditions]:visible').waitFor();await p.goForward();await p.locator('#unit-gem-comparison:visible').waitFor();
 await p.getByRole('button',{name:/클라라 · 초마신 변경/}).click();await p.locator('#unit-picker[open]').waitFor();
 await p.getByLabel('초마신 찾기').fill('카이저');await p.getByRole('button',{name:'카이저',exact:true}).click();await p.getByText('초마신이 바뀌었습니다 · 재계산 필요',{exact:true}).waitFor();
 assert(await p.evaluate(()=>new URL(location.href).searchParams.get('tab')==='compare'));
 await p.getByRole('button',{name:'현재 조건 비교',exact:true}).click();await p.getByText(/계산 완료 · \d개 조합/).waitFor({timeout:25000});
 const slot=p.locator('.renew-slot-button').first();await slot.click();await p.locator('#unit-gem-picker[open]').waitFor();
 assert(!(await p.locator('#unit-gem-roster').getByRole('button',{name:'각성의 보석',exact:true}).count()));
 await p.locator('#unit-gem-search').fill('전투');await p.getByRole('button',{name:'전투의 보석',exact:true}).click();
 await p.locator('.unit-combo h3').first().filter({hasText:/A\. 전투/}).waitFor();

 assert.deepEqual(errors,[]);
 if(width===390){
  const id='b07ed824-d6cd-4cce-bc24-225445aae70c';
  const seed=await p.evaluate((id)=>{
   const sourceRaw=localStorage.getItem('coop-lab-board-v2');
   const record={tool:'research',id,sourceRaw,signature:'ui-test',summary:'50R 첫 실패 · 3개 성장 후보',at:'2026-12-20T00:00:00+09:00',data:{context:{mode:'deepsea',goalWave:100,pressure:1,basis:'solo'},checks:[],errors:[],sourceRaw,base:{actual:12345,theory:13500,units:[]},stages:null,growth:null,diagnosis:null}};
   localStorage.setItem('stack-lab-comparisons-v1',JSON.stringify([record]));return sourceRaw;
  },id);
  await p.goto(base+'/');
  await p.getByText('최근 분석 이어하기',{exact:true}).waitFor();
  assert.match(await resume.innerText(),/50R 첫 실패/);
  const link=await resume.getAttribute('href');assert.equal(link,'/research/?resume='+id);
  await p.goto(base+link);
  await p.getByText('이 브라우저에 저장된 분석 결과 · 현재 덱은 바뀌지 않습니다.').waitFor();
  assert.equal(await p.evaluate(()=>localStorage.getItem('coop-lab-board-v2')),seed);
  await p.goto(base+'/research/?start=example');
  await p.getByRole('dialog',{name:'예제 덱으로 분석 체험'}).waitFor();
  await p.goto(base+'/fortune/');assert(await p.locator('#fortune-form').isVisible());assert(!(await p.locator('#fortune-result').isVisible()));
  await p.locator('#fortune-birth').fill('1990-01-02');await p.locator('#fortune-submit').click();await p.locator('#fortune-result:visible').waitFor();
 }
 await p.close();console.log(width,'OK');
}}finally{await b.close();await new Promise(r=>server.close(r))}
