import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const repo=process.cwd(),mime={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',png:'image/png',webp:'image/webp',woff2:'font/woff2'};
const server=createServer(async(q,s)=>{let path=new URL(q.url,'http://localhost').pathname;if(path.startsWith('/api/')){s.writeHead(503,{'Content-Type':'application/json'}).end('{}');return}if(path.endsWith('/'))path+='index.html';try{const b=await readFile(repo+'/dist'+path);s.writeHead(200,{'Content-Type':mime[path.split('.').pop()]||'application/octet-stream'}).end(b)}catch{s.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;const b=await chromium.launch({...(process.env.UPGRADE_CHROMIUM?{executablePath:process.env.UPGRADE_CHROMIUM}:{}),args:['--no-sandbox']});
try{for(const width of [320,390,1366]){
 const p=await b.newPage({viewport:{width,height:width===320?600:780},serviceWorkers:'block'});p.setDefaultTimeout(12000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base);await p.evaluate(()=>document.fonts.ready);
 assert.equal(await p.locator('.renewal-home .tool-tile').count(),8);
 assert(await p.evaluate(()=>[...document.querySelectorAll('.renewal-home .tool-tile img')].every(x=>x.complete&&x.naturalWidth>0)));
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const box=await p.getByRole('button',{name:'전체 기능',exact:true}).boundingBox();assert(box.y+box.height<=(width===320?600:780));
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

 assert.deepEqual(errors,[]);await p.close();console.log(width,'OK');
}}finally{await b.close();await new Promise(r=>server.close(r))}
