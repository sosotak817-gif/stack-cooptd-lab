import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
const {chromium,devices}=createRequire(import.meta.url)('playwright');
const mime={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',json:'application/json',png:'image/png',webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2'};
const stale="self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(clients.claim()));self.addEventListener('fetch',e=>{if(new URL(e.request.url).pathname==='/units-page.js')e.respondWith(new Response('/* stale resource lacks the new picker */',{headers:{'Content-Type':'text/javascript'}}));});";
let current=false;
const server=createServer(async(req,res)=>{
 let p=new URL(req.url,'http://local').pathname;
 if(p.startsWith('/api/'))return res.writeHead(503,{'Content-Type':'application/json'}).end('{}');
 if(p==='/sw.js'&&!current)return res.writeHead(200,{'Content-Type':'text/javascript'}).end(stale);
 if(p==='/refresh-gems')p+='.html';
 if(p.endsWith('/'))p+='index.html';
 try{const data=await readFile(process.cwd()+'/dist'+p);res.writeHead(200,{'Content-Type':mime[p.split('.').at(-1)]||'application/octet-stream','Cache-Control':'no-store'}).end(data)}catch{res.writeHead(404).end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port,b=await chromium.launch(process.env.UPGRADE_CHROMIUM?{executablePath:process.env.UPGRADE_CHROMIUM,args:['--no-sandbox']}:{});
try{
 const browser=await b.newContext({...devices['iPhone 13'],serviceWorkers:'allow'}),p=await browser.newPage();
 await p.goto(base+'/refresh-gems');
 const savedData={'coop-lab-board-v2':'{"test":"saved deck"}','stack-lab-comparisons-v1':'[]','stack-lab-site-theme-v1':'christmas'};
 await p.evaluate(async data=>{
  for(const [key,value] of Object.entries(data))localStorage.setItem(key,value);
  document.cookie='test_session=keep';
  const app=await caches.open('stack-lab-assets-prior');await app.put('/units-page.js',new Response('old'));
  await caches.open('untouched-other-cache');
  await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;
 },savedData);
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await p.goto(base+'/units/');assert(await p.locator('#unit-picker-open').isDisabled());
 await p.goto(base+'/refresh-gems');current=true;
 await p.getByRole('button',{name:'보석 추천 다시 열기'}).tap();await p.waitForURL(/\/units\/\?reload=/);
 await p.getByRole('button',{name:/클라라 · 초마신 변경/}).tap();await p.getByRole('dialog',{name:'초마신 선택'}).waitFor();
 await p.getByLabel('초마신 찾기').fill('카이저');await p.getByRole('button',{name:'카이저',exact:true}).tap();
 await p.getByRole('button',{name:/카이저 · 초마신 변경/}).waitFor();
 const snapshot=await p.evaluate(async keys=>({saved:Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),cookie:document.cookie,cache:await caches.keys()}),Object.keys(savedData));
 assert.deepEqual(snapshot.saved,savedData);assert.match(snapshot.cookie,/test_session=keep/);assert(snapshot.cache.includes('untouched-other-cache'));assert(!snapshot.cache.includes('stack-lab-assets-prior'));
 console.log('iPhone-sized touch: stale worker blocked the picker, refresh restored it; deck, history, theme, cookie and unrelated cache untouched.');
}finally{await b.close();await new Promise(resolve=>server.close(resolve))}
