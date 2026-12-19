(()=>{'use strict';
const q=(s,root=document)=>root.querySelector(s),all=(s,root=document)=>[...root.querySelectorAll(s)];
for(const trigger of all('[data-renew-open]')){
 const dialog=document.getElementById(trigger.dataset.renewOpen);
 if(dialog?.showModal)trigger.addEventListener('click',()=>dialog.showModal());
}
// Decorative winter motion shares the page backdrop, never the controls.
if(window===window.top){
 const html=document.documentElement,preference='stack-lab-winter-motion-v1';
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let layer,toggle,disabled=false;
 try{disabled=localStorage.getItem(preference)==='off';}catch{}
 function winter(){
  const active=html.dataset.siteTheme==='christmas';
  if(active&&!layer){
   layer=document.createElement('div');layer.className='renew-winter-motion';layer.setAttribute('aria-hidden','true');
   for(let i=0;i<24;i++){
    const flake=document.createElement('i');flake.className='renew-snowflake';
    flake.style.cssText='--left:'+((i*37+5)%100)+'%;--size:'+(2+i%4)+'px;--fall:'+(13+i%8*2)+'s;--delay:-'+((i*7+1)%20)+'s;--drift:'+(-32+i%7*11)+'px;--alpha:'+(0.24+i%4*.11);
    layer.append(flake);
   }
   layer.append(Object.assign(document.createElement('i'),{className:'renew-shooting-star'}));
   document.body.prepend(layer);
  }else if(!active&&layer){layer.remove();layer=null;}
  if(layer)layer.hidden=disabled||motion.matches;
  if(toggle){toggle.hidden=!active;toggle.disabled=motion.matches;toggle.setAttribute('aria-pressed',String(!disabled&&!motion.matches));}
 }
 function mountMotionToggle(){
  const toolbar=q('#lab-theme-dialog .lab-theme-toolbar');if(!toolbar)return;
  toggle=document.createElement('button');toggle.type='button';toggle.className='renew-winter-toggle';
  toggle.textContent='눈·별똥별 효과';
  toggle.addEventListener('click',()=>{disabled=!disabled;try{localStorage.setItem(preference,disabled?'off':'on');}catch{}winter();});
  toolbar.append(toggle);winter();
 }
 if(document.readyState==='loading'||document.readyState==='interactive')document.addEventListener('DOMContentLoaded',mountMotionToggle,{once:true});else mountMotionToggle();
 new MutationObserver(winter).observe(html,{attributes:true,attributeFilter:['data-site-theme']});
 motion.addEventListener('change',winter);
 window.addEventListener('storage',e=>{if(e.key===preference){disabled=e.newValue==='off';winter();}});
 winter();
}
const recentLink=q('#renew-recent-link');
if(recentLink){
 const routes={research:['/research/','원클릭 분석'],growth:['/growth/','성장 비교'],diagnosis:['/diagnosis/','스테이지 진단']};
 const modes={hard:'어려움',hell:'지옥',abyss:'심연',deepsea:'심해'};
 function showRecent(){
  let records;try{records=JSON.parse(localStorage.getItem('stack-lab-comparisons-v1')||'[]');}catch{}
  const record=Array.isArray(records)?records.find(x=>x&&typeof x.tool==='string'&&Object.hasOwn(routes,x.tool)&&typeof x.id==='string'&&/^[a-f0-9-]{36}$/i.test(x.id)&&x.data&&typeof x.data==='object'):null;
  const image=q('#renew-recent-image');
  if(!record){recentLink.setAttribute('href','/research/?start=example');q('#renew-recent-kicker').textContent='첫 분석';q('#renew-recent-title').textContent='예제 덱 체험하기';q('#renew-recent-summary').textContent='예제 덱으로 원클릭 분석을 둘러보세요.';image.src='/assets/units/clara.webp';return;}
  const [path,title]=routes[record.tool],rawMode=record.data.context?.mode??record.input?.mode,mode=Object.hasOwn(modes,rawMode)?rawMode:null;
  recentLink.setAttribute('href',path+'?resume='+encodeURIComponent(record.id));q('#renew-recent-kicker').textContent='최근 분석';
  q('#renew-recent-title').textContent='최근 분석 이어하기';q('#renew-recent-summary').textContent=[title,mode?modes[mode]:'',typeof record.summary==='string'?record.summary.slice(0,70):''].filter(Boolean).join(' · ');
  image.src='/assets/maps/'+(mode||'deepsea')+'-side.webp';
 }
 showRecent();window.addEventListener('storage',showRecent);window.addEventListener('pageshow',showRecent);window.addEventListener('stack-lab:workspace-visible',showRecent);
}
const embeddedResearch=(()=>{try{return window!==parent&&parent.location.pathname==='/research/';}catch{return true;}})();
if(embeddedResearch)return;
const route=location.pathname.replace(/\/index\.html$/,'/').replace(/\/$/,'')||'/',root=q('main');
if(!root)return;
const section=id=>q(id)?.closest('section'),child=(sel,scope=root)=>all(sel,scope),zone=(id,label,nodes,action)=>({id,label,nodes:()=>typeof nodes==='function'?nodes().filter(Boolean):child(nodes),action});
const view=(key,label,select)=>zone(key,label,select);
const dialog=(key,label,id)=>zone(key,label,()=>[],()=>{const d=q(id);if(d?.showModal&&!d.open)d.showModal();});
const click=(key,label,sel)=>zone(key,label,()=>[],()=>q(sel)?.click());
const mainPanels=(ids)=>()=>ids.map(id=>section(id));
const journey=()=>q('#journey-body');
const js=(selector)=>()=>journey()?all(selector,journey()):[];
const dataView=(name)=>()=>all('[data-renew-view="'+name+'"]',root);
const mobile=matchMedia('(max-width:600px)');
const board=base=>[
 ...(base?[]:[view('phases','페이즈 결과','.giant-panel')]),
 view('field','전장','.studio,.metrics,.mobile-launcher'),
 view('settings','덱 설정','.settings-launcher,.partner-panel,.optimizer-panel'),
 view('dps',base?'DPS':'상세 DPS','.damage-results,.deck-dps-range'),
 ...(base?[view('presets','프리셋','.preset-panel')]:[])
];
const plan={
 '/units':{groups:[view('compare','비교',dataView('compare')),view('top','TOP 10',dataView('top')),view('fixed','특정 보석',dataView('fixed')),view('conditions','조건',dataView('conditions')),view('guide','도감',dataView('guide'))]},
 '/lab':{make:()=>mobile.matches?[view('field','전장','.studio,.metrics,.mobile-launcher'),zone('settings','덱 설정',()=>[],()=>window.StackLabPanels?.open('mobile-account-dialog')),zone('dps','DPS',()=>[],()=>window.StackLabPanels?.open('mobile-result-dialog')),zone('presets','프리셋',()=>[],()=>window.StackLabPanels?.open('mobile-preset-dialog'))]:board(true)},
 '/giant':{make:()=>mobile.matches?[view('phases','페이즈 결과','.giant-panel'),view('field','전장','.studio,.metrics,.mobile-launcher'),zone('settings','덱 설정',()=>[],()=>window.StackLabPanels?.open('mobile-account-dialog')),zone('dps','상세 DPS',()=>[],()=>window.StackLabPanels?.open('mobile-result-dialog'))]:board(false),start:'phases'},
 '/stages':{groups:[view('results','진행 결과','#stage-results,#stage-damage-links'),view('rounds','라운드별','#stage-results,#stage-damage-links'),view('decks','덱 비교','#stage-results'),view('conditions','조건',()=>[section('#start-stages'), q('#renew-stage-help'),q('#renew-stage-other')])],start:'conditions',react:'#stage-results',ready:()=>!!q('.stage-report'),switchTo:'results'},
 '/wall':{groups:[view('results','추천','#wall-results'),view('field','배치',mainPanels(['#wall-board'])),view('conditions','조건',()=>[...mainPanels(['#wall-rules','#wall-pool'])(),q('#renew-wall-help')])],start:'conditions',react:'#wall-results',ready:()=>Boolean(q('#wall-results')?.children.length),switchTo:'results'},
 '/growth':{groups:[view('results','추천','#journey-results'),view('candidates','후보 비교','#journey-results'),view('conditions','조건',()=>[section('#journey-start'),...js('#saved-description,.journey-help,.growth-basis')().map(n=>n.id==='saved-description'?n.closest('section'):n)])],start:'conditions',react:'#journey-results',ready:()=>Boolean(q('#journey-baseline')),switchTo:'results'},
 '/diagnosis':{groups:[view('results','진단','#journey-results'),view('failure','실패 구간','#journey-results'),view('conditions','조건',()=>[section('#journey-start'),...js('#saved-description,.journey-help,.growth-basis')().map(n=>n.id==='saved-description'?n.closest('section'):n)])],start:'conditions',react:'#journey-results',ready:()=>Boolean(q('#journey-baseline')),switchTo:'results'},
 '/guide':{groups:[view('next','다음 할 일',dataView('next')),view('roadmap','단계별 로드맵',dataView('roadmap')),view('terms','용어',dataView('terms'))]},
 '/decks':{groups:[view('board','공략 목록','#community-board,#guide-preview'),view('library','내 공략','#guide-library,#guide-preview'),view('write','작성','#guide-editor,#guide-preview')],triggers:[['[data-renew-guide-write]','write']]},
 '/upgrade':{groups:[view('upgrade','강화',()=>[q('#up-quick'),q('#up-next'),...mainPanels(['#up-gold-title','#up-stats-title'])()]),view('plan','계획',mainPanels(['#up-gold-title','#up-plan-title'])),view('costs','비용 기록',mainPanels(['#up-stats-title','#up-cost-title']))]},
 '/equipment':{groups:[view('recommend','추천','#eq-results,.eq-inputs'),view('equipment','장비','.eq-inputs'),click('rates','확률','[data-eq-dialog="eq-rates"]')],start:'recommend'},
 '/alkongi-stage':{groups:[view('results','판정','.as-result'),view('monsters','몬스터','.as-enemies,.as-result'),click('assumptions','전투 가정','#as-open')],start:'monsters'},
 '/dealer-tiers':{groups:[view('ranking','집계',mainPanels(['#dealer-tier-board'])),view('vote','투표','#vote-editor'),view('mine','내 기록','#renew-vote-history')],query:{vote:'vote'}},
 '/gem-tiers':{groups:[view('ranking','집계',mainPanels(['#dealer-tier-board'])),view('vote','투표','#vote-editor'),view('mine','내 기록','#renew-vote-history')],query:{vote:'vote'}},
 '/dealer-tiers/create':{groups:[view('edit','편집','#personal-tier-editor'),click('preview','미리보기','#personal-tier-image')]},
 '/gem-tiers/create':{groups:[view('edit','편집','#personal-tier-editor'),click('preview','미리보기','#personal-tier-image')]},
 '/weekly-puzzle':{groups:[view('today','오늘의 문제','[data-renew-view=today]'),view('mine','내 배치',mainPanels(['#grid'])),view('records','기록','#registration')]},
 '/rankings':{groups:[view('ranking','순위',()=>[...mainPanels(['#rows'])(),q('#replay')]),view('mine','내 기록','#renew-puzzle-mine'),view('compare','배치 비교',()=>[...mainPanels(['#rows'])(),q('#comparison')])]},
 '/rankings/achievements':{groups:[view('ranking','전체 순위',mainPanels(['#achievement-ranking-rows'])),view('mine','내 순위',dataView('mine'))]},
 '/achievements':{groups:[view('active','진행 중','#achievement-list'),view('complete','완료','#achievement-list')]},
 '/account':{make:()=>!q('#member')?.hidden?[view('account','계정',dataView('account')),view('activity','활동',mainPanels(['#activity-title'])),view('security','보안','#pin-tools')]:[view('login','로그인',mainPanels(['[data-path="/api/auth/login"]'])),view('register','회원가입',mainPanels(['[data-path="/api/auth/register"]']))],guard:()=>[q('#guest'),q('#member')].some(e=>e&&!e.hidden)},
 '/admin':{groups:[view('votes','투표',mainPanels(['#admin-vote-list'])),view('access','이용 조건',mainPanels(['#admin-feature-list'])),view('data','데이터',mainPanels(['#admin-table','#admin-sql-form']))]},
 '/mobile-assistant':{groups:[view('deck','내 덱 분석',dataView('deck')),view('iphone','iPhone',dataView('iphone')),view('android','Android',dataView('android'))],start:/iPhone|iPad/i.test(navigator.userAgent)?'iphone':/Android/i.test(navigator.userAgent)?'android':'deck'}
}[route];
if(route==='/updates'){
 const entries=all('details.patch-note',root),host=q('.patch-list',root);
 if(host&&entries.length){const label=document.createElement('label'),filter=document.createElement('select');label.textContent='표시 범위 ';filter.setAttribute('aria-label','업데이트 표시 범위');for(const [text,value] of [['전체','all'],['최근 5개','recent'],['이전 기록','archive']])filter.add(new Option(text,value));label.append(filter);host.before(label);filter.addEventListener('change',()=>entries.forEach((entry,i)=>entry.hidden=filter.value==='recent'?i>=5:filter.value==='archive'?i<5:false));}
}
if(!plan)return;
const state=()=>new URL(location.href).searchParams;
let nav=q('[data-renew-tabs]',root),pending=false,wasReady=false,seen=new Set,signature='',listened=false;
let externalReportTab=null;
function select(id,replace=false){
 const url=new URL(location.href);if(url.searchParams.get('tab')===id)return;
 url.searchParams.set('tab',id);history[replace?'replaceState':'pushState'](history.state,'',url);update();
}
function matchesTierView(active){
 if(route!=='/dealer-tiers'&&route!=='/gem-tiers')return;
 const button=q(active==='mine'?'[data-renew-vote-mode="mine"]':active==='vote'?'[data-renew-vote-mode="vote"]':'[data-renew-vote-mode="ranking"]');
 if(button&&!button.hidden&&button.getAttribute('aria-pressed')!=='true')button.click();
}
function extra(active,initial){
 if(route==='/units'&&active==='top'&&initial)window.dispatchEvent(new Event('stack-lab:view-gem-top'));
 if(route==='/stages'){
  q('#stage-results')?.setAttribute('data-renew-report',active);
  const report=q('.stage-report:not([hidden])'),tab=active==='rounds'?'rounds':'overview';
  if(!report)externalReportTab=null;
  if(report&&['results','rounds','decks'].includes(active)){
   const target=report.querySelector('[data-stage-tab="'+tab+'"]');
   if(target&&(initial||!externalReportTab)){externalReportTab=report;target.click();}
  }
 }
 if(route==='/achievements')q('#achievement-list')?.setAttribute('data-renew-achievements',active);
 if(route==='/growth'||route==='/diagnosis')q('#journey-results')?.setAttribute('data-renew-journey',active);
 if(initial&&route==='/decks'&&active==='write'&&q('#guide-editor')?.tagName==='DETAILS')q('#guide-editor').open=true;
 if(initial)matchesTierView(active);
}
let last='';
let empty=null;
function emptyView(active,groups){
 const jump={ '/stages':['conditions','아직 결과가 없어요. 조건을 고르고 실행하세요.'], '/wall':['conditions','아직 결과가 없어요. 조건을 고르고 실행하세요.'], '/growth':['conditions','아직 결과가 없어요. 덱을 확인하고 실행하세요.'], '/diagnosis':['conditions','아직 결과가 없어요. 덱을 확인하고 실행하세요.'] }[route];
 if(!jump)return;
 const nodes=groups.find(group=>group.id===active)?.show||[],absent=active!==jump[0]&&nodes.length&&!nodes.some(n=>n.childElementCount>0);
 if(!absent){if(empty)empty.hidden=true;return;}
 if(!empty){empty=document.createElement('section');empty.className='panel renew-empty';const p=document.createElement('p'),b=document.createElement('button');p.textContent=jump[1];b.type='button';b.textContent='조건 설정';b.onclick=()=>select(jump[0]);empty.append(p,b);nav.after(empty);}
 empty.hidden=false;
}
function update(){
 pending=false;
 const groups=(plan.make?plan.make():plan.groups).map(g=>({...g,show:g.nodes()})).filter(g=>g.show.length||g.action);
 if(groups.length<2)return;
 if(!nav){nav=document.createElement('nav');nav.className='renew-tabs';nav.dataset.renewTabs='';nav.setAttribute('aria-label','기능 보기');const anchor=q(':scope > .hero,:scope > .journey-heading,:scope > .dashboard-heading,:scope > .up-hero,:scope > .up-head,:scope > .eq-intro,:scope > h1',root);if(anchor)anchor.after(nav);else root.prepend(nav);}
 if(!listened){listened=true;nav.addEventListener('click',e=>{const b=e.target.closest('button[data-view]');if(!b)return;const group=(plan.make?plan.make():plan.groups).find(g=>g.id===b.dataset.view);if(group?.action){group.action();return;}select(b.dataset.view);});}
 const nextSig=groups.map(g=>g.id).join('/');
 if(nextSig!==signature){signature=nextSig;nav.replaceChildren(...groups.map(g=>{const b=document.createElement('button');b.type='button';b.dataset.view=g.id;b.textContent=g.label;if(g.action)b.setAttribute('aria-haspopup','dialog');if(route==='/equipment'&&g.id==='rates')b.setAttribute('aria-label','소환 확률표');return b;}));}
 nav.style.setProperty('--renew-tab-count',groups.length);
 if(route==='/equipment')root.classList.add('renew-equipment-ready');
 const enabled=!plan.guard||plan.guard();nav.hidden=!enabled;
 const query=state();let fallback=Object.entries(plan.query||{}).find(([k])=>query.has(k))?.[1]||plan.start||groups.find(g=>!g.action)?.id;
 const ready=plan.ready?.()??false;
 if(ready&&!wasReady&&plan.switchTo&&query.get('tab')!==plan.switchTo&&query.get('tab')!=='rounds'&&query.get('tab')!=='decks'){wasReady=true;select(plan.switchTo,true);return;}
 wasReady=ready;
 const selected=query.get('tab');const active=groups.some(g=>g.id===selected&&!g.action)?selected:fallback;
 const visible=new Set(groups.find(g=>g.id===active)?.show||[]);
 const next=new Set(groups.flatMap(g=>g.show));
 for(const n of seen)if(!next.has(n))n.removeAttribute('data-renew-hidden');
 seen=next;
 for(const n of seen)n.toggleAttribute('data-renew-hidden',enabled&&!visible.has(n)&&![...visible].some(s=>n.contains(s)));
 for(const b of nav.children)b.setAttribute('aria-current',String(enabled&&b.dataset.view===active));
 if(enabled)extra(active,last!==active);
 if(enabled)emptyView(active,groups);
 last=enabled?active:'';
}
function queue(){if(!pending){pending=true;requestAnimationFrame(update);}}
window.addEventListener('popstate',update);mobile.addEventListener('change',update);
if(route==='/stages'){
 root.addEventListener('click',e=>{if(e.target.closest('.stage-report-picker button')){externalReportTab=null;queue();}});
 for(const input of all('input[name="stage-mode"]')){
  const maps={hard:'hard',hell:'hell',abyss:'abyss',deepsea:'deepsea'};
  const mode=maps[input.value],label=input.closest('label');
  if(!mode||!label)continue;
  const art=document.createElement('img');art.src='/assets/maps/'+mode+'-side.webp';art.alt='';art.className='renew-stage-thumb';input.after(art);
 }
}
if(route==='/rankings'){window.addEventListener('stack-lab:view-puzzle-compare',()=>select('compare'));}
if(route==='/decks')window.addEventListener('stack-lab:view-guide-write',()=>select('write'));
if(route==='/units')window.addEventListener('stack-lab:view-gem-compare',()=>select('compare'));
root.addEventListener('click',e=>{const b=e.target.closest('[data-renew-target]');if(b&&(plan.make?plan.make():plan.groups).some(g=>g.id===b.dataset.renewTarget&&!g.action))select(b.dataset.renewTarget);});
if(plan.triggers)root.addEventListener('click',e=>{for(const [selector,id] of plan.triggers)if(e.target.closest(selector))select(id);},true);
new MutationObserver(queue).observe(root,{childList:true,subtree:true,...(plan.guard?{attributes:true,attributeFilter:['hidden']}: {})});
update();
})();
