'use strict';
const journeyVersion=new URL(self.location.href).searchParams.get('v')||'';
importScripts('/board-worker.js'+(journeyVersion?'?v='+journeyVersion:''),'/journey-core.js'+(journeyVersion?'?v='+journeyVersion:''));
const originalHandler=self.onmessage;
function continuous(input){
 const basis=CoopPresets.hasPartnerDeck(input)?'partner':input.stageBasis||'mirror',party=CoopPresets.giantInput(input,basis),{cells,marks}=CoopGemTools.active(party),target=CoopTargets.finalBossOf(input.mode),targetId='journey-continuous:'+input.mode;
 CoopTargets.registerTargets([{...target,id:targetId,pinsWave:false}]);
 const p={...CoopEggby.normalize(party.you,CoopEngine),mode:input.mode,targetId,bounties:'none',wave:input.goalWave+1,byPlayer:true},other={...CoopEggby.normalize(party.partner,CoopEngine),mode:input.mode,targetId,bounties:'none',wave:p.wave};
 if(!party.partnerEnabled)Object.assign(other,{traits:[],codexSS:0,codexSSS:0,fortuneCard:0,altar:{},otherDef:0,partnerDef:0});if(basis==='solo'&&input.stageMaxDefence===true)Object.assign(p,CoopStages.maxDefenceParams(p,CoopTargets,input.mode));p.partnerParams=other;
 const trace=CoopStages.recorder(CoopTargets,CoopGeometry,cells),run=CoopBoss.bossRun(cells,p,{marks,range:{},blackout:'auto',builds:{you:p,partner:other},gold:false,bounties:null},undefined,event=>trace.event(event));
 return CoopJourney.diagnosisSummary(CoopStages.continuousReport({run,mode:input.mode,altar:'current',T:CoopTargets,rounds:trace.rounds,basis}),input.goalWave);
}
async function budget(input,id){
 const request=input.budgetRequest,budget=Number(request?.budget),given=request?.entries;if(!Number.isInteger(budget)||budget<1||budget>999999999||!Array.isArray(given)||!given.length)throw Error('예산과 비용 후보를 확인하세요.');
 const baseline=await calculate(input),candidates=CoopJourney.candidates(input,CoopEngine,CoopData,{replacement:null,stacks:false,milestones:true}),available=new Map(candidates.map(candidate=>[CoopJourney.changeKey(candidate),candidate])),used=new Set,entries=[];
 for(const item of given){if(typeof item?.key!=='string'||used.has(item.key)||!available.has(item.key))throw Error('현재 덱과 맞지 않는 비용 후보가 있습니다. 성장 비교를 다시 실행하세요.');const candidate=available.get(item.key),cost=Number(item.cost),estimate=Number(item.estimate);if(!CoopJourney.budgetGroup(candidate)||!Number.isInteger(cost)||cost<1||cost>999999999||!Number.isFinite(estimate)||estimate<=0)throw Error('비용 후보 값을 확인하세요.');used.add(item.key);const {state,...row}=candidate;entries.push({row,cost,estimate});}
 const shortlist=CoopJourney.budgetPlans(entries,budget);
 // Reserve simulation slots for affordable single upgrades with high estimated efficiency.
 const shortlistedSingles=new Set(shortlist.filter(plan=>plan.entries.length===1).map(plan=>CoopJourney.changeKey(plan.entries[0].row)));
 const efficientSingles=entries.filter(entry=>entry.cost<=budget)
  .sort((a,b)=>b.estimate/b.cost-a.estimate/a.cost||a.cost-b.cost)
  .filter(entry=>!shortlistedSingles.has(CoopJourney.changeKey(entry.row)))
  .slice(0,12);
 for(const entry of efficientSingles)shortlist.push({cost:entry.cost,score:entry.estimate,entries:[entry]});
 if(!shortlist.length)throw Error('입력한 예산 안에 적용할 수 있는 성장 후보가 없습니다.');const evaluated=[];postMessage({id,kind:'budget-progress',done:0,total:shortlist.length});
 for(const [index,plan]of shortlist.entries()){await schedulerTurn();await new Promise(resolve=>setTimeout(resolve,0));const state=CoopJourney.applyGoals(input,plan.entries.map(entry=>entry.row),CoopData),result=await calculate(state),actual=result.actual,delta=actual-baseline.actual;evaluated.push({budget,cost:plan.cost,estimatedDelta:plan.score,actual,delta,gain:baseline.actual>0?delta/baseline.actual*100:null,rows:plan.entries.map(entry=>({...entry.row,cost:entry.cost,independentDelta:entry.estimate}))});postMessage({id,kind:'budget-progress',done:index+1,total:shortlist.length});}
 const improved=evaluated.filter(plan=>plan.delta>Math.max(1e-9,baseline.actual*1e-9));
 improved.sort((a,b)=>b.delta-a.delta||a.cost-b.cost||b.estimatedDelta-a.estimatedDelta);
 const mostEfficient=improved.reduce((best,plan)=>
  !best||plan.delta/plan.cost>best.delta/best.cost ? plan : best,null);
 const plans=improved.slice(0,3);
 const efficiencyIndex=mostEfficient ? plans.indexOf(mostEfficient) : -1;
 if(mostEfficient&&efficiencyIndex<0)plans.push(mostEfficient);
 postMessage({id,kind:'budget-result',baseline,plans,
  efficiencyIndex:mostEfficient ? plans.indexOf(mostEfficient) : -1,
  evaluated:evaluated.length,entered:entries.length,budget});
}
// Verify a capacity milestone using the same mirrored full-run rules as board-worker.personEstimate.
// A passed threshold is a tested lower bound at this scale, not a predicted exact DPS or live win rate.
function roadProbe(input,scale=1,mirror=true){const basis=mirror?'mirror':CoopPresets.hasPartnerDeck(input)?'partner':input.stageBasis||'mirror',party=CoopPresets.giantInput(input,basis),{cells,marks}=CoopGemTools.active(party),target=CoopTargets.finalBossOf(input.mode),targetId='stage-continuous:'+input.mode,goal=mirror?CoopTargets.lastWave(input.mode):input.goalWave;
 CoopTargets.registerTargets([{...target,id:targetId,pinsWave:false}]);const p={...CoopEggby.normalize(party.you,CoopEngine),mode:input.mode,targetId,bounties:'none',wave:goal+1,byPlayer:true},other={...CoopEggby.normalize(party.partner,CoopEngine),mode:input.mode,targetId,bounties:'none',wave:p.wave};if(!party.partnerEnabled)Object.assign(other,{traits:[],codexSS:0,codexSSS:0,fortuneCard:0,altar:{},otherDef:0,partnerDef:0});if(basis==='solo'&&input.stageMaxDefence===true)Object.assign(p,CoopStages.maxDefenceParams(p,CoopTargets,input.mode));p.partnerParams=other;
 const run=CoopBoss.bossRun(cells,p,{marks,range:{},blackout:'auto',builds:{you:p,partner:other},gold:false,bounties:null,...(scale!==1?{benchmarkDamageScale:scale}:{})});const final=run.waves.find(w=>w.wave===goal),last=run.waves.at(-1);return{damage:last?Object.values(last.sides||{}).reduce((sum,x)=>sum+(x.dealt||0),0):0,leftover:last?.leftover??null,passed:!run.gameOver&&!!final,firstRisk:run.gameOver?.wave??null,reached:run.waves.at(-1)?.wave??0,lives:run.lives?.left??null,remaining:final?.leftover??null,seconds:final?.killAt??null,window:final?.scheduled??null};}
async function roadmap(input,id){const J=CoopJourney;input.roadBudget=Object.fromEntries(Object.entries(input.roadBudget||{}).filter(([k,v])=>['stones','liberation','silver','gemCount'].includes(k)&&Number.isSafeInteger(v)&&v>=0));const people=Number.isFinite(input.roadPeople)?Math.max(0,input.roadPeople):0,{plans,legal}=J.roadCandidates(input,CoopEngine,CoopData,CoopGeometry,Array.isArray(input.roadSeeds)?input.roadSeeds:[]),started=performance.now(),rows=[],failures=[];let evaluated=0,goals=J.roadGoals(people),goal=goals[0]??Math.ceil(people+1),scale=1/goal;
 const limit=input.roadDeep?36:18,deadline=input.roadDeep?150000:85000;let startProbe=roadProbe(input,scale);while(startProbe.passed&&goals.length>1&&performance.now()-started<15000){goals=goals.slice(1);goal=goals[0];scale=1/goal;startProbe=roadProbe(input,scale);}const baseline=roadProbe(input,1,false);
 const train=plans.filter(p=>p.kind==='training'),newPlans=plans.filter(p=>p.kind==='add'||p.kind==='replace'),gems=plans.filter(p=>p.kind==='gem'),shortlist=[],keys=new Set;
 const queue=p=>{if(p&&!keys.has(p.key)){keys.add(p.key);shortlist.push(p);}};
 // Include alternative units even in low-budget quick passes, and do not favor gems by display order.
 for(let i=0;i<Math.min(8,train.length);i++)queue(train[i]);
 const adds=newPlans.filter(p=>p.kind==='add'&&p.tier==='starter'),replaces=newPlans.filter(p=>p.kind==='replace'&&p.tier==='starter');for(let i=0;i<3;i++){queue(adds[i]);if(i<2)queue(replaces[i]);}const advanced=newPlans.filter(p=>p.kind==='add'&&p.tier==='advanced');queue(advanced.find(p=>p.slugs[0]===adds[2]?.slugs[0])||advanced[0]);queue(gems.find(p=>p.ownedGems)||gems[0]);
 for(let i=8;i<train.length;i++)queue(train[i]);for(const p of newPlans)queue(p);for(const p of gems)queue(p);
 const run=async(plan)=>{await schedulerTurn();await new Promise(resolve=>setTimeout(resolve,0));try{J.validateDeck(plan.state,CoopData,CoopGeometry,CoopTargets);const probe=roadProbe(plan.state,scale),{state,...meta}=plan;rows.push({...meta,probe,verifiedGoals:probe.passed?[goal]:[]});}catch(e){failures.push({kind:plan.kind,slug:plan.slugs[0],message:e.message});}evaluated++;postMessage({id,kind:'roadmap-progress',done:evaluated,total:Math.max(evaluated,Math.min(shortlist.length,limit)),legal,goal});};
 for(const p of shortlist){if(evaluated>=limit||performance.now()-started>deadline)break;await run(p);}
 // Compare combined paths in actual combat; independent effects are never summed.
 const top=rows.filter(r=>['training','gem','add','replace'].includes(r.kind)).sort((a,b)=>J.roadCompare(a,b)).slice(0,5),byKey=new Map(shortlist.map(p=>[p.key,p]));const combos=[];
 for(let i=0;i<top.length&&combos.length<3;i++)for(let j=i+1;j<top.length&&combos.length<3;j++){const p=J.roadCombine(input,byKey.get(top[i].key),byKey.get(top[j].key));if(p){combos.push(p);byKey.set(p.key,p);}}
 for(const p of combos){if(performance.now()-started>deadline)break;await run(p);}
 // Refine a proven single-unit boundary with adjacent legal pairs. These are independent replays, not monotone assumptions.
 const passedTraining=rows.filter(r=>r.kind==='training'&&r.probe.passed).sort((a,b)=>a.cost.stones-b.cost.stones||a.cost.liberation-b.cost.liberation)[0];
 if(passedTraining){const c=passedTraining.changes[0],grid=J.roadSpecs(input,CoopEngine,CoopData,c.slug);const near=grid.filter(s=>s.level<=c.toLevel&&s.lib<=c.toLib&&((c.toLevel-s.level)+(c.toLib-s.lib))>0&&((c.toLevel-s.level)+(c.toLib-s.lib))<=3).sort((a,b)=>((c.toLevel-a.level)+(c.toLib-a.lib))-((c.toLevel-b.level)+(c.toLib-b.lib))||a.cost.stones-b.cost.stones||a.cost.liberation-b.cost.liberation);let refined=0;for(const s of near){if(refined>=4||performance.now()-started>deadline)break;const p=J.roadPlan(input,s);p.key=JSON.stringify([p.kind,p.changes,p.state.cells]);if(byKey.has(p.key)||!J.roadAffordable(p.cost,input.roadBudget))continue;byKey.set(p.key,p);await run(p);refined++;}}
 // Actual target passage, remaining lives and finite boss time outrank theoretical DPS.
 const better=r=>r.probe.passed&&!startProbe.passed||r.probe.passed===startProbe.passed&&((r.probe.firstRisk??101)>(startProbe.firstRisk??101)||(r.probe.firstRisk??101)===(startProbe.firstRisk??101)&&((r.probe.lives??0)>(startProbe.lives??0)||(r.probe.remaining??Infinity)<(startProbe.remaining??Infinity)||Number.isFinite(r.probe.seconds)&&Number.isFinite(startProbe.seconds)&&r.probe.seconds<startProbe.seconds||r.probe.damage>startProbe.damage*1.00001));
 const improved=rows.filter(better),passing=J.roadPareto(improved.filter(r=>r.probe.passed)),ranked=[...improved].sort((a,b)=>J.roadCompare(a,b)),minStone=(a,b)=>a.cost.stones-b.cost.stones||a.cost.liberation-b.cost.liberation||a.cost.gemCount-b.cost.gemCount||J.roadCompare(a,b),minLib=(a,b)=>a.cost.liberation-b.cost.liberation||a.cost.stones-b.cost.stones||a.cost.gemCount-b.cost.gemCount||J.roadCompare(a,b);
 const selections=[],selected=new Set;const choose=(label,r)=>{if(r&&!selected.has(r.key)){selected.add(r.key);selections.push({...r,label});}};
 const noGem=passing.filter(r=>!r.cost.gemCount);if(passing.length){choose('마신석 절약',noGem.sort(minStone)[0]||passing.sort(minStone)[0]);choose('해방석 절약',passing.sort(minLib).find(r=>!selected.has(r.key)));choose('보석 유지',noGem.sort(minStone).find(r=>!selected.has(r.key)));}else{choose('가장 많이 개선',ranked[0]);choose('보유 마신 육성',ranked.find(r=>!selected.has(r.key)&&r.kind==='training'));choose('보석 유지',ranked.find(r=>!selected.has(r.key)&&r.cost.gemCount===0));}choose('덱 추가·교체',ranked.find(r=>!selected.has(r.key)&&['add','replace'].includes(r.kind)));choose('전투 안정성',ranked.find(r=>!selected.has(r.key)));choose('보석만 변경',ranked.find(r=>!selected.has(r.key)&&r.kind==='gem'));
 let details=0;for(const row of selections){const p=byKey.get(row.key);if(!p||performance.now()-started>deadline||details>=5)continue;await schedulerTurn();try{row.actual=roadProbe(p.state,1,false);if(row.probe.passed&&goals[1]&&performance.now()-started<deadline){const next=roadProbe(p.state,1/goals[1]);if(next.passed)row.verifiedGoals.push(goals[1]);}else if(!row.probe.passed&&goal-people>.025&&performance.now()-started<deadline){let high=goal;for(let n=0;n<2&&performance.now()-started<deadline;n++){const intermediate=Math.floor((people+high)/2*100)/100;if(intermediate<=people||intermediate<.01)break;if(roadProbe(p.state,1/intermediate).passed){row.verifiedGoals.push(intermediate);break;}high=intermediate;}}}catch(e){row.detailError=e.message;}details++;}
 postMessage({id,kind:'roadmap-result',goal,goals:goals.length?goals.slice(0,4):[goal],budget:input.roadBudget,baseline,startProbe,legal,candidates:plans.length,evaluated,improved:improved.length,passing:improved.filter(r=>r.probe.passed).length,rows:selections,partial:evaluated<shortlist.length||failures.length>0,failures});}

self.onmessage=async({data})=>{
 if(data.kind==='__scheduler')return originalHandler({data});
 const {id,kind}=data;
 try{
  CoopJourney.validateDeck(data,CoopData,CoopGeometry,CoopTargets);
  if(!CoopJourney.MODES[data.mode])throw Error('어려움~심해 난이도를 선택하세요.');
  if(kind==='budget'){await budget(data,id);return;}
   if(kind==='roadmap'){if(!Number.isInteger(data.goalWave)||data.goalWave<1||data.goalWave>CoopTargets.lastWave(data.mode))throw Error('목표 라운드를 확인하세요.');await roadmap(data,id);return;}
  if(kind==='diagnosis'&&(!Number.isInteger(data.goalWave)||data.goalWave<1||data.goalWave>CoopTargets.lastWave(data.mode)))throw Error('목표 라운드를 확인하세요.');
  const baseline=kind==='diagnosis'?continuous(data):await calculate(data),options=CoopJourney.candidates(data,CoopEngine,CoopData,{replacement:data.replacement,stacks:kind!=='diagnosis',milestones:kind!=='diagnosis'}),rows=[];
  postMessage({id,kind:'journey-progress',done:0,total:options.length,baseline});
  for(const [i,candidate]of options.entries()){
   await schedulerTurn();await new Promise(resolve=>setTimeout(resolve,0));
   const {state,...meta}=candidate;
   if(kind==='diagnosis'){const result=continuous(state);rows.push({...meta,result});}
   else {const result=await calculate(state);rows.push({...meta,actual:result.actual,comparison:CoopJourney.comparisonEvidence(data,baseline,result,meta.slug)});}
   postMessage({id,kind:'journey-progress',done:i+1,total:options.length});
  }
  const sorted=kind==='diagnosis'?rows.sort((a,b)=>Number(b.result.passed)-Number(a.result.passed)||(b.result.firstRisk??data.goalWave+1)-(a.result.firstRisk??data.goalWave+1)||(a.result.shortfall??Infinity)-(b.result.shortfall??Infinity)):CoopJourney.rank(rows,baseline.actual);
  postMessage({id,kind:'journey-result',baseline,rows:sorted,input:data});
 }catch(error){postMessage({id,error:error.message});}
};
