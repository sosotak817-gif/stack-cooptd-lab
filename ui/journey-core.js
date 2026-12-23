(function(root){'use strict';
const MODES={hard:'어려움',hell:'지옥',abyss:'심연',deepsea:'심해'},BOARD_KEY='coop-lab-board-v2',GUIDES_KEY='stack-lab-deck-guides-v1';
function parse(text){if(typeof text!=='string'||text.length>2000000)throw Error('입력은 2MB 이하만 지원합니다.');return JSON.parse(text,(key,value)=>{if(['__proto__','prototype','constructor'].includes(key))throw Error('지원하지 않는 데이터 키입니다.');return value;});}
function validateDeck(state,D,G,T){
 if(!state||state.version!==2||!Array.isArray(state.cells)||!state.cells.length||state.cells.length>70||!T.TARGET_BY_ID.has(state.target)||!['normal',...Object.keys(MODES)].includes(state.mode))throw Error('배치 화면에서 저장한 유효한 덱이 필요합니다.');
 const used=new Set;for(const c of state.cells){if(!c||typeof c!=='object')throw Error('덱의 배치 형식을 확인하세요.');const key=c.row+':'+c.col;if(!Number.isInteger(c.row)||!Number.isInteger(c.col)||!G.buildable(c.row,c.col)||!D.DEMON_BY_SLUG.has(c.slug)||used.has(key))throw Error('덱의 유닛·배치 위치를 확인하세요.');used.add(key);}
 if(state.marks!==undefined){if(!Array.isArray(state.marks)||state.marks.length>40)throw Error('장판 형식을 확인하세요.');const marks=new Set;for(const mark of state.marks){if(!mark||!Number.isInteger(mark.row)||!Number.isInteger(mark.col)||!G.buildable(mark.row,mark.col)||marks.has(mark.row+':'+mark.col)||mark.storms!==undefined&&(!Number.isInteger(mark.storms)||mark.storms<0||mark.storms>4))throw Error('장판 위치와 중첩을 확인하세요.');if(mark.contract&&(!Number.isInteger(mark.contract.row)||!Number.isInteger(mark.contract.col)||!G.buildable(mark.contract.row,mark.contract.col)||(mark.contract.row>5)!==(mark.row>5)))throw Error('계약 장판 위치를 확인하세요.');marks.add(mark.row+':'+mark.col);}}
 for(const side of ['you','partner']){const p=state[side];if(!p||!p.perDemon||Array.isArray(p.perDemon))throw Error('양쪽 진영 세팅이 필요합니다.');for(const [slug,own]of Object.entries(p.perDemon)){if(!D.DEMON_BY_SLUG.has(slug)||!own||typeof own!=='object')throw Error('유닛 세팅을 확인하세요.');for(const key of ['level','lib','skinLevels'])if(own[key]!==undefined&&(!Number.isFinite(own[key])||own[key]<0||own[key]>(key==='lib'?20:key==='skinLevels'?2:D.maxLevelFor(slug))))throw Error('유닛 성장 범위를 확인하세요.');if(own.gems!==undefined&&(!Array.isArray(own.gems)||own.gems.length>3||own.gems.some(g=>!g||(g.id!==D.EMPTY_GEM_ID&&!D.GEM_BY_ID.has(g.id))||!D.GRADES.includes(g.grade))))throw Error('보석 세팅을 확인하세요.');}}
 if(!state.cells.some(c=>c.row>5))throw Error('내 진영에 유닛을 먼저 배치하세요.');return state;
}
function describeChange(before,after,kind,E,D){
 const changes=[];let slug=null;
 for(const id of new Set(before.cells.filter(c=>c.row>5).map(c=>c.slug))){const a=before.you.perDemon[id]||{},b=after.you.perDemon[id]||{};
  for(const field of ['level','lib'])if(a[field]!==b[field]){slug=id;const from=field==='lib'?E.effectiveLib(before.you,id):a.level??before.you.levelSupreme??1,to=field==='lib'?E.effectiveLib(after.you,id):b.level;changes.push({type:field,from,to,amount:to-from});}
  for(let slot=0;slot<3;slot++){const from=a.gems?.[slot]?.id?a.gems[slot]:null,to=b.gems?.[slot]?.id?b.gems[slot]:null;if(from?.id!==to?.id||from?.grade!==to?.grade){slug=id;changes.push({type:'gem',slot,from,to});}}
 }
 const stackFields={claraStacks:'clara',ivyStacks:'ivy',omenSouls:'omen',spaceStacks:'space-solider',mouseStacks:'surprise-mouse',catStacks:'master-cat'};
 if(kind==='stack')for(const [field,id]of Object.entries(stackFields))if(before.you[field]!==after.you[field]){slug=id;const from=Number(before.you[field])||0,to=after.you[field];changes.push({type:'stack',field,from,to,amount:to-from});}
 if(kind==='unit'){const index=before.cells.findIndex((c,i)=>c.slug!==after.cells[i]?.slug);if(index>=0){slug=after.cells[index].slug;changes.push({type:'unit',from:before.cells[index].slug,to:slug});}}
 return{slug,changes};
}
// Normal slots are interchangeable. The special slot stays distinct.
function gemComposition(gems,lib){
 const key=gem=>gem?.id?[gem.id,gem.grade]:null;
 const normal=[key(gems?.[0]),key(gems?.[2])];
 if(lib>=20)normal.sort();
 return JSON.stringify([key(gems?.[1]),normal]);
}
function candidates(input,E,D,{replacement=null,stacks=true,milestones=true,recommendations=root.CoopDealerRecommendations}={}){
 const output=[],seen=new Set,seenGemCompositions=new Set,original=JSON.stringify(input),add=(kind,label,detail,change)=>{const state=structuredClone(input);change(state);const key=JSON.stringify(state);if(key!==original&&!seen.has(key)){const change=describeChange(input,state,kind,E,D);
 if(kind==='gem'){
  if(!change.slug)return;
  const lib=E.effectiveLib(input.you,change.slug);
  const before=gemComposition(input.you.perDemon[change.slug]?.gems,lib);
  const after=gemComposition(state.you.perDemon[change.slug]?.gems,lib);
  const compositionKey=JSON.stringify([change.slug,after]);
  if(before===after||seenGemCompositions.has(compositionKey))return;
  seenGemCompositions.add(compositionKey);
 }
 seen.add(key);output.push({kind,label,detail,...change,state});}};
 for(const slug of new Set(input.cells.filter(c=>c.row>5).map(c=>c.slug))){
  const own=input.you.perDemon[slug]||{},level=own.level??input.you.levelSupreme??1,lib=E.effectiveLib(input.you,slug),name=D.DEMON_BY_SLUG.get(slug).name,unlocked=[3,10,20].filter(n=>lib>=n).length;
  if(level<D.maxLevelFor(slug))add('level',name,`레벨 ${level} → ${level+1}`,s=>s.you.perDemon[slug]={...own,level:level+1});
  if(milestones&&level<D.maxLevelFor(slug)){const currentCap=E.effectiveLib({...input.you,perDemon:{...input.you.perDemon,[slug]:{...own,lib:20}}},slug);let goal=D.maxLevelFor(slug);for(let next=level+1;next<=goal;next++){const cap=E.effectiveLib({...input.you,perDemon:{...input.you.perDemon,[slug]:{...own,level:next,lib:20}}},slug);if(cap>currentCap){goal=next;break;}}if(goal>level+1)add('level',name,`다음 성장 구간 · 레벨 ${level} → ${goal}`,s=>s.you.perDemon[slug]={...own,level:goal});}
  const libCap=E.effectiveLib({...input.you,perDemon:{...input.you.perDemon,[slug]:{...own,lib:20}}},slug);
  if(!D.NO_LIBERATION.has(slug)&&lib>=0&&lib<libCap)add('lib',name,`해방 ${lib} → ${lib+1}`,s=>{s.you.perDemon[slug]={...own,lib:lib+1};if(!s.cells.some(c=>c.row>5&&c.slug===slug&&c.lib!==false&&!c.nolib)){const cell=s.cells.find(c=>c.row>5&&c.slug===slug);cell.lib=true;cell.nolib=false;}});
  if(milestones){const goal=[3,10,20].find(n=>n>lib&&n<=libCap);if(goal>lib+1)add('lib',name,`다음 보석 슬롯 · 해방 ${lib} → ${goal}`,s=>{s.you.perDemon[slug]={...own,lib:goal};if(!s.cells.some(c=>c.row>5&&c.slug===slug&&c.lib!==false&&!c.nolib)){const cell=s.cells.find(c=>c.row>5&&c.slug===slug);cell.lib=true;cell.nolib=false;}});}
  for(let i=0;i<unlocked;i++){const gem=own.gems?.[i],grade=gem?D.GRADES.indexOf(gem.grade):-1;if(gem?.id&&grade>=0&&grade<D.GRADES.length-1)add('gem',name,`보석 ${i+1}번 ${gem.grade} → ${D.GRADES[grade+1]}`,s=>{s.you.perDemon[slug]={...own,gems:structuredClone(own.gems)};s.you.perDemon[slug].gems[i].grade=D.GRADES[grade+1];});}
  const gemSets=[['기본 추천',E.recommendedGems(slug)||[]],['난이도 추천',recommendations?.modes?.[input.mode]?.rows?.find(r=>r.slug===slug)?.gems||[]]];
  for(const [source,set]of gemSets){const ordered=set.slice(0,unlocked);
   // Slots 1 and 3 both take normal gems. Keep an existing match in place.
   if(ordered[0]?.id&&ordered[2]?.id){
    const direct=Number(own.gems?.[0]?.id===ordered[0].id)+Number(own.gems?.[2]?.id===ordered[2].id);
    const swapped=Number(own.gems?.[0]?.id===ordered[2].id)+Number(own.gems?.[2]?.id===ordered[0].id);
    if(swapped>direct)[ordered[0],ordered[2]]=[ordered[2],ordered[0]];
   }
   const recommended=ordered.map((g,i)=>({...g,grade:own.gems?.[i]?.id?own.gems[i].grade:'S'}));if(!recommended.length)continue;const combined=structuredClone(own.gems||[]);recommended.forEach((g,i)=>combined[i]=g);
   add('gem',name,source+' 보석 조합 · 기존 슬롯 등급 유지 / 빈 슬롯 S 가정',s=>s.you.perDemon[slug]={...own,gems:combined});
   for(const [slot,gem]of recommended.entries()){if((own.gems||[]).some((g,i)=>i!==slot&&g?.id===gem.id))continue;const gems=structuredClone(own.gems||[]);while(gems.length<=slot)gems.push({id:'',grade:'S'});gems[slot]=gem;add('gem',name,source+` · ${slot+1}번 슬롯만 교체`,s=>s.you.perDemon[slug]={...own,gems});}
  }
  const stack={clara:['claraStacks','claraInput'],ivy:['ivyStacks','ivyInput'],omen:['omenSouls'], 'space-solider':['spaceStacks'],'surprise-mouse':['mouseStacks'],'master-cat':['catStacks']}[slug];
  if(stacks&&stack&&(!stack[1]||input.you[stack[1]]==='manual')&&!(input.omenGrowth&&['omen','surprise-mouse'].includes(slug))&&!input.fullProgress){const value=Number(input.you[stack[0]])||0,increment=Math.max(100,Math.ceil(value*.1));add('stack',name,`입력 스택 ${value} → ${value+increment} (가정 비교)`,s=>s.you[stack[0]]=value+increment);}
 }
 if(replacement){const {from,to}=replacement;if(!D.SUPREME_SLUGS.has(to)||!input.cells.some(c=>c.row>5&&c.slug===from)||from===to)throw Error('교체할 유닛을 확인하세요.');add('unit',D.DEMON_BY_SLUG.get(to).name,'내 진영의 '+D.DEMON_BY_SLUG.get(from).name+' 교체 · 교체 유닛의 저장 세팅 사용',s=>{let liberated=s.cells.some(c=>c.row>5&&c.slug===to&&c.lib!==false&&!c.nolib);s.cells=s.cells.map(c=>{if(c.row<5||c.slug!==from)return c;const active=!liberated&&c.lib!==false&&!c.nolib&&!D.NO_LIBERATION.has(to);if(active)liberated=true;return{...c,slug:to,lib:active,nolib:!active};});});}
 return output;
}
function rank(rows,baseline){return rows.map(row=>({...row,delta:row.actual-baseline,gain:baseline>0?(row.actual/baseline-1)*100:null})).sort((a,b)=>b.delta-a.delta);}
function changeKey(row){if(!row||typeof row.kind!=='string'||typeof row.slug!=='string'||!Array.isArray(row.changes))throw Error('성장 후보 형식을 확인하세요.');return JSON.stringify([row.kind,row.slug,row.changes]);}
function budgetGroup(row){return ['level','lib','gem'].includes(row?.kind)&&row?.slug?row.kind+':'+row.slug:null;}
function applyGoals(state,rows,D=root.CoopData){
 if(!state||!Array.isArray(rows)||!rows.length)throw Error('적용할 성장 계획을 확인하세요.');const next=structuredClone(state);
 for(const row of rows){if(!Array.isArray(row?.changes)||!row.changes.length)throw Error('목표 변경 정보가 없습니다.');
  for(const change of row.changes){const own=next.you.perDemon[row.slug]||{};
   if(change.type==='level'||change.type==='lib'){next.you.perDemon[row.slug]={...own,[change.type]:change.to};if(change.type==='lib'&&!next.cells.some(c=>c.row>5&&c.slug===row.slug&&c.lib!==false&&!c.nolib)){const cell=next.cells.find(c=>c.row>5&&c.slug===row.slug);if(cell){cell.lib=true;cell.nolib=false;}}}
   else if(change.type==='gem'){const gems=structuredClone(own.gems||[]);while(gems.length<=change.slot)gems.push({id:'',grade:'S'});gems[change.slot]=structuredClone(change.to||{id:'',grade:'S'});next.you.perDemon[row.slug]={...own,gems};}
   else if(change.type==='stack'){if(!['claraStacks','ivyStacks','omenSouls','spaceStacks','mouseStacks','catStacks'].includes(change.field))throw Error('지원하지 않는 스택입니다.');next.you[change.field]=change.to;}
   else if(change.type==='unit'){let liberated=next.cells.some(c=>c.row>5&&c.slug===change.to&&c.lib!==false&&!c.nolib);next.cells=next.cells.map(c=>{if(c.row<5||c.slug!==change.from)return c;const active=!liberated&&c.lib!==false&&!c.nolib&&!D.NO_LIBERATION.has(change.to);if(active)liberated=true;return{...c,slug:change.to,lib:active,nolib:!active};});}
   else throw Error('지원하지 않는 성장 목표입니다.');
  }
 }
 return next;
}
function budgetPlans(entries,budget,{beamWidth=2400,maxPlans=32}={}){
 if(!Array.isArray(entries)||!entries.length||!Number.isInteger(budget)||budget<1||budget>999999999||!Number.isInteger(beamWidth)||beamWidth<1||!Number.isInteger(maxPlans)||maxPlans<1)throw Error('예산과 비용 후보를 확인하세요.');
 const groups=new Map,keys=new Set;
 for(const entry of entries){const group=budgetGroup(entry?.row),key=changeKey(entry?.row),cost=Number(entry?.cost),estimate=Number(entry?.estimate);if(!group||!Number.isInteger(cost)||cost<1||cost>999999999||!Number.isFinite(estimate)||estimate<=0||keys.has(key))throw Error('예산 후보의 비용과 상승량을 확인하세요.');keys.add(key);if(!groups.has(group))groups.set(group,[]);groups.get(group).push({...entry,key,group,cost,estimate});}
 let beam=[{cost:0,score:0,entries:[],key:''}];
 for(const choices of groups.values()){
  const expanded=[];for(const plan of beam){expanded.push(plan);for(const entry of choices)if(plan.cost+entry.cost<=budget){const entries=[...plan.entries,entry],key=entries.map(item=>item.key).sort().join('|');expanded.push({cost:plan.cost+entry.cost,score:plan.score+entry.estimate,entries,key});}}
  expanded.sort((a,b)=>b.score-a.score||a.cost-b.cost||a.key.localeCompare(b.key));const unique=[],seen=new Set;for(const plan of expanded)if(!seen.has(plan.key)){seen.add(plan.key);unique.push(plan);if(unique.length>=beamWidth)break;}beam=unique;
 }
 return beam.filter(plan=>plan.entries.length).sort((a,b)=>b.score-a.score||a.cost-b.cost||a.key.localeCompare(b.key)).slice(0,maxPlans);
}
// Board actual DPS and per-unit theoretical contributions are different metrics.
function comparisonEvidence(input,before,after,slug){
 const own=result=>(result.units||[]).filter(unit=>unit.row>5&&unit.slug===slug),summary=result=>{const units=own(result);return{count:units.length,theory:units.reduce((sum,unit)=>sum+(Number.isFinite(unit.dps)?unit.dps:0),0),growth:units[0]?.stats?{level:units[0].stats.level,lib:units[0].stats.lib}:null};};
 return{scope:'whole-deck-actual',mode:input.mode,target:input.target,partnerEnabled:!!input.partnerEnabled,fullProgress:!!input.fullProgress,omenGrowth:!!input.omenGrowth,pressureContext:!!input.pressureContext,unit:slug?{slug,scope:'own-side-board-theory',before:summary(before),after:summary(after)}:null};
}
function diagnosisSummary(report,wave){const target=report.rows.find(r=>r.wave===wave),failure=report.rows.find(r=>r.cause&&r.wave<=wave),row=failure||target;if(!row?.reached)throw Error('목표 라운드 기록이 없습니다.');return{targetWave:wave,row,reachedTarget:!!target?.reached,passed:!failure&&!!target?.pass,shortfall:Number.isFinite(row.required)&&Number.isFinite(row.damage)?Math.max(0,row.required-row.damage):null,firstRisk:failure?.wave??null,lives:report.lives};}
function guide(value,D,G,T){
 if(!value||value.format!=='stack-lab-guide'||value.version!==1)throw Error('지원하지 않는 공략 코드입니다.');
 const text=(key,max,required=false)=>{const valueText=value[key];if(typeof valueText!=='string'||valueText.length>max||required&&!valueText.trim())throw Error('공략 제목·메모 길이를 확인하세요.');return valueText.trim();};
 return{format:'stack-lab-guide',version:1,title:text('title',100,true),operation:text('operation',4000),requirements:text('requirements',2000),alternatives:text('alternatives',2000),mode:Object.hasOwn(MODES,value.mode)?value.mode:(()=>{throw Error('공략 난이도를 확인하세요.');})(),wave:Number.isInteger(value.wave)&&value.wave>=1&&value.wave<=T.lastWave(value.mode)?value.wave:(()=>{throw Error('목표 라운드를 확인하세요.');})(),deck:structuredClone(validateDeck(value.deck,D,G,T))};
}
function encode(value){const bytes=new TextEncoder().encode(JSON.stringify(value));let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);return 'SLG1.'+btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');}
function decode(code){if(typeof code!=='string'||!code.startsWith('SLG1.')||code.length>2700000||!/^[\w-]+$/.test(code.slice(5)))throw Error('공략 코드를 확인하세요.');try{const binary=atob(code.slice(5).replaceAll('-','+').replaceAll('_','/'));return parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(binary,c=>c.charCodeAt(0))));}catch(error){throw Error('공략 코드를 읽지 못했습니다: '+error.message);}}
// Route planning uses independent resource dimensions. No currency exchange rate is assumed.
// Community reference tables: apsalman.github.io (level costs), bonodai.github.io/liberation-calculator (pity),
// meowdb.com/db/coop-td/liberation (rates). Only level-up silver is included; liberation fees are not verified.
const ROAD_LEVEL_STONES=[0,0,30,100,230,440,760,1220,1840,2640,3640,4870,6370,8170,10300,12790,15670,18970,22720,26950,31690,36970];
const ROAD_LEVEL_SILVER=[0,0,1000,3000,7000,13000,23000,37000,57000,83000,117000,159000,211000,273000,345000,431000,531000,651000,791000,951000,1131000,1331000];
const ROAD_RATES=[.5,.4,.3,.2,.15,.15,.1,.1,.05,.05,1,.4,.3,.2,.15,.15,.1,.1,.05,.05];
function roadExpected(rate){let survive=1,total=0;for(let n=0;n<10000&&survive>1e-11;n++){total+=survive;survive*=1-Math.min(1,rate+Math.min(n,5)*.01);}return total;}
function roadCost(fromLevel,toLevel,fromLib,toLib){const a=Math.max(1,Math.min(21,fromLevel)),b=Math.max(a,Math.min(21,toLevel));let liberation=0;if(fromLib<0&&toLib>=0)liberation+=300;for(let n=Math.max(0,fromLib);n<toLib;n++)liberation+=n===10?500:roadExpected(ROAD_RATES[n])*(n<10?30:50);return{stones:ROAD_LEVEL_STONES[b]-ROAD_LEVEL_STONES[a],silver:ROAD_LEVEL_SILVER[b]-ROAD_LEVEL_SILVER[a],liberation,gemCount:0};}
const ROAD_SUPPORT=new Set(['ice-knight','witch-doctor','ancient-blue-dragon','latest-helicopter-machine','surprise-mouse','kaiser','master-cat']);
const roadCap=(state,E,slug,level)=>E.effectiveLib({...state.you,perDemon:{...state.you.perDemon,[slug]:{...state.you.perDemon[slug],level,lib:20}}},slug);
function roadSpecs(state,E,D,slug){const own=state.you.perDemon[slug]||{},level=own.level??state.you.levelSupreme??1,placed=state.cells.filter(c=>c.row>5&&c.slug===slug),active=placed.some(c=>c.lib!==false&&!c.nolib),lib=active?E.effectiveLib(state.you,slug):-1,stored=E.effectiveLib(state.you,slug),paidLib=active||stored>0?stored:-1,out=[];const max=D.maxLevelFor(slug);
 for(let l=level;l<=max;l++){const cap=roadCap(state,E,slug,l);for(let n=lib;n<=Math.max(lib,cap);n++){if(n===lib&&l===level)continue;if(n>=0&&paidLib>n)continue;if(n>cap&&n!==lib)continue;if(n>=0&&(!D.LIBERATION_DATA[slug]||D.NO_LIBERATION.has(slug)))continue;const cost=roadCost(level,l,Math.min(paidLib,n),n);out.push({slug,level:l,lib:n,fromLevel:level,fromLib:lib,cost});}}
 return out;}
function roadApplySpec(input,spec){const state=structuredClone(input),slug=spec.slug,own=state.you.perDemon[slug]||{};state.you.perDemon[slug]={...own,level:spec.level,lib:spec.lib>=0?spec.lib:own.lib??0};if(spec.lib<0)for(const c of state.cells)if(c.row>5&&c.slug===slug){c.lib=false;c.nolib=true;}if(spec.lib>=0&&!state.cells.some(c=>c.row>5&&c.slug===slug&&c.lib!==false&&!c.nolib)){const cell=state.cells.find(c=>c.row>5&&c.slug===slug);if(cell){cell.lib=true;cell.nolib=false;}}return state;}
function roadPlan(input,spec){const state=roadApplySpec(input,spec);return {kind:'training',slugs:[spec.slug],changes:[{slug:spec.slug,fromLevel:spec.fromLevel,toLevel:spec.level,fromLib:spec.fromLib,toLib:spec.lib}],cost:{...spec.cost,...roadGemCost(input,state)},state};}
function roadProxy(D,spec){const demon=D.DEMON_BY_SLUG.get(spec.slug),levels=(demon.att+(spec.level-1)*demon.lvlatt)/Math.max(1,demon.att+(spec.fromLevel-1)*demon.lvlatt),lib=(100+D.liberationAtk(spec.slug,spec.lib))/(100+D.liberationAtk(spec.slug,spec.fromLib));const upgrades=[1,3,6,10,11,16,20].filter(n=>spec.fromLib<n&&spec.lib>=n).length;return levels*lib*(1+upgrades*.17)*(ROAD_SUPPORT.has(spec.slug)?1+upgrades*.12:1);}
const roadAffordable=(cost,budget={})=>['stones','liberation','silver','gemCount'].every(k=>budget[k]===undefined||budget[k]===null||Math.ceil(cost[k]||0)<=budget[k]);
function roadSample(input,E,D,slug){const all=roadSpecs(input,E,D,slug),grid=all.filter(s=>roadAffordable(s.cost,input.roadBudget)),picked=[],seen=new Set,add=s=>{if(s&&!seen.has(s.level+':'+s.lib)){seen.add(s.level+':'+s.lib);picked.push(s);}};if(!grid.length)return{grid:all,picked};
 // All legal pairs enter the grid; only representative cost/skill bands are simulated to cap mobile time.
 // Include non-unlock values, cheap single actions, and joint level/lib (not just milestone caps).
 const ratio=s=>roadProxy(D,s),needs=s=>s.cost.stones/36970+s.cost.liberation/5590;
 const profitable=grid.filter(s=>ratio(s)>1).sort((a,b)=>(ratio(b)-1)/Math.max(.004,needs(b))-(ratio(a)-1)/Math.max(.004,needs(a))||needs(a)-needs(b));add(profitable[0]);
 for(const limit of [.07,.20,.40,.75,1.2,2])add(grid.filter(s=>needs(s)<=limit).sort((a,b)=>ratio(b)-ratio(a)||needs(a)-needs(b))[0]);
 const current=grid[0],joint=grid.filter(s=>s.level>current.fromLevel&&s.lib>current.fromLib&&s.lib>0&&![1,3,6,10,11,16,20].includes(s.lib));add(joint.sort((a,b)=>(ratio(b)-1)/Math.max(.025,needs(b))-(ratio(a)-1)/Math.max(.025,needs(a)))[0]);
 return{grid:all,picked};}
function roadGemCost(input,state){const before=new Map,after=new Map,key=g=>g.id+':'+g.grade;function usage(s,map){for(const c of s.cells.filter(c=>c.row>5)){const own=s.you.perDemon[c.slug];let lib=c.nolib||c.lib===false?-1:own?.lib??0;for(const [i,g]of (own?.gems||[]).entries())if(g.id&&lib>=[3,10,20][i])map.set(key(g),(map.get(key(g))||0)+1);}}usage(input,before);usage(state,after);const stock=new Map((input.inventory?.you||[]).map(g=>[key(g),Number(g.count)||0]));let count=0,missing=0;for(const [k,n]of after){count+=Math.max(0,n-(before.get(k)||0));missing+=Math.max(0,n-Math.max(before.get(k)||0,stock.get(k)||0));}return{gemCount:count,gemMissing:missing};}
function roadCandidates(input,E,D,G,seedRows=[]){const slugs=[...new Set(input.cells.filter(c=>c.row>5&&D.SUPREME_SLUGS.has(c.slug)).map(c=>c.slug))],seed=new Map;for(const r of seedRows)if(r.kind==='level'||r.kind==='lib')seed.set(r.slug,Math.max(seed.get(r.slug)||0,Number(r.delta)||0));slugs.sort((a,b)=>(seed.get(b)||0)-(seed.get(a)||0)||Number(ROAD_SUPPORT.has(b))-Number(ROAD_SUPPORT.has(a))||a.localeCompare(b));const sampled=slugs.map(s=>roadSample(input,E,D,s)),plans=[],seen=new Set;let legal=sampled.reduce((sum,s)=>sum+s.grid.length,0);const add=p=>{if(!p||!roadAffordable(p.cost,input.roadBudget))return;const key=JSON.stringify([p.kind,p.changes,p.state.cells]);if(!seen.has(key)){seen.add(key);p.key=key;plans.push(p);}};
 // Round-robin leaves room for supports, even when their direct DPS is near zero.
 for(let i=0;i<sampled.length;i++)if(sampled[i].picked.length){const p=sampled[i].picked;add(roadPlan(input,p[Math.min(1,p.length-1)]));}
 for(let band of [0,2,3,4,5,6,7])for(let i=0;i<Math.min(sampled.length,4);i++){const p=sampled[i].picked[band];if(p)add(roadPlan(input,p));}
 const missing=[...D.SUPREME_SLUGS].filter(s=>!slugs.includes(s)),ranked=(root.CoopDealerRecommendations?.modes?.[input.mode]?.rows||[]).map(r=>r.slug).filter(s=>missing.includes(s));const newSlugs=[...new Set([...['ice-knight','witch-doctor'].filter(s=>missing.includes(s)),...ranked.filter(s=>!ROAD_SUPPORT.has(s)).slice(0,2),...['ivy','clara','kaiser','ancient-blue-dragon','surprise-mouse','latest-helicopter-machine'].filter(s=>missing.includes(s)),...ranked,...missing])].slice(0,10);
 const ownCells=input.cells.filter(c=>c.row>5),empty=G.tilesOf('you').filter(t=>!ownCells.some(c=>c.row===t.row&&c.col===t.col)),marks=input.marks||[];const unmarked=ownCells.filter(c=>!marks.some(m=>m.row===c.row&&m.col===c.col));const replaceable=unmarked.filter(c=>!ROAD_SUPPORT.has(c.slug)).sort((a,b)=>Number(a.lib!==false&&!a.nolib)-Number(b.lib!==false&&!b.nolib)||((seed.get(a.slug)||0)-(seed.get(b.slug)||0)));
 for(const slug of newSlugs){const own=input.you.perDemon[slug]||{},fromLevel=own.level??1,fromLib=E.effectiveLib(input.you,slug),max=D.maxLevelFor(slug),range=D.DEMON_BY_SLUG.get(slug).range;const slots=[...empty].sort((a,b)=>Math.abs(a.col-3)+Math.abs(a.row-(range>=3?7:6))-(Math.abs(b.col-3)+Math.abs(b.row-(range>=3?7:6)))||a.idx-b.idx);for(const [tier,lTarget,libTarget]of [['starter',11,3],['advanced',16,11],...(input.roadDeep?[['extended',19,16]]:[])]){const level=Math.max(fromLevel,Math.min(lTarget,max)),cap=roadCap(input,E,slug,level),lib=cap>=0&&D.LIBERATION_DATA[slug]?Math.min(cap,Math.max(libTarget,fromLib)):-1;for(const [kind,pos]of [['add',slots[0]],['replace',replaceable[0]],...(input.roadDeep?[['add',slots[1]]]:[])]){if(!pos)continue;const state=structuredClone(input),cost=roadCost(fromLevel,level,fromLib>0?Math.min(fromLib,lib):-1,lib),change={slug,fromLevel,toLevel:level,fromLib:Math.max(-1,fromLib),toLib:lib,row:pos.row,col:pos.col,fromUnit:kind==='replace'?pos.slug:null};state.you.perDemon[slug]={...own,level,lib:Math.max(0,lib)};const cell={row:pos.row,col:pos.col,slug,lib:lib>=0,nolib:lib<0};if(kind==='replace')state.cells=state.cells.map(c=>c.row===pos.row&&c.col===pos.col?cell:c);else state.cells.push(cell);add({kind,tier,slugs:[slug],changes:[change],cost:{...cost,...roadGemCost(input,state)},state});}}}
 // Compare legal owned-spare gems before recommending upgrades. Stock is a user-provided record, not a new acquisition.
 const inventory=input.inventory?.you||[],gemTools=root.CoopGemTools;
 if(gemTools&&inventory.some(g=>g.count>0)){const groups=slugs.map(slug=>({slug,copies:input.cells.filter(c=>c.row>5&&c.slug===slug).length,lib:input.cells.some(c=>c.row>5&&c.slug===slug&&c.lib!==false&&!c.nolib)?E.effectiveLib(input.you,slug):-1}));let stockCandidates=0;for(const group of groups){const own=input.you.perDemon[group.slug]||{};for(let slot=0;slot<3&&stockCandidates<10;slot++){if(group.lib<[3,10,20][slot])continue;for(const stock of [...inventory].sort((a,b)=>D.GRADES.indexOf(b.grade)-D.GRADES.indexOf(a.grade))){if(stockCandidates>=10)break;const g=D.GEM_BY_ID.get(stock.id);if(!g||!D.GRADES.includes(stock.grade)||!!g.special!==(slot===1)||stock.id==='awakening'&&group.slug!=='ivy'||own.gems?.some((x,i)=>i!==slot&&x.id===stock.id))continue;const from=own.gems?.[slot]||null;if(from?.id===stock.id&&from?.grade===stock.grade)continue;const to={id:stock.id,grade:stock.grade},row={kind:'gem',slug:group.slug,changes:[{type:'gem',slot,from,to}]},state=applyGoals(input,[row],D);if(!gemTools.validLoadout(groups,state.you.perDemon,inventory,D.GEM_BY_ID))continue;const costs=roadGemCost(input,state);if(costs.gemMissing)continue;add({kind:'gem',slugs:[group.slug],changes:[{slug:group.slug,gems:row.changes}],cost:{stones:0,silver:0,liberation:0,...costs},state,ownedGems:true});stockCandidates++;break;}}}}
 // Existing gem candidates retain explicit grades; no implicit all-SSS path.
 for(const row of seedRows.filter(r=>r.kind==='gem'&&r.delta>0).slice(0,6)){try{const state=applyGoals(input,[row],D),gemCost=roadGemCost(input,state);add({kind:'gem',slugs:[row.slug],changes:[{slug:row.slug,gems:row.changes}],cost:{stones:0,silver:0,liberation:0,...gemCost},state});}catch{}}
 return{plans,legal};}
function roadCombine(input,a,b){const overlap=a.slugs.filter(s=>b.slugs.includes(s));if(a===b||!['training','gem','add','replace'].includes(a.kind)||!['training','gem','add','replace'].includes(b.kind)||overlap.length&&!(overlap.length===1&&[a.kind,b.kind].includes('training')&&[a.kind,b.kind].includes('gem')))return null;if(['add','replace'].includes(a.kind)&&['add','replace'].includes(b.kind))return null;if(a.changes.some(c=>c.fromUnit&&b.slugs.includes(c.fromUnit))||b.changes.some(c=>c.fromUnit&&a.slugs.includes(c.fromUnit)))return null;const state=structuredClone(input);for(const p of [a,b].sort((x,y)=>Number(x.kind==='gem')-Number(y.kind==='gem'))){for(const slug of p.slugs){const own=p.state.you.perDemon[slug];if(p.kind==='gem')state.you.perDemon[slug]={...state.you.perDemon[slug],gems:structuredClone(own.gems)};else state.you.perDemon[slug]=structuredClone(own);if(p.kind==='training')state.cells=state.cells.map(c=>{if(c.row<6||c.slug!==slug)return c;return structuredClone(p.state.cells.find(x=>x.row===c.row&&x.col===c.col)||c);});}if(['add','replace'].includes(p.kind)){for(const c of p.changes.filter(c=>c.row!==undefined)){const next=p.state.cells.find(x=>x.row===c.row&&x.col===c.col);if(!next)return null;state.cells=state.cells.filter(x=>x.row!==c.row||x.col!==c.col);state.cells.push(structuredClone(next));}}}const cost={stones:a.cost.stones+b.cost.stones,silver:a.cost.silver+b.cost.silver,liberation:a.cost.liberation+b.cost.liberation,...roadGemCost(input,state)};if(!roadAffordable(cost,input.roadBudget))return null;return{kind:'combined',slugs:[...new Set([...a.slugs,...b.slugs])],changes:[...a.changes,...b.changes],cost,state,key:a.key+'+'+b.key};}
function roadGoals(people){return [.1,.3,.5,1,1.5,2,3,4,5].filter(n=>n>people+.005);}
function roadCompare(a,b,priority='stones'){const aa=a.probe,bb=b.probe;return Number(bb.passed)-Number(aa.passed)||(bb.firstRisk??101)-(aa.firstRisk??101)||((bb.lives??0)-(aa.lives??0))||((bb.reached??0)-(aa.reached??0))||((bb.damage??0)-(aa.damage??0))|| (priority==='liberation'?a.cost.liberation-b.cost.liberation:a.cost.stones-b.cost.stones)|| (priority==='liberation'?a.cost.stones-b.cost.stones:a.cost.liberation-b.cost.liberation)||a.cost.gemCount-b.cost.gemCount;}
function roadPareto(rows){return rows.filter(a=>!rows.some(b=>b!==a&&b.probe.passed&&a.probe.passed&&['stones','liberation','silver','gemCount'].every(k=>b.cost[k]<=a.cost[k])&&['stones','liberation','silver','gemCount'].some(k=>b.cost[k]<a.cost[k])));}

root.CoopJourney={roadCost,roadAffordable,roadPlan,roadSpecs,roadSample,roadCandidates,roadCombine,roadGoals,roadCompare,roadPareto,MODES,BOARD_KEY,GUIDES_KEY,parse,validateDeck,describeChange,candidates,rank,changeKey,budgetGroup,applyGoals,budgetPlans,comparisonEvidence,diagnosisSummary,guide,encode,decode};if(typeof module!=='undefined')module.exports=root.CoopJourney;
})(globalThis);
