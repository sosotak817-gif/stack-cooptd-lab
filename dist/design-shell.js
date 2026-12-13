(()=>{'use strict';const embedded=parent!==window;document.documentElement.classList.add('lab-dark');if(embedded){document.documentElement.classList.add('lab-embedded');const actions=document.querySelector('body>.top .top-actions');if(actions){const bar=document.createElement('div');bar.className='tool-actions-bar';bar.append(actions);document.body.prepend(bar);}return;}const navigation=[['/','대시보드','▦'],['/research/','원클릭 분석','◈'],['/lab/','배치','⌖'],['/upgrade/','알콩이 키우기 계산기','/assets/alkongi/mascot.png',true],{label:'성장',icon:'↗',items:[['/growth/','다음 성장 추천','↗'],['/diagnosis/','막힌 스테이지 진단','⌕'],['/guide/','성장 로드맵','◎']]},{label:'공략',icon:'◇',items:[['/units/','초마신별 보석 추천','♧'],['/stages/','스테이지 분석','◎'],['/wall/','성벽 조합','♜'],['/giant/','거인분석','♟'],['/decks/','덱 공략 공유','◇']]},{label:'티어리스트',icon:'▥',items:[['/dealer-tiers/','초마신 티어리스트','▥'],['/gem-tiers/','보석 티어리스트','♧']]},['/fortune/','오늘의 보석 운세','✧'],['/weekly-puzzle/','배치 퍼즐','◇'],{label:'랭킹',icon:'▥',items:[['/rankings/','퍼즐 랭킹','◇'],['/rankings/achievements/','업적 랭킹','★']]},['/updates/','업데이트','↗']],links=navigation.flatMap(item=>Array.isArray(item)?[item]:item.items);const aside=document.createElement('aside');aside.className='lab-sidebar';const brand=document.createElement('a');brand.className='lab-brand';brand.href='/?enter=1';brand.target='_top';brand.innerHTML='<img src="/logo.svg" alt="스택 연구소 기존 로고"><span>스택 연구소<small>STACK LAB</small></span>';aside.append(brand);const nav=document.createElement('nav');nav.setAttribute('aria-label','주요 연구 도구');function makeLink([href,label,icon,beta]){const a=document.createElement('a');a.href=href;const glyph=document.createElement(beta?'img':'span');glyph.setAttribute('aria-hidden','true');if(beta){a.className='lab-alkongi-link';glyph.src=icon;glyph.alt='';glyph.width=25;glyph.height=25;const name=document.createElement('span');name.className='lab-alkongi-label';name.textContent=label+' ';const badge=document.createElement('small');badge.className='lab-beta-tag';badge.textContent='(베타)';name.append(badge);a.append(glyph,name);}else{glyph.textContent=icon;a.append(glyph,document.createTextNode(label));}return a;}const groups=[];for(const item of navigation){if(Array.isArray(item)){nav.append(makeLink(item));continue;}const group=document.createElement('details');group.className='lab-nav-group';const summary=document.createElement('summary'),icon=document.createElement('span'),label=document.createElement('span'),arrow=document.createElement('span');icon.className='lab-nav-icon';icon.textContent=item.icon;icon.setAttribute('aria-hidden','true');label.textContent=item.label;arrow.className='lab-nav-arrow';arrow.textContent='⌄';arrow.setAttribute('aria-hidden','true');summary.append(icon,label,arrow);const children=document.createElement('div');children.className='lab-nav-children';children.setAttribute('role','group');children.setAttribute('aria-label',item.label+' 세부 메뉴');for(const entry of item.items)children.append(makeLink(entry));group.append(summary,children);groups.push(group);nav.append(group);}let lastPath;nav.id='lab-main-navigation';const menu=document.createElement('button');menu.type='button';menu.className='lab-mobile-menu';menu.textContent='☰ 메뉴';menu.setAttribute('aria-controls',nav.id);menu.setAttribute('aria-expanded','false');const closeMenu=()=>{aside.classList.remove('menu-open');menu.setAttribute('aria-expanded','false');};menu.onclick=()=>{const open=aside.classList.toggle('menu-open');menu.setAttribute('aria-expanded',String(open));};nav.addEventListener('click',event=>{if(event.target.closest('a'))closeMenu();});document.addEventListener('keydown',event=>{if(event.key==='Escape'&&aside.classList.contains('menu-open')){closeMenu();menu.focus();}});aside.append(menu,nav);const caption=document.createElement('p');caption.className='sidebar-caption';caption.innerHTML='더 깊이,<br>더 강한 덱을 위해.<small>스택 연구소와 함께.</small>';aside.append(caption);document.body.prepend(aside);const top=document.createElement('div');top.className='lab-topbar';top.innerHTML='<span class="lab-breadcrumb">WORKSPACE <i>/</i> <b>OVERVIEW</b></span><div class="lab-top-actions"><a href="/units/" class="lab-search">⌕ <span>초마신 · 보석을 연구해 보세요</span></a><a href="/updates/" aria-label="업데이트 확인">♧</a><span class="lab-local-label">STACK LAB</span></div>';document.body.insertBefore(top,aside.nextSibling);const actions=document.querySelector('body>.top .top-actions');if(actions)top.querySelector('.lab-top-actions').append(actions);const sync=()=>{for(const a of nav.querySelectorAll('a')){const route=new URL(a.href).pathname;const active=route===location.pathname||(route==='/upgrade/'&&['/equipment/','/alkongi-stage/'].includes(location.pathname));a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}for(const group of groups){const active=!!group.querySelector('a.active');group.classList.toggle('has-active',active);if(active&&lastPath!==location.pathname)group.open=true;}lastPath=location.pathname;top.querySelector('.lab-breadcrumb b').textContent=location.pathname==='/'?'OVERVIEW':links.find(([href])=>href===location.pathname)?.[1]||(location.pathname==='/account/'?'내 계정':'WORKSPACE');};new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});window.addEventListener('popstate',sync);window.addEventListener('stack-lab:navigate',sync);sync();})();

// Gem type distinguishes the discovery, while the stone shows its difficulty grade.
const hiddenBadgeGems = new Map([
 ['hidden-first-visitor', ['awakening', 'sss', '1번째 방문자가 왔습니다! 홈페이지는 이제 각성하세요!']],
 ['hidden-stack', ['fortune', 'sss', '스택']],
 ['hidden-battle-watch', ['battle', 'ss', '전투 관전']],
 ['hidden-battle-witness', ['battle', 'sss', '전장의 증인']],
 ['hidden-roadmap', ['hero', 's', '연구의 첫걸음']],
 ['hidden-archive', ['precision', 'ss', '기록의 틈새']],
 ['hidden-puzzle-spark', ['combo', 'ss', '퍼즐 속 불씨']]
]);

const hiddenBadge = code => hiddenBadgeGems.get(code) ||
 (/^hidden-lucky-(7|77|777|7777)$/.test(code) ? ['fortune','ss','행운의 방문자'] : null);

window.StackLabBadge = {
 icon(code, title) {
  const discovery = hiddenBadge(code);
  if (discovery) {
   const [type, grade, name] = discovery;
   const gem = document.createElement('span');
   gem.className = 'lab-badge-icon lab-hidden-gem';
   gem.style.backgroundImage = "url('/assets/gems/" + type + ".webp'),url('/assets/gems/stone-" + grade + ".webp')";
   gem.setAttribute('role','img');
   gem.title = (title || name) + ' · ' + grade.toUpperCase();
   gem.setAttribute('aria-label',gem.title);
   return gem;
  }
  const badge = document.createElement('img');
  const names = new Map([
   ['first-verified-puzzle','첫 검증 퍼즐 기록'], ['first-deck','첫 덱 저장'], ['first-guide','첫 덱 공략 발행'], ['first-weekly-challenge','첫 주간 덱 챌린지']
  ]);
  if (!names.has(code)) {
   const glyph = ({"first-deck": "▣", "decks-3": "▤", "decks-5": "▥", "decks-10": "▦", "decks-20": "◆", "first-guide": "▧", "guides-3": "✎", "guides-5": "✒", "guides-10": "✦", "first-verified-puzzle": "✓", "daily-3": "◇", "daily-5": "◈", "daily-10": "✶", "daily-20": "✷", "first-weekly-challenge": "▩", "weekly-3": "⚑", "weekly-5": "★", "weekly-10": "✪", "analysis-3": "⌕", "analysis-10": "▨"})[code];
   if (typeof glyph !== 'string') return document.createTextNode('');
   const icon = document.createElement('span');
   icon.className = 'lab-badge-icon lab-badge-glyph';
   icon.textContent = glyph;
   icon.title = title;
   icon.setAttribute('role','img');
   icon.setAttribute('aria-label',title);
   return icon;
  }
  badge.className = 'lab-badge-icon';
  badge.src = '/badge-' + code + '.svg';
  badge.alt = title || names.get(code);
  badge.title = badge.alt;
  badge.width = badge.height = 20;
  return badge;
 }
};

// Claim the account's notification queue once, even when several tabs are open.
(() => {
 if (window !== window.top) return;
 let busy = false;
 let session;
 let dialog;
 const queue = [];

 function showNext() {
  if (!queue.length || dialog?.open) return;
  if (!dialog) {
   dialog = document.createElement('dialog');
   dialog.className = 'lab-achievement-popup';
   dialog.setAttribute('aria-labelledby', 'lab-achievement-title');
   dialog.addEventListener('close', showNext);
   document.body.append(dialog);
  }
  const { code, title } = queue.shift();
  const grade = hiddenBadge(code)?.[1];
  dialog.dataset.grade = grade || 'normal';
  const heading = document.createElement('h2');
  heading.id = 'lab-achievement-title';
  heading.textContent = title;
  const label = document.createElement('p');
  label.textContent = grade ? '업적 획득 · ' + grade.toUpperCase() : '업적 획득';
  const form = document.createElement('form');
  form.method = 'dialog';
  const close = document.createElement('button');
  close.textContent = '확인';
  form.append(close);
  const sparkles = document.createElement('div');
  sparkles.className = 'lab-achievement-sparks';
  sparkles.setAttribute('aria-hidden', 'true');
  const count = { s: 6, ss: 12, sss: 20 }[grade] || 0;
  for (let index = 0; index < count; index++) {
   const spark = document.createElement('span');
   spark.textContent = index % 2 ? '✦' : '✧';
   spark.style.setProperty('--angle', index * 360 / count + 'deg');
   sparkles.append(spark);
  }
  dialog.replaceChildren(sparkles, window.StackLabBadge.icon(code, title), label, heading, form);
  dialog.showModal();
 }

 async function refresh() {
  if (busy || document.hidden) return;
  busy = true;
  try {
   session ??= await fetch('/api/auth/me', { cache: 'no-store' }).then(response => response.ok ? response.json() : null);
   if (!session?.user || !session.csrf) { session = null; return; }
   const response = await fetch('/api/me/achievement-notices', {
    method: 'POST',
    headers: { 'X-Account-Id': session.user.id, 'X-CSRF-Token': session.csrf }
   });
   if ([401, 403, 409].includes(response.status)) session = null;
   if (!response.ok) return;
   const { badges } = await response.json();
   queue.push(...badges);
   showNext();
  } catch {
   // Retry on the next check when the connection returns.
  } finally {
   busy = false;
  }
 }

 window.addEventListener('stack-lab:achievement-earned', refresh);
 document.addEventListener('visibilitychange', refresh);
 setInterval(refresh, 15000);
 refresh();
})();

// Each document or nested scrolling region owns its own back-to-top control.
(()=>{'use strict';
const controls=new Map;let queued=false;
const page=()=>document.scrollingElement;
function register(target){
 if(!target||controls.has(target))return;
 const button=document.createElement('button');button.type='button';button.className='scroll-top-control';button.hidden=true;button.textContent='↑';button.setAttribute('aria-label','이 영역 맨 위로 이동');button.title='맨 위로';
 const dialog=target.closest('dialog');(dialog||document.body).append(button);
 button.addEventListener('click',()=>target.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}));
 controls.set(target,button);
}
function render(){
 queued=false;
 for(const [target,button]of controls){
  if(!target.isConnected){button.remove();controls.delete(target);continue;}
  const isPage=target===page(),rect=isPage?{left:0,top:0,right:innerWidth,bottom:innerHeight}:target.getBoundingClientRect();
  let bottom=Math.min(rect.bottom,innerHeight),right=Math.min(rect.right,innerWidth),top=Math.max(rect.top,0),left=Math.max(rect.left,0);
  for(let ancestor=target.parentElement;!isPage&&ancestor&&ancestor!==document.body;ancestor=ancestor.parentElement){const style=getComputedStyle(ancestor);if(/auto|scroll|hidden|clip/.test(style.overflowY)){const clip=ancestor.getBoundingClientRect();top=Math.max(top,clip.top);bottom=Math.min(bottom,clip.bottom);}if(/auto|scroll|hidden|clip/.test(style.overflowX)){const clip=ancestor.getBoundingClientRect();left=Math.max(left,clip.left);right=Math.min(right,clip.right);}}
  const visible=target.scrollTop>0&&target.scrollHeight>target.clientHeight&&target.getClientRects().length>0&&bottom-top>56&&right-left>56&&!(isPage&&document.body.classList.contains('workspace-away'));
  if(button.hidden===visible)button.hidden=!visible;if(!visible)continue;
  const dock=isPage&&document.body.classList.contains('has-workspace')?68:12;
  button.style.right=Math.max(12,innerWidth-right+12)+'px';button.style.bottom=Math.max(dock,innerHeight-bottom+12)+'px';
 }
}
function schedule(){if(!queued){queued=true;requestAnimationFrame(render);}}
document.addEventListener('scroll',event=>{const target=event.target===document?page():event.target;if(target instanceof Element&&target.scrollTop>0)register(target);schedule();},{capture:true,passive:true});
window.addEventListener('resize',schedule,{passive:true});window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('stack-lab:workspace-visible',schedule);window.addEventListener('stack-lab:navigate',schedule);
function init(){register(page());for(const element of document.querySelectorAll('*'))if(element.scrollTop>0)register(element);schedule();new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','open','hidden']});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
window.addEventListener('pageshow',schedule);
})();

// Only the authenticated administrator receives this navigation entry.
(async()=>{
 if(window!==window.top)return;
 try{
  const response=await fetch('/api/auth/me',{cache:'no-store'});
  if(!response.ok)return;
  const {user}=await response.json();
  if(!user?.admin)return;
  const nav=document.getElementById('lab-main-navigation');
  if(!nav)return;
  const link=document.createElement('a');link.href='/admin/';link.textContent='⚙ 관리자';
  if(location.pathname==='/admin/')link.setAttribute('aria-current','page');
  nav.append(link);
 }catch{}
})();

(()=>{const nav=document.querySelector('.lab-sidebar nav');if(!nav||nav.querySelector('[href="/mobile-assistant/"]'))return;const a=document.createElement('a');a.href='/mobile-assistant/';a.textContent='모바일 도우미 · 준비';nav.append(a);})();
