(()=>{'use strict';
const J=CoopJourney,D=CoopData,E=CoopEngine,T=CoopTargets,G=CoopGeometry,$=s=>document.querySelector(s),host=$('#journey-body'),screen=document.body.dataset.journey,version=new URL(document.currentScript.src).searchParams.get('v')||'';
const fmt=n=>{if(!Number.isFinite(n))return '—';for(const [v,k]of [[1e16,'경'],[1e12,'조'],[1e8,'억'],[1e4,'만']])if(Math.abs(n)>=v)return(n/v).toLocaleString('ko-KR',{maximumFractionDigits:2})+k;return n.toLocaleString('ko-KR',{maximumFractionDigits:2});};
let dict={},saved=null,savedRaw=null,worker=null,serial=0,budgetWorker=null,budgetSerial=0,guideValue=null,library=[],libraryBlocked=false,experienceResult=null,resultUpdate=null;
const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;},status=text=>$('#journey-status').textContent=text,name=slug=>dict[D.DEMON_BY_SLUG.get(slug)?.name]||D.DEMON_BY_SLUG.get(slug)?.name||slug;
for(const link of document.querySelectorAll('.journey-nav a'))if(link.pathname===location.pathname)link.setAttribute('aria-current','page');
function button(text,fn,cls){const node=el('button',text,cls);node.type='button';node.onclick=fn;return node;}
function panel(title){const node=el('section',undefined,'panel');node.append(el('h2',title));return node;}
function link(text,href){const node=el('a',text,'journey-link');node.href=href;return node;}
function options(select,values){select.replaceChildren();for(const [value,text]of values){const option=el('option',text);option.value=value;select.append(option);}}
function unitPreview(state,container){container.replaceChildren();for(const cell of state.cells.filter(c=>state.partnerEnabled||c.row>5)){const unit=D.DEMON_BY_SLUG.get(cell.slug),item=el('span'),image=el('img');image.src='/assets/units/'+unit.img+'.webp';image.alt='';item.append(image,document.createTextNode((cell.row<5?'파트너 · ':'')+name(cell.slug)));container.append(item);}}
function load(preserveConditions=false){const previous=preserveConditions?{mode:$('#journey-mode')?.value,target:$('#journey-target')?.value,wave:$('#journey-wave')?.value}:null;try{savedRaw=localStorage.getItem(J.BOARD_KEY);const raw=J.parse(savedRaw||'null');J.validateDeck(raw,D,G,T);saved=CoopPresets.withDefaults(structuredClone(raw),E,D);$('#saved-description').textContent='현재 브라우저 저장 덱 · '+saved.cells.filter(c=>saved.partnerEnabled||c.row>5).length+'개체'+(saved.partnerEnabled?' · 저장 파트너 포함':'');unitPreview(saved,$('#saved-units'));if($('#journey-mode')){if(J.MODES[saved.mode])$('#journey-mode').value=saved.mode;updateTarget();if($('#journey-target')&&[...$('#journey-target').options].some(o=>o.value===saved.target))$('#journey-target').value=saved.target;options($('#replace-from'),[...new Set(saved.cells.filter(c=>c.row>5).map(c=>c.slug))].map(slug=>[slug,name(slug)]));}$('#journey-start')?.removeAttribute('disabled');}catch(error){saved=null;$('#saved-description').textContent=error.message;$('#saved-units').replaceChildren();if($('#journey-start'))$('#journey-start').disabled=true;}if(previous?.mode&&$('#journey-mode')){$('#journey-mode').value=previous.mode;updateTarget();if($('#journey-target')&&[...$('#journey-target').options].some(o=>o.value===previous.target))$('#journey-target').value=previous.target;if($('#journey-wave'))$('#journey-wave').value=Math.min(Number(previous.wave)||T.lastWave(previous.mode),T.lastWave(previous.mode));}}
function savedPanel(){const section=panel('저장 덱');const description=el('p');description.id='saved-description';const preview=el('div',undefined,'journey-preview');preview.id='saved-units';const actions=el('div',undefined,'journey-actions');actions.append(button('저장 덱 다시 불러오기',()=>{cancel();clearResult();load();status('저장 덱을 다시 확인했습니다.');}),link('배치·세팅 편집','/lab/'));section.append(description,preview,actions);host.append(section);return section;}
function conditionSignature(){return JSON.stringify(['journey-mode','journey-target','journey-wave','journey-basis','journey-pressure','replace-from','replace-to'].map(id=>[id,$('#'+id)?.value||'']));}
function clearResult(){const result=$('#journey-results');if(result){resultUpdate?.();if(experienceResult&&result.childElementCount)return;result.replaceChildren();}}
function cancelBudget(){budgetSerial++;budgetWorker?.terminate();budgetWorker=null;const start=$('#growth-budget-start'),stop=$('#growth-budget-cancel');if(start)start.disabled=false;if(stop)stop.hidden=true;}
function cancel(){serial++;worker?.terminate();worker=null;cancelBudget();if($('#journey-start'))$('#journey-start').disabled=!saved;if($('#journey-cancel'))$('#journey-cancel').hidden=true;if($('#journey-progress'))$('#journey-progress').hidden=true;}
function updateTarget(){const mode=$('#journey-mode').value;if($('#journey-wave')){$('#journey-wave').max=T.lastWave(mode);$('#journey-wave').value=Math.min(Number($('#journey-wave').value)||T.lastWave(mode),T.lastWave(mode));return;}if(!$('#journey-target'))return;options($('#journey-target'),T.TARGETS.filter(t=>t.mode===mode&&['Monster','LineBoss','SpecialBoss'].includes(t.type)).sort((a,b)=>a.wave-b.wave||a.id.localeCompare(b.id)).map(t=>[t.id,`${t.wave}R · ${dict[t.label]||T.targetName(t).replace(/Final boss/g,'최종 보스').replace(/Boss/g,'보스').replace(/Mobs/g,'일반 적').replace(/Sea monster/g,'바다 괴물')}`]));$('#journey-target').value=T.finalBossOf(mode).id;}
function fields(){return `<div class="journey-fields"><label>난이도<select id="journey-mode">${Object.entries(J.MODES).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label>${screen==='growth'?'<label>비교 대상<select id="journey-target"></select></label>':'<label>목표 라운드<input id="journey-wave" type="number" min="1" max="100" value="100" required></label><label>파트너가 없는 덱의 진행 기준<select id="journey-basis"><option value="mirror">동일한 내 덱 2인</option><option value="solo">내 덱 혼자</option></select></label>'}<label>심해 수압 상한<select id="journey-pressure">${[1,2,3,4,5].map(n=>`<option value="${n}">${n}단계${n===1?' (기본)':''}</option>`).join('')}</select></label></div><details><summary>유닛 교체도 비교하기 (선택)</summary><p class="muted">같은 위치에서 선택 유닛을 바꿉니다. 교체 유닛의 저장된 레벨·해방·보석을 사용하므로 먼저 배치 화면에서 해당 유닛의 세팅을 확인하세요.</p><div class="journey-fields"><label>현재 유닛<select id="replace-from"></select></label><label>교체 유닛<select id="replace-to"><option value="">교체 비교 안 함</option></select></label></div></details>`;}
function research(){
 $('#journey-description').textContent=screen==='growth'?'내 덱에서 한 가지씩 바꿨을 때의 실제 DPS 차이를 비교하고, 다음 성장 목표를 골라보세요.':'목표 라운드까지 전투를 이어서 계산해 먼저 막히는 구간과 개선 후보를 확인하세요.';
 const help=el('details',undefined,'panel journey-help');help.append(el('summary','사용 방법 · 결과 읽는 법'),el('p','① 배치·세팅에서 유닛과 현재 레벨·해방·보석을 저장하세요. ② 난이도와 비교 대상을 고르고 분석 버튼을 누르세요. ③ 결과에서 원하는 성장 방법을 선택하고 현재 → 목표값을 확인하세요.'),el('p',screen==='growth'?'개별 후보는 비용 없이 독립 비교합니다. 여러 성장을 묶으려면 결과의 예산 플래너에 실제 총비용을 입력하고 합산 재계산을 확인하세요. 추천은 자동 적용되지 않습니다.':'추천은 자동 적용되지 않습니다. 목표 하나를 배치 화면에서 반영한 뒤 다시 비교하세요. DPS 상승률은 덱 전체 기준입니다.'),link('초보자 성장 로드맵 보기','/guide/'));host.append(help);savedPanel();const section=panel(screen==='growth'?'비교 조건':'목표 스테이지');section.innerHTML+='<div>'+fields()+'</div>';const actions=el('div',undefined,'journey-actions'),start=button(screen==='growth'?'성장 후보 비교':'스테이지 진단 시작',run,'journey-primary'),stop=button('중지',()=>{cancel();status('계산을 중지했습니다. 조건을 확인한 뒤 다시 시작할 수 있습니다.');});start.id='journey-start';start.disabled=true;stop.id='journey-cancel';stop.hidden=true;actions.append(start,stop);const progress=el('progress');progress.id='journey-progress';progress.max=1;progress.value=0;progress.hidden=true;section.append(actions,progress);host.append(section);
 updateTarget();const note=screen==='growth'?el('details',undefined,'panel growth-basis'):panel('계산 기준');if(screen==='growth')note.append(el('summary','비교 기준 · 보유량·비용 가정 보기'));note.append(el('p',screen==='growth'?'레벨·해방 한 단계와 다음 성장 구간, 보석 등급 한 단계 및 기본·난이도 추천 조합의 교체안을 비교합니다. 입력 고정 스택을 사용하는 유닛은 10% 또는 최소 100스택 증가도 가정 비교합니다. 자동 누적 스택은 임의로 늘리지 않습니다.':'저장된 소환·해방 시점과 제단을 사용해 1라운드부터 목표까지 누적 생명·스택·잔존 몬스터를 이어서 계산합니다. 저장 파트너가 있으면 그대로 사용합니다. 각 성장 후보도 같은 목표까지 다시 계산합니다. 일반몹의 잔존은 곧바로 실패로 처리하지 않습니다.'));
 note.append(el('p',screen==='growth'?'저장 덱 전체의 실전 DPS를 비교합니다. 단독 보석 비교는 별도 성장·스택·빙결 조건과 에그비 미부착 기준이라 수치가 다를 수 있습니다. 선택한 적 한 종류에 대한 DPS 비교이며 스테이지 클리어 여부와는 다릅니다. 현재 덱의 누적 계산 설정은 유지합니다. 보석 빈 슬롯은 S등급을 가정하며 보유 수량·투자 비용은 순위에 반영하지 않습니다.':'부족 피해는 해당 라운드의 유입 내구도에서 실제 피해를 뺀 잔여량입니다. 누적 생명 소진·이탈·보호막이 함께 작용하므로 이 값만큼 딜을 늘리면 클리어한다는 뜻은 아닙니다. 기본 보스 순서와 선택한 수압 상한(기본 1단계)을 사용하며, 진주 구매·무작위 보스 전체는 탐색하지 않습니다.'));
 note.append(el('p','비교만으로 저장 덱은 변경되지 않습니다. 미리보기에서 목표 세팅 저장을 누르면 해당 목표만 적용합니다. 레벨·해방은 각 카드의 목표값까지, 보석은 표시된 슬롯을 바꿔 비교합니다. 보유량·재화 비용·실제 플레이 운영에 따라 목표를 선택하세요.','muted'));host.append(note);const result=el('div');result.id='journey-results';host.append(result);
 options($('#replace-to'),[['','교체 비교 안 함'],...D.demonsIn('supreme').map(d=>[d.slug,name(d.slug)])]);$('#journey-mode').onchange=()=>{cancel();clearResult();updateTarget();status('난이도가 변경되었습니다. 다시 계산하세요.');};for(const id of ['journey-target','journey-wave','journey-basis','journey-pressure','replace-from','replace-to'])if($('#'+id))$('#'+id).onchange=()=>{cancel();clearResult();status('조건이 변경되었습니다. 다시 계산하세요.');};load();
 CoopExperience.mount(host,{tool:screen,reload:()=>{cancel();load(true);resultUpdate?.();},restore:record=>{if(record.tool!==screen)return;cancel();renderResults(record.data);status('최근 비교 기록 · 계산 당시 결과입니다. 저장하려면 현재 조건으로 다시 분석하세요.');}});CoopExperience.help($('#journey-pressure').parentElement.parentElement,'수압','심해에서만 사용하는 수압 상한입니다. 기본 1단계이며 실제 진행 조건에 맞춰 선택하세요.');CoopExperience.help($('#journey-target')?.parentElement.parentElement||$('#journey-basis')?.parentElement.parentElement,'비교 기준',screen==='growth'?'선택한 적에 대한 덱 전체 DPS를 비교합니다. 스테이지 클리어 판단은 스테이지 진단에서 확인하세요.':'파트너 덱이 있으면 저장 파트너를 사용합니다. 없으면 동일 덱 2인 또는 혼자 진행을 선택하세요.');
}
function metrics(container,items){const box=el('div',undefined,'journey-metrics');for(const [label,value]of items){const item=el('div');item.append(el('small',label),el('strong',value));box.append(item);}container.append(box);}
function run(){
 if(localStorage.getItem(J.BOARD_KEY)!==savedRaw)load(true);
 if(!saved)return;
 experienceResult=null;$('#journey-results').replaceChildren();
 if(screen==='diagnosis'&&!$('#journey-wave').reportValidity())return;
 cancel();clearResult();const token=++serial,input=structuredClone(saved);input.mode=$('#journey-mode').value;for(const side of ['you','partner']){input[side].pressureLv=Number($('#journey-pressure').value)||1;input[side].pressureExplicit=true;}input.kind=screen==='growth'?'growth':'diagnosis';input.id=token;input.replacement=$('#replace-to').value?{from:$('#replace-from').value,to:$('#replace-to').value}:null;
 if(screen==='growth')input.target=$('#journey-target').value;else{input.target=T.finalBossOf(input.mode).id;input.goalWave=Number($('#journey-wave').value);input.stageBasis=$('#journey-basis').value;}
 const frozen=JSON.stringify(saved),sourceRaw=localStorage.getItem(J.BOARD_KEY),signature=conditionSignature();worker=new Worker('/journey-worker.js'+(version?'?v='+version:''));$('#journey-start').disabled=true;$('#journey-cancel').hidden=false;$('#journey-progress').hidden=false;$('#journey-progress').value=0;status('기준 덱을 계산하고 있습니다…');
 worker.onmessage=({data})=>{if(token!==serial)return;if(data.error){cancel();status('계산 실패: '+data.error);return;}if(data.kind==='journey-progress'){if(data.baseline)renderBaseline(data.baseline);$('#journey-progress').max=Math.max(1,data.total);$('#journey-progress').value=data.done;status('성장 후보 '+data.done+' / '+data.total+'개 비교 중… · 중지해도 저장 덱은 유지됩니다.');return;}if(data.kind==='journey-result'){cancel();data.experience={sourceRaw,signature};renderResults(data);CoopExperience.remember({tool:screen,title:screen==='growth'?'성장 비교':'스테이지 진단',sourceRaw,input:data.input,signature,summary:screen==='growth'?'기준 DPS '+fmt(data.baseline.actual)+' · 후보 '+data.rows.length+'개':(data.baseline.passed?'목표 통과':data.baseline.firstRisk+'R 첫 실패'),data});status('비교 완료 · '+data.rows.length+'개 후보 · '+(frozen===JSON.stringify(saved)?'불러온 덱 기준':'저장 덱을 다시 확인하세요.'));}};
 worker.onerror=event=>{if(token!==serial)return;cancel();status('계산 실패: '+event.message);};worker.postMessage(input);
}
function renderBaseline(baseline){const result=$('#journey-results');result.replaceChildren();const section=panel(screen==='growth'?'현재 덱 전체 기준 DPS':'현재 덱 진단');section.id='journey-baseline';if(screen==='growth')metrics(section,[['덱 전체 실전 DPS',fmt(baseline.actual)],['덱 전체 이론 DPS',fmt(baseline.theory)]]);else{metrics(section,[['목표',baseline.targetWave+'R'],['진단',baseline.passed?'목표까지 진행':'첫 실패 '+baseline.firstRisk+'R'],['실패 / 목표 구간 잔여 내구도',fmt(baseline.shortfall)]]);section.append(el('p',(baseline.row.cause||'목표 구간까지 생존')+' · 관측 '+baseline.row.wave+'R · 남은 생명 '+(baseline.lives?.left??'—')));for(const tip of baseline.row.tips||[])section.append(el('p',tip,'journey-note'));if(!baseline.reachedTarget)section.append(el('p','목표 이전에 실패하여 목표 라운드의 피해는 계산하지 않았습니다. 위 잔여 내구도는 첫 실패 구간 기준입니다.','muted'));section.append(link('전체 진행·유닛별 딜량 분석','/stages/'));}result.append(section);}
function renderResults(data){experienceResult=data;renderBaseline(data.baseline);resultUpdate=CoopExperience.track($('#journey-results'),{sourceRaw:data.experience?.sourceRaw,signature:data.experience?.signature,currentSignature:conditionSignature,rerun:run});const section=panel('다음 목표 후보');section.dataset.renewCandidates='true';if(!data.rows.length){section.append(el('p','비교할 성장 후보가 없습니다. 최대 성장 여부를 확인하거나 유닛 교체를 선택해 보세요.'));$('#journey-results').append(section);return;}
 if(screen==='diagnosis'){const best=data.rows.find(row=>row.result.passed&&!data.baseline.passed||(row.result.firstRisk??101)>(data.baseline.firstRisk??101));const next=el('div',undefined,'experience-next');next.append(el('strong',data.baseline.passed?'목표 라운드까지 진행했습니다.':data.baseline.firstRisk+'R에서 처음 막혔습니다.'),el('p',best?'다음 행동: '+nameOf(best)+' · '+best.detail+' 후보를 미리보기로 확인하세요.':'다음 행동: 첫 실패 원인과 배치·소환 시점을 먼저 확인하세요.'),link('배치·소환 조건 확인','/lab/'));section.append(next);}
 if(screen==='growth'){renderGrowthCards(data,section);$('#journey-results').append(section);return;}
 const positive=screen==='growth'?data.rows.filter(r=>r.delta>Math.max(1e-9,data.baseline.actual*1e-9)):data.rows.filter(r=>r.result.passed&&!data.baseline.passed||(r.result.firstRisk??101)>(data.baseline.firstRisk??101));
 section.append(el('p',positive.length?'우선 확인할 목표: '+nameOf(positive[0])+' · '+positive[0].detail:screen==='growth'?'양의 DPS 상승이 확인된 후보가 없습니다. 다른 대상이나 배치를 비교해 보세요.':'목표 통과나 첫 실패 지연이 확인된 후보가 없습니다. 아래 잔여량 변화와 배치·소환 시점을 함께 확인하세요.','journey-note'));
 const wrap=el('div',undefined,'journey-table-wrap'),table=el('table'),head=el('thead'),hr=el('tr');for(const title of screen==='growth'?['성장 목표','변경 후 DPS','상승량']:['성장 목표','진행 결과','관측 구간 잔여량'])hr.append(el('th',title));head.append(hr);table.append(head);const body=el('tbody');for(const row of data.rows){const tr=el('tr'),label=el('td',nameOf(row));label.append(el('small',row.detail));CoopExperience.actions(label,row,{sourceRaw:data.experience?.sourceRaw,input:data.input,diagnosisBaseline:data.baseline,isCurrent:()=>conditionSignature()===data.experience?.signature});const swaps=el('div',undefined,'diagnosis-gem-changes');for(const change of row.changes||[])if(change.type==='gem')swaps.append(gemSwap(change));if(swaps.childElementCount)label.append(swaps);tr.append(label);if(screen==='growth'){tr.append(el('td',fmt(row.actual)),el('td',(row.delta>=0?'+':'')+fmt(row.delta)+(row.gain===null?' · 기준 DPS 0':` (${row.gain>=0?'+':''}${row.gain.toFixed(2)}%)`),row.delta>0?'gain':''));}else tr.append(el('td',row.result.passed?'목표까지 진행':'첫 실패 '+row.result.firstRisk+'R'),el('td',row.result.row.wave+'R · '+fmt(row.result.shortfall)));body.append(tr);}table.append(body);wrap.append(table);section.append(wrap,el('p','후보는 각각 현재 덱과 독립 비교합니다. 위에서 아래로 모두 적용했을 때의 합산 상승량이 아닙니다.','muted'),link('배치 화면에서 목표 세팅 편집','/lab/'));$('#journey-results').append(section);
}
function nameOf(row){const demon=D.DEMONS.find(d=>d.name===row.label);return demon?name(demon.slug):row.label;}
function gemName(gem){return gem?.id?(dict[D.GEM_BY_ID.get(gem.id)?.name]||D.GEM_BY_ID.get(gem.id)?.name||gem.id):'빈 슬롯';}
function gemChip(gem){if(!gem?.id)return el('span','미장착','journey-gem-empty');const chip=el('button',undefined,'journey-gem');chip.type='button';chip.dataset.gemInfo=gem.id;chip.dataset.gemGrade=gem.grade;chip.setAttribute('aria-label',gemName(gem)+' '+gem.grade+' 보석 정보 보기');const icon=el('span',undefined,'journey-gem-icon'),stone=el('img'),glyph=el('img');stone.src='/assets/gems/stone-'+gem.grade.toLowerCase()+'.webp';stone.alt='';glyph.src='/assets/gems/'+gem.id+'.webp';glyph.alt='';icon.append(stone,glyph);const text=el('span');text.append(el('b',gemName(gem)),el('small',gem.grade));chip.append(icon,text);return chip;}
function gemSwap(g){const swap=el('div',undefined,'growth-gem-swap');swap.append(el('small',(g.slot+1)+'번 '+(g.slot===1?'특수':'일반')+' 슬롯 · 현재 → 변경 후'),gemChip(g.from),el('span','→','growth-arrow'),gemChip(g.to));return swap;}
function growthCard(row,baseline,index){
 const card=el('article',undefined,'growth-card'),heading=el('header'),unit=D.DEMON_BY_SLUG.get(row.slug),title=el('div'),change=row.changes?.[0];
 if(unit){const image=el('img',undefined,'growth-unit');image.src='/assets/units/'+unit.img+'.webp';image.alt='';heading.append(image);}
 const action={level:'레벨 올리기',lib:'해방 올리기',gem:'보석 교체·강화',stack:'스택 비교',unit:'유닛 교체'}[row.kind]||'성장 목표';title.append(el('small',(index===0&&row.delta>0?'가장 큰 상승 · ':'')+action));
 let instruction=nameOf(row),amount='';
 if(change?.type==='level'||change?.type==='lib'){const label=change.type==='level'?'레벨':'해방';instruction+=' '+label+' '+change.from+' → '+change.to;amount=label+' '+change.amount+' 올리기';}
 else if(change?.type==='stack'){instruction+=' 스택 '+fmt(change.from)+' → '+fmt(change.to);amount=fmt(change.amount)+'스택 더 쌓는 가정';}
 else if(change?.type==='unit'){instruction=name(change.from)+' → '+name(change.to);amount='현재 위치에서 교체 · 교체 유닛의 저장 세팅 사용';}
 else if(row.kind==='gem'){instruction+=' 보석 '+((row.changes?.length||0)>1?'조합 바꾸기':'바꾸기');const g=change;if(g?.from?.id===g?.to?.id){instruction+=' · '+gemName(g.to);amount='등급 '+g.from.grade+' → '+g.to.grade+' ('+(D.GRADES.indexOf(g.to.grade)-D.GRADES.indexOf(g.from.grade))+'단계 올리기)';}else amount=(row.changes?.length||1)+'개 슬롯 교체';}
 title.append(el('h3',instruction));if(amount)title.append(el('p',amount,'growth-amount'));heading.append(title);card.append(heading);
 for(const g of (row.changes||[]).filter(c=>c.type==='gem'))card.append(gemSwap(g));
 if(change?.type==='lib'&&[3,10,20].includes(change.to))card.append(el('p','해방 '+change.to+'에서 '+({3:'1번 일반',10:'2번 특수',20:'3번 일반'}[change.to])+' 보석 슬롯이 열립니다. 장착 보석은 저장된 설정으로 비교합니다.','muted'));
 const result=el('div',undefined,'growth-result');result.append(el('small','덱 전체 실전 DPS 변화','growth-scope'),el('strong',(row.delta>=0?'+':'')+(row.gain===null?fmt(row.delta)+' DPS':row.gain.toFixed(2)+'%'),row.delta>0?'gain':row.delta<0?'loss':''),el('span','덱 전체 '+fmt(baseline)+' → '+fmt(row.actual)+' DPS'),el('small',(row.delta>=0?'+':'')+fmt(row.delta)+' 덱 전체 DPS 변화'));if(row.delta<0)result.append(el('small','현재보다 낮은 DPS · 추천하지 않는 비교안','loss'));card.append(result);
 if(row.kind==='gem'&&row.comparison?.unit){const evidence=row.comparison,unit=evidence.unit,details=el('details',undefined,'growth-comparison-basis');details.append(el('summary','이 배치의 '+name(unit.slug)+' 기여·계산 조건 확인'));const before=unit.before,after=unit.after,delta=after.theory-before.theory;details.append(el('p','내 진영 '+name(unit.slug)+' '+before.count+'개체의 배치 기준 이론 기여'),el('strong',fmt(before.theory)+' → '+fmt(after.theory)+' DPS'),el('p','유닛 이론 변화 '+(delta>=0?'+':'')+fmt(delta)+(before.theory>0?' ('+(delta>=0?'+':'')+(delta/before.theory*100).toFixed(2)+'%)':'')));const target=T.TARGET_BY_ID.get(evidence.target);details.append(el('p',J.MODES[evidence.mode]+' · '+(target?T.targetName(target).replace(/Final boss/g,'최종 보스').replace(/Boss/g,'보스'):evidence.target)+' · '+(evidence.partnerEnabled?'저장 파트너 포함':'내 덱')+' · '+(evidence.fullProgress?'누적 라운드 진행':'선택 적 전투')+' · '+(evidence.pressureContext?'수압·진주 반영':'수압·진주 제외')));if(before.growth&&before.count===1)details.append(el('p','이 배치의 '+name(unit.slug)+' '+before.growth.level+'레벨 / '+Math.max(0,before.growth.lib)+'해방'));details.append(el('p','위 상승률은 전체 덱의 실전 변화이며, 이 수치는 해당 유닛의 배치 기준 이론 기여입니다. 빙결·적 동선·지원·에그비는 저장 배치에 따라 반영합니다. 별도 단독 보석 비교의 조건이나 DPS로 대체하지 않습니다.','muted'));card.append(details);}
 card.append(el('small',row.detail,'growth-assumption'));if(experienceResult)CoopExperience.actions(card,row,{sourceRaw:experienceResult.experience?.sourceRaw,input:experienceResult.input,baseline,isCurrent:()=>conditionSignature()===experienceResult.experience?.signature});return card;
}
function renderBudgetPlanner(data,section){
 const supported=data.rows.filter(row=>J.budgetGroup(row)&&row.delta>Math.max(1e-9,data.baseline.actual*1e-9));if(!supported.length)return;
 const COSTS='stack-lab-growth-costs-v1',LIMIT='stack-lab-growth-budget-v1',UNIT='stack-lab-growth-budget-unit-v1',read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback;}catch{return fallback;}},costs=read(COSTS,{}),box=el('section',undefined,'growth-budget-planner');box.append(el('span','BUDGET PLANNER','section-kicker'),el('h3','재화 예산 플래너'),el('p','예산과 후보별 총비용을 모두 같은 재화의 개수로 입력하세요. 예를 들어 다이아 1,000개 중 후보에 250개가 들면, 재화 단위는 다이아, 예산은 1000, 총비용은 250입니다. 단위 이름은 표시용이며 입력값을 환산하지 않습니다.'));
 const unitLabel=el('label','재화 단위'),unitInput=el('input');
 unitInput.type='text';
 unitInput.maxLength=20;
 unitInput.placeholder='예: 다이아';
 const storedUnit=read(UNIT,'');
 if(typeof storedUnit==='string')unitInput.value=storedUnit.slice(0,20);
 const unit=()=>unitInput.value.trim()||'재화';
 unitLabel.append(unitInput);
 const controls=el('div',undefined,'growth-budget-controls'),budgetLabel=el('label','사용 가능한 총예산'),budgetInput=el('input');budgetInput.id='growth-budget-budget';budgetInput.type='number';budgetInput.min='1';budgetInput.max='999999999';budgetInput.step='1';budgetInput.inputMode='numeric';const storedBudget=Number(read(LIMIT,0));budgetInput.value=Number.isInteger(storedBudget)&&storedBudget>0?String(storedBudget):'';budgetInput.placeholder='예: 100';budgetLabel.append(budgetInput);const start=button('예산 안의 성장 계획 계산',null,'journey-primary'),stop=button('계획 계산 중지',null);start.id='growth-budget-start';stop.id='growth-budget-cancel';stop.hidden=true;controls.append(unitLabel,budgetLabel,start,stop);box.append(controls);
 const details=el('details',undefined,'growth-budget-candidates');
 details.open=true;
 details.append(el('summary','후보별 비용 입력'));
 const pickerLabel=el('label','비용을 입력할 성장 후보'),picker=el('select');
 pickerLabel.append(picker);
 const pickerControls=el('div',undefined,'growth-budget-controls growth-budget-picker');
 pickerControls.append(pickerLabel);
 box.append(pickerControls);
 const list=el('div'),inputs=[];
 const candidates=supported.map(row=>({row,key:J.changeKey(row),title:nameOf(row)+' · '+row.detail}));
 const refreshPicker=()=>{
  const added=new Set(inputs.map(({key})=>key));
  picker.replaceChildren(new Option('추가할 후보 선택',''));
  for(const [index,candidate]of candidates.entries()){
   if(!added.has(candidate.key))picker.add(new Option(candidate.title,String(index)));
  }
  picker.disabled=picker.options.length===1;
 };
 const addCandidate=({row,key,title})=>{
  const item=el('div',undefined,'growth-budget-row'),copy=el('div');
  copy.append(el('strong',title),el('small','개별 적용 '+(row.gain===null?'+'+fmt(row.delta)+' DPS':'+'+row.gain.toFixed(2)+'%')));
  const label=el('label'),costCaption=el('span','총비용 ('+unit()+')'),input=el('input');
  input.type='number';
  input.min='1';
  input.max='999999999';
  input.step='1';
  input.inputMode='numeric';
  input.placeholder='미입력';
  input.setAttribute('aria-label',title+' 총비용');
  const stored=Number(costs[key]);
  if(Number.isInteger(stored)&&stored>0)input.value=String(stored);
  label.append(costCaption,input);
  item.append(copy,label);
  list.append(item);
  inputs.push({input,row,key,costCaption});
  return input;
 };
 candidates.filter(({key},index)=>index<5||Number(costs[key])>0).forEach(addCandidate);
 refreshPicker();
 details.append(list);box.append(details);const plannerStatus=el('p','비용이 입력된 후보만 계산에 포함합니다. 레벨·해방·보석 후보를 유닛별로 하나씩 조합하며 스택과 유닛 교체는 비용 계획에서 제외합니다.','growth-budget-status');plannerStatus.id='growth-budget-status';plannerStatus.setAttribute('role','status');plannerStatus.setAttribute('aria-live','polite');const output=el('div');output.id='growth-budget-results';box.append(plannerStatus,output);section.append(box);
 const persist=()=>{const next={...costs};for(const {input,key}of inputs){const value=Number(input.value);if(input.value&&Number.isInteger(value)&&value>0)next[key]=value;else delete next[key];}try{localStorage.setItem(COSTS,JSON.stringify(next));localStorage.setItem(UNIT,JSON.stringify(unitInput.value.trim()));const value=Number(budgetInput.value);if(Number.isInteger(value)&&value>0)localStorage.setItem(LIMIT,JSON.stringify(value));}catch{plannerStatus.textContent='비용은 이번 화면에서 사용할 수 있지만 브라우저 저장 공간에는 기록하지 못했습니다.';}};
 const finish=()=>{budgetWorker?.terminate();budgetWorker=null;start.disabled=false;stop.hidden=true;};
 const renderPlans=(result,planUnit)=>{
  output.replaceChildren();
  if(!result.plans.length){
   output.append(el('p','재계산한 조합에서 기준 덱보다 DPS가 높은 계획을 찾지 못했습니다. 비용 후보나 예산을 조정해 보세요.','journey-note'));
   return;
  }
  const order=[...new Set([0,result.efficiencyIndex,...result.plans.keys()])].filter(index=>index>=0);
  for(const index of order){
   const plan={...result.plans[index],unit:planUnit};
   const card=el('article',undefined,'growth-budget-plan');
   const highestDps=index===0,highestEfficiency=index===result.efficiencyIndex;
   const caption=[highestDps?'최대 DPS':'',highestEfficiency?'비용 대비 효율 1위':''].filter(Boolean).join(' · ')||'대안 계획';
   card.append(el('small',caption),el('h4','예산 '+fmt(plan.budget)+' '+planUnit+' 중 '+fmt(plan.cost)+' '+planUnit+' 사용'));
   const summary=el('div',undefined,'growth-budget-summary');
   summary.append(
    el('strong',plan.gain===null?'+'+fmt(plan.delta)+' DPS':'+'+plan.gain.toFixed(2)+'%'),
    el('span','합산 재계산 '+fmt(data.baseline.actual)+' → '+fmt(plan.actual)+' DPS'),
    el('span',planUnit+' 1당 +'+fmt(plan.delta/plan.cost)+' DPS')
   );
   card.append(summary);
   const ordered=el('ol');
   for(const row of plan.rows)ordered.append(el('li',nameOf(row)+' · '+row.detail+' · 비용 '+fmt(row.cost)+' '+planUnit));
   card.append(ordered);
   CoopExperience.planActions(card,plan,{sourceRaw:data.experience?.sourceRaw,input:data.input,baseline:data.baseline.actual,isCurrent:()=>conditionSignature()===data.experience?.signature&&unit()===planUnit&&card.isConnected});
   output.append(card);
  }
 };
 start.onclick=()=>{try{const budget=Number(budgetInput.value);if(!Number.isInteger(budget)||budget<1||budget>999999999)throw Error('사용 가능한 총예산을 1 이상 정수로 입력하세요.');const entries=[];for(const {input,row,key}of inputs)if(input.value!==''){const cost=Number(input.value);if(!Number.isInteger(cost)||cost<1||cost>999999999)throw Error('후보 비용을 1 이상 정수로 입력하세요.');entries.push({key,cost,estimate:row.delta});}if(!entries.length)throw Error('계산에 포함할 성장 후보의 총비용을 하나 이상 입력하세요.');if(data.experience?.sourceRaw!==localStorage.getItem(J.BOARD_KEY)||conditionSignature()!==data.experience?.signature)throw Error('덱 또는 조건이 변경되었습니다. 성장 후보를 다시 비교하세요.');persist();cancelBudget();const token=++budgetSerial,input=structuredClone(data.input),planUnit=unit();input.id=token;input.kind='budget';input.budgetRequest={budget,entries};budgetWorker=new Worker('/journey-worker.js'+(version?'?v='+version:''));start.disabled=true;stop.hidden=false;output.replaceChildren();plannerStatus.textContent='예산 조합 후보를 만들고 있습니다…';budgetWorker.onmessage=({data:message})=>{if(token!==budgetSerial)return;if(message.error){finish();plannerStatus.textContent='계획 계산 실패: '+message.error;return;}if(message.kind==='budget-progress'){plannerStatus.textContent='합산 계획 '+message.done+' / '+message.total+'개 실제 DPS 재계산 중…';return;}if(message.kind==='budget-result'){finish();plannerStatus.textContent='계획 계산 완료 · 입력 '+message.entered+'개 후보 · 상위 조합 '+message.evaluated+'개 재계산';renderPlans(message,planUnit);}};budgetWorker.onerror=event=>{if(token!==budgetSerial)return;finish();plannerStatus.textContent='계획 계산 실패: '+event.message;};budgetWorker.postMessage(input);}catch(error){plannerStatus.textContent=error.message;}};
 stop.onclick=()=>{cancelBudget();plannerStatus.textContent='계획 계산을 중지했습니다. 비용 입력과 기존 성장 비교 결과는 유지됩니다.';};const costsChanged=()=>{if(budgetWorker)cancelBudget();persist();output.replaceChildren();plannerStatus.textContent='예산 또는 비용이 변경되었습니다. 계획을 다시 계산하세요.';};budgetInput.onchange=costsChanged;
 unitInput.onchange=()=>{
  for(const {costCaption}of inputs)costCaption.textContent='총비용 ('+unit()+')';
  costsChanged();
 };
 for(const {input}of inputs)input.onchange=costsChanged;
 picker.onchange=()=>{
  if(picker.value==='')return;
  const input=addCandidate(candidates[Number(picker.value)]);
  input.onchange=costsChanged;
  refreshPicker();
  details.open=true;
  input.focus();
 };
 box.append(el('p','현재 성장 비교에서 바로 적용할 수 있는 후보만 조합합니다. 먼저 레벨을 올려 새 해방을 여는 것처럼 다음 단계에서 새로 생기는 후보와 실제 재화 차감·보유량은 자동 계산하지 않습니다. 최대 DPS와 비용 대비 효율은 실제 전투 계산으로 검토한 조합 안에서 비교합니다.','muted'));
}
function renderGrowthCards(data,section){
 const best=data.rows.find(row=>row.delta>0);if(best){const next=el('div',undefined,'experience-next');next.append(el('strong','다음 행동 · '+name(best.slug)+' '+best.detail),el('p','덱 전체 예상 상승 '+(best.gain===null?fmt(best.delta)+' DPS':best.gain.toFixed(2)+'%')+' · 아래 성장 방법 탭에서 목표를 미리보고 저장하세요.'));section.append(next);}
 renderBudgetPlanner(data,section);
 const tabs=el('div',undefined,'growth-kind-tabs'),content=el('div');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','성장 방법별 결과');
 const groups=[['gem','보석 다음 단계'],['level','레벨 다음 단계'],['lib','해방 다음 단계'],['stack','스택'],['unit','유닛 교체']];
 const paint=kind=>{content.replaceChildren();for(const tab of tabs.children){const selected=tab.dataset.kind===kind;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;}const rows=data.rows.filter(row=>row.kind===kind),positive=rows.filter(row=>row.delta>Math.max(1e-9,data.baseline.actual*1e-9));content.append(el('p',!rows.length?'이 조건에서 비교할 후보가 없습니다. 최대 성장 여부와 입력 조건을 확인하세요.':positive.length?'이 성장 방법 안에서 덱 전체 실전 DPS가 오르는 순서입니다. 목표값과 상승량을 확인하세요.':'이 성장 방법에서는 DPS 상승이 확인되지 않았습니다.','journey-note'));const recommended=positive.slice(0,6),cards=el('div',undefined,'growth-cards');recommended.forEach((row,index)=>cards.append(growthCard(row,data.baseline.actual,index)));content.append(cards);const others=rows.filter(row=>!recommended.includes(row));if(others.length){const rest=el('details',undefined,'growth-more'),list=el('div',undefined,'growth-cards');rest.append(el('summary','나머지 '+others.length+'개 비교 결과 · 상승 없음·딜 감소 포함'));others.forEach((row,index)=>list.append(growthCard(row,data.baseline.actual,index+recommended.length)));rest.append(list);content.append(rest);}};
 for(const [kind,label]of groups){const tab=button(label+' · '+data.rows.filter(row=>row.kind===kind).length,()=>paint(kind));tab.dataset.kind=kind;tab.setAttribute('role','tab');tabs.append(tab);}tabs.onkeydown=event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const items=[...tabs.children],index=items.indexOf(document.activeElement),next=event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowRight'?1:-1)+items.length)%items.length;items[next].click();items[next].focus();};section.append(tabs,content);paint(groups.find(([kind])=>data.rows.some(row=>row.kind===kind))?.[0]||'gem');
 section.append(el('p','각 카드는 현재 덱에서 해당 목표만 바꾼 독립 결과입니다. 카드 상승량은 직접 합산할 수 없으며, 여러 성장은 위 예산 플래너의 합산 재계산 결과를 확인하세요. 보석 아이콘을 누르면 효과를 볼 수 있습니다.','muted'),link('배치 화면에서 목표 세팅 편집','/lab/'),link('유닛별 보석 자세히 비교','/units/'));
}
const roadmap=[
 {title:'초반 · 내 덱과 전투 조건부터 기록',goal:'좋은 덱을 복사하기 전에 내가 가진 유닛과 현재 성장 상태를 정확하게 입력하세요.',steps:[['owned','내가 가진 유닛을 배치하고 실제 레벨·해방·보석을 입력했습니다.'],['conditions','도전할 난이도와 상대, 파트너 유무를 맞췄습니다.'],['save','덱을 저장하고 다시 불러와 세팅을 확인했습니다.']],mistake:'최상 세팅이나 타인의 스택을 내 계정 수치로 착각하지 마세요. 해방으로 열리지 않은 보석 슬롯은 실제 전투에 적용되지 않습니다.',links:[['배치·세팅 시작','/lab/'],['초마신·보석 확인','/units/']]},
 {title:'중반 · 막히는 구간을 찾아 한 가지씩 개선',goal:'전체 딜 숫자와 실제 진행 결과를 함께 보고, 첫 실패 구간부터 해결하세요.',steps:[['diagnosis','막힌 스테이지 진단에서 목표 라운드를 분석했습니다.'],['cause','첫 실패가 생명 소진인지 보스 제한시간인지 확인했습니다.'],['next','성장 후보 하나를 골라 변경 전후를 비교했습니다.']],mistake:'후반 보스 DPS가 높아도 앞선 일반몹 이탈로 생명이 소진될 수 있습니다. 여러 세팅을 동시에 바꾸면 어떤 변경이 효과가 있었는지 알기 어렵습니다.',links:[['막힌 구간 진단','/diagnosis/'],['다음 성장 비교','/growth/']]},
 {title:'후반 · 누적 성장과 파트너 조합 검증',goal:'소환·해방 시점과 파트너·제단을 맞추고, 반복해서 쓸 수 있는 공략으로 남기세요.',steps:[['timing','스택 유닛의 소환·해방 시점을 실제 운영과 맞췄습니다.'],['partner','저장 파트너 또는 동일 덱 2인 가정을 확인했습니다.'],['publish','필수 조건·대체 유닛·운영 순서를 적어 공략 코드를 만들었습니다.']],mistake:'동일 덱 2인 결과를 임의 파트너와의 결과로 해석하지 마세요. 가정 스택 증가와 실제 누적 성장 결과를 구분하고, 대체 유닛은 다시 계산해 확인하세요.',links:[['전체 스테이지 검증','/stages/'],['공략 작성·공유','/decks/']]}
];
function roadmapPage(){
 const discoveryStatus=el('p');discoveryStatus.id='archive-discovery-status';discoveryStatus.setAttribute('role','status');host.append(discoveryStatus);
 const discoveryScript=document.createElement('script');discoveryScript.src='/archive-discovery.js';document.head.append(discoveryScript);
 $('#journey-description').textContent='처음 세팅하는 날부터 막힌 구간을 넘고 공략을 남기는 단계까지. 진행 상황은 이 브라우저에 저장됩니다.';
 let checks={};try{checks=J.parse(localStorage.getItem('stack-lab-roadmap-v1')||'{}');if(!checks||Array.isArray(checks)||typeof checks!=='object')checks={};}catch{}
 const inputs=new Map();
 const summary=panel('나의 진행 상황'),counter=el('p'),next=el('p');summary.dataset.renewView='next';summary.append(counter,next);host.append(summary);const refresh=()=>{const steps=roadmap.flatMap(p=>p.steps);counter.textContent=steps.filter(([id])=>checks[id]===true).length+' / 9단계 완료';const pending=steps.find(([id])=>checks[id]!==true);next.textContent=pending?'다음 할 일: '+pending[1]:'로드맵의 모든 항목을 완료했습니다.';};refresh();
 for(const phase of roadmap){const section=panel(phase.title);section.dataset.renewView='roadmap';section.append(el('p',phase.goal));for(const [id,text]of phase.steps){const label=el('label',undefined,'journey-check'),input=el('input');input.type='checkbox';inputs.set(id,input);input.checked=checks[id]===true;input.onchange=()=>{checks[id]=input.checked;refresh();try{localStorage.setItem('stack-lab-roadmap-v1',JSON.stringify(checks));status('진행 상황을 저장했습니다.');}catch{status('저장 공간을 사용할 수 없어 이번 화면에서만 체크합니다.');}};label.append(input,document.createTextNode(text));section.append(label);}section.append(el('h3','자주 하는 실수'),el('p',phase.mistake,'journey-note'));const actions=el('div',undefined,'journey-actions');for(const [text,href]of phase.links)actions.append(link(text,href));section.append(actions);host.append(section);}
 let account=null,remote=null,busy=false;
 const accountStatus=el('p');accountStatus.setAttribute('role','status');
 async function request(method='GET',data) {
  const response=await fetch('/api/me/progress',{method,cache:'no-store',headers:{
   'X-Account-Id':account.user.id,...(data?{'Content-Type':'application/json','X-CSRF-Token':account.csrf}:{})
  },body:data?JSON.stringify(data):undefined});
  const result=await response.json();
  if(!response.ok)throw Error(result.error);
  return result;
 }
 async function run(action) {
  if(busy)return;
  busy=true;
  try{
   const response=await fetch('/api/auth/me',{cache:'no-store'});
   if(!response.ok)throw Error('계정 상태를 확인할 수 없습니다.');
   account=await response.json();
   if(!account.user)throw Error('내 계정에서 로그인해 주세요.');
   remote=await request();
   await action();
  }catch(error){accountStatus.textContent=error.message;}
  finally{busy=false;}
 }
 summary.append(
  button('계정에 진행 상황 저장',()=>run(async()=>{
   if(remote.revision&&!confirm('계정의 기존 진행 상황을 현재 체크로 교체할까요?'))return;
   const local=Object.fromEntries([...inputs].map(([id,input])=>[id,input.checked]));
   await request('PUT',{checks:local,revision:remote.revision});
   accountStatus.textContent='계정에 진행 상황을 저장했습니다.';
  })),
  button('계정 진행 상황 불러오기',()=>run(async()=>{
   if(!remote.revision){accountStatus.textContent='계정에 저장된 진행 상황이 없습니다.';return;}
   if(!confirm('계정의 진행 상황을 이 브라우저에 적용할까요?'))return;
   localStorage.setItem('stack-lab-roadmap-v1',JSON.stringify(remote.checks));
   checks=remote.checks;
   for(const [id,input] of inputs)input.checked=checks[id]===true;
   refresh();accountStatus.textContent='계정 진행 상황을 적용했습니다.';
  })),
  accountStatus
 );
 const note=panel('용어와 사용법');note.dataset.renewView='terms';const terms=el('dl');for(const [term,info] of [['DPS','초당 기대 피해량'],['해방','단계를 올려 초마신 능력을 강화하거나 보석 슬롯을 여는 기능'],['첫 실패 라운드','현재 전투 조건으로 처음 통과하지 못한 라운드']])terms.append(el('dt',term),el('dd',info));note.append(terms);note.append(el('p','특정 유닛·보석 구매 순서나 재화 효율을 단정하지 않습니다. 현재 계정과 목표 난이도를 입력하고 연구소의 계산 결과를 보며 다음 목표를 고르세요. 체크 완료는 사용자 기록이며 게임 계정과 연동되지 않습니다.'));host.append(note);
}
function download(value,filename){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'})),anchor=el('a');anchor.href=url;anchor.download=filename;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function copy(value){try{await navigator.clipboard.writeText(value);status('클립보드에 복사했습니다.');}catch{const code=$('#guide-code');if(code.closest('details'))code.closest('details').open=true;code.value=value;code.focus();code.select();status('클립보드를 사용할 수 없습니다. 선택된 코드를 직접 복사하세요.');}}
function persistLibrary(next){if(libraryBlocked)throw Error('저장된 목록을 읽지 못해 덮어쓰기를 막았습니다. 공략 파일로 보관하세요.');const current=localStorage.getItem(J.GUIDES_KEY)||'[]';if(current!==libraryRaw)throw Error('다른 화면에서 공략 목록이 변경되었습니다. 새로고침 후 다시 시도하세요.');if(next.length>30)throw Error('내 공략은 30개까지 저장합니다. 파일로 보관한 뒤 필요 없는 항목을 삭제하세요.');const text=JSON.stringify(next);localStorage.setItem(J.GUIDES_KEY,text);libraryRaw=text;library=next;renderLibrary();}
let libraryRaw='[]';
function readLibrary(){try{libraryRaw=localStorage.getItem(J.GUIDES_KEY)||'[]';const value=J.parse(libraryRaw);if(!Array.isArray(value)||value.length>30)throw Error();library=value.map(item=>J.guide(item,D,G,T));}catch{libraryBlocked=true;status('내 공략 목록을 읽지 못했습니다. 기존 데이터는 유지하며 코드·파일 공유는 사용할 수 있습니다.');}}
function renderLibrary(){const box=$('#guide-library');box.replaceChildren();if(!library.length)box.append(el('p','아직 저장한 공략이 없습니다. 작성하거나 가져온 공략을 미리보기에서 저장하세요.','muted'));library.forEach((value,index)=>{const card=el('article',undefined,'guide-card');card.append(el('h3',value.title),el('p',J.MODES[value.mode]+' · '+value.wave+'R'));const actions=el('div',undefined,'journey-actions');actions.append(button('열기·편집',()=>{fillGuide(value);preview(value);status('공략을 불러왔습니다. 편집 후 코드 만들기를 누르면 변경된 내용으로 생성합니다.');}),button('코드 복사',()=>copy(J.encode(value))),button('파일 저장',()=>download(value,'stack-lab-guide.json')),button('내 목록에서 삭제',()=>{try{persistLibrary(library.filter((_,i)=>i!==index));status('내 공략 목록에서 삭제했습니다.');}catch(error){status(error.message);}}));card.append(actions);box.append(card);});}
let editorDeck=null,editingPost=null,community=null;
function editPost(post){fillGuide(post.guide,post);window.dispatchEvent(new Event('stack-lab:view-guide-write'));$('#guide-editor').scrollIntoView({block:'start'});status('게시글을 편집한 뒤 미리보기를 만들고 수정 내용 게시를 눌러 주세요.');}
function preview(value,post=null){
 if(post)editingPost=null;guideValue=J.guide(value,D,G,T);const box=$('#guide-preview');box.replaceChildren(el('h2',guideValue.title));
 if(post)box.append(el('p',post.nickname+' · '+new Date(post.createdAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+(post.mine?' · 내가 올린 글':''),'community-meta'));
 box.append(el('p',J.MODES[guideValue.mode]+' · 목표 '+guideValue.wave+'R · '+(guideValue.deck.partnerEnabled?'저장 파트너 포함':'내 진영 덱')));const units=el('div',undefined,'journey-preview');unitPreview(guideValue.deck,units);box.append(units);
 for(const [title,key]of [['운영 순서','operation'],['필수 조건','requirements'],['대체 유닛','alternatives']])box.append(el('h3',title),el('pre',guideValue[key]||'작성된 내용이 없습니다.'));
 const actions=el('div',undefined,'journey-actions');actions.append(button('내 공략 목록에 저장',()=>{try{const code=J.encode(guideValue);if(library.some(v=>J.encode(v)===code)){status('이미 저장한 공략입니다.');return;}persistLibrary([guideValue,...library]);status('내 공략 목록에 저장했습니다.');}catch(error){status(error.message);}}),button('공략 코드 복사',()=>copy(J.encode(guideValue))),button('공유 링크 복사',()=>{if(post){copy(location.origin+'/decks/?post='+post.id);return;}const code=J.encode(guideValue);if(code.length>24000){status('링크로 공유하기에는 덱이 큽니다. 공략 코드 또는 파일로 공유하세요.');return;}copy(location.origin+'/decks/#code='+code);}),button('공략 파일 저장',()=>download(guideValue,'stack-lab-guide.json')),button('배치 JSON 다운로드',()=>download(guideValue.deck,'coop-lab-board.json')));
 if(!post)actions.prepend(button('내용 다시 편집',()=>{$('#guide-editor').open=true;$('#guide-title').focus();}));
 box.append(actions,el('p','공략은 작성자의 설명이며 클리어 검증 기록은 아닙니다. 배치 JSON을 내려받고 배치·세팅의 JSON 가져오기에서 불러와 검증할 수 있습니다.','muted'),link('배치·세팅에서 검증하기','/lab/'));
 if(post)box.append(community.management(post,editPost));else if(community)box.append(community.publishing(guideValue,editingPost));
 box.hidden=false;$('#guide-code').value=J.encode(guideValue);
}
function fillGuide(value,post=null){editingPost=post;editorDeck=structuredClone(value.deck);for(const [id,key]of [['guide-title','title'],['guide-operation','operation'],['guide-requirements','requirements'],['guide-alternatives','alternatives'],['guide-mode','mode'],['guide-wave','wave']])$('#'+id).value=value[key];$('#guide-wave').max=T.lastWave(value.mode);$('#guide-deck-source').textContent='작성 덱: 가져온 공략의 덱 (현재 저장 덱과 별도)';$('#guide-form button[type=submit]').textContent=post?'수정 미리보기 만들기':'게시글 미리보기 만들기';if($('#guide-editor')){$('#guide-editor').open=true;$('#guide-title').focus({preventScroll:true});}}
function decks(){
 $('#journey-description').textContent='다른 사람들이 올린 덱 공략을 읽고, 내 덱의 운영 순서·필수 조건·대체 유닛도 게시판에 공유하세요.';
 community=CoopGuideBoard.mount({host,name,unitImage:slug=>'/assets/units/'+D.DEMON_BY_SLUG.get(slug)?.img+'.webp',renderPost:post=>{preview(post.guide,post);$('#guide-editor').open=false;$('#guide-preview').scrollIntoView({block:'start'});status('게시된 공략을 열었습니다.');},write:()=>{editingPost=null;$('#guide-editor').open=true;$('#guide-form button[type=submit]').textContent='게시글 미리보기 만들기';$('#guide-title').focus();},onDeleted:()=>{$('#guide-preview').hidden=true;editingPost=null;status('게시판에서 삭제했습니다. 내 공략 목록은 유지됩니다.');}});
 const savedSection=savedPanel();const form=panel('새 공략 작성');form.innerHTML+='<form id="guide-form"><div class="journey-fields"><label>공략 제목<input id="guide-title" maxlength="100" required placeholder="예: 심연 보스 구간 운영 메모"></label><label>난이도<select id="guide-mode"></select></label><label>목표 라운드<input id="guide-wave" type="number" min="1" max="100" value="100" required></label></div><p id="guide-deck-source" class="muted">작성 덱: 현재 저장 덱</p><p class="muted">공략의 난이도·목표 라운드는 공유할 배치의 전투 조건에도 적용합니다. 내 저장 덱은 유지됩니다.</p><label>운영 순서<textarea id="guide-operation" maxlength="4000" placeholder="소환 순서, 해방 시점, 스택 운영을 적어 주세요."></textarea></label><label>필수 조건<textarea id="guide-requirements" maxlength="2000" placeholder="레벨·해방·보석·제단·파트너 조건을 적어 주세요."></textarea></label><label>대체 유닛<textarea id="guide-alternatives" maxlength="2000" placeholder="무엇을 누구로 바꾸는지, 바꾼 뒤 확인할 점을 적어 주세요."></textarea></label><div class="journey-actions"><button type="submit" class="journey-primary">게시글 미리보기 만들기</button><button type="button" id="guide-use-saved">현재 저장 덱으로 작성</button></div></form>';host.append(form);options($('#guide-mode'),Object.entries(J.MODES));const syncWave=()=>{$('#guide-wave').max=T.lastWave($('#guide-mode').value);$('#guide-wave').value=Math.min(Number($('#guide-wave').value)||100,T.lastWave($('#guide-mode').value));};$('#guide-mode').onchange=syncWave;syncWave();
 $('#guide-form').onsubmit=event=>{event.preventDefault();try{const source=editorDeck||saved;if(!source)throw Error('먼저 덱을 저장하거나 공략 코드를 가져오세요.');const deck=structuredClone(source);deck.mode=$('#guide-mode').value;deck.target=T.waveTarget(deck.mode,Number($('#guide-wave').value)).id;preview({format:'stack-lab-guide',version:1,title:$('#guide-title').value,mode:$('#guide-mode').value,wave:Number($('#guide-wave').value),operation:$('#guide-operation').value,requirements:$('#guide-requirements').value,alternatives:$('#guide-alternatives').value,deck});$('#guide-editor').open=false;$('#guide-preview').scrollIntoView({block:'start'});status('미리보기가 준비되었습니다. 닉네임을 입력하고 게시판에 올리기를 누르세요. 코드·파일로도 공유할 수 있습니다.');}catch(error){status(error.message);}};
 $('#guide-use-saved').onclick=()=>{editorDeck=null;editingPost=null;$('#guide-form button[type=submit]').textContent='게시글 미리보기 만들기';load();$('#guide-deck-source').textContent='작성 덱: 현재 저장 덱';status(saved?'현재 저장 덱으로 작성합니다.':'저장 덱이 없습니다.');};
 const imports=panel('공략 코드·파일 가져오기');imports.innerHTML+='<label>공략 코드<textarea id="guide-code" spellcheck="false" placeholder="SLG1.로 시작하는 공략 코드 또는 공유 링크를 붙여넣으세요."></textarea></label><div class="journey-actions"><button id="guide-import" type="button">코드 미리보기</button><label>공략 JSON 파일<input id="guide-file" type="file" accept=".json,application/json"></label></div><p class="muted">가져오기는 미리보기만 엽니다. 현재 배치와 공략 목록을 자동으로 덮어쓰지 않습니다.</p>';host.append(imports);$('#guide-import').onclick=()=>{try{let code=$('#guide-code').value.trim();if(/^https?:\/\//.test(code))code=new URLSearchParams(new URL(code).hash.slice(1)).get('code')||'';const value=J.guide(J.decode(code),D,G,T);fillGuide(value);preview(value);status('공략을 미리보기로 불러왔습니다.');}catch(error){status(error.message);}};
 $('#guide-file').onchange=async event=>{const file=event.target.files[0];if(!file)return;try{if(file.size>2000000)throw Error('파일은 2MB 이하로 선택하세요.');const value=J.guide(J.parse(await file.text()),D,G,T);fillGuide(value);preview(value);status('공략 파일을 미리보기로 불러왔습니다.');}catch(error){status(error.message);}finally{event.target.value='';}};
 const editor=el('details',undefined,'panel guide-editor');editor.id='guide-editor';editor.append(el('summary','공략 작성 · 코드·파일 가져오기'),savedSection,form,imports);host.append(editor);
 const box=panel('공략 미리보기');box.id='guide-preview';box.hidden=true;host.append(box);const list=panel('내 공략 목록'),listBody=el('div');listBody.id='guide-library';list.append(el('p','이 브라우저에 최대 30개 보관합니다. 다른 기기에서도 사용하려면 코드 또는 파일로 보관하세요.','muted'),listBody);host.append(list);readLibrary();renderLibrary();load();if(saved&&J.MODES[saved.mode])$('#guide-mode').value=saved.mode;syncWave();
 function hash(){const code=new URLSearchParams(location.hash.slice(1)).get('code');if(!code)return;try{const value=J.guide(J.decode(code),D,G,T);fillGuide(value);preview(value);status('공유 링크의 공략을 불러왔습니다.');}catch(error){status(error.message);}}hash();window.addEventListener('hashchange',hash);const postId=new URL(location.href).searchParams.get('post');if(postId&&!location.hash)community.open(postId);
}
window.addEventListener('storage',event=>{if(event.key===J.BOARD_KEY||event.key===null){cancel();resultUpdate?.();status('다른 화면에서 저장 덱이 변경되었습니다. 저장 덱 다시 불러오기를 눌러 갱신하세요.');if($('#journey-start'))$('#journey-start').disabled=true;}});
fetch('/ko.json'+(version?'?v='+version:'')).then(response=>{if(!response.ok)throw Error();return response.json();}).catch(()=>({})).then(value=>{dict=value;if(screen==='guide')roadmapPage();else if(screen==='decks')decks();else research();}).catch(error=>status('콘텐츠를 불러오지 못했습니다: '+error.message));
document.addEventListener('change',()=>resultUpdate?.());
window.addEventListener('stack-lab:deck-changed',()=>{if(!['growth','diagnosis'].includes(screen))return;cancel();load(true);resultUpdate?.();status('저장 덱이 변경되었습니다. 최신 조건으로 다시 분석하세요.');});
window.addEventListener('stack-lab:analysis-result',({detail})=>{if(detail.tool!==screen||!detail.result?.rows)return;cancel();detail.result.experience={...detail.result.experience,signature:conditionSignature()};renderResults(detail.result);status('원클릭 분석 결과 · 다시 계산하지 않고 같은 스냅샷의 상세를 표시합니다.');});
})();
