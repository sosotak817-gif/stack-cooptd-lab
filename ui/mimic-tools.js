(function(root){'use strict';
// User-approved assumption: all candidates are equally likely when rates are unpublished.
const parse=key=>/^mimic@(\d+):(.+)$/.exec(key);
const keys=altar=>Object.keys(altar||{}).filter(k=>parse(k));
const uniform=entries=>entries.map(entry=>({...entry,probability:1/entries.length}));
const choices=(A,tier)=>uniform(A.MIMIC_FLAMES.map(row=>({id:row[tier===2?1:0],label:row[tier===2?3:2]})));
const supremeChoices=D=>uniform(D.demonsIn('supreme').map(d=>({id:d.slug,label:d.name})));
const draw=(entries,rng=Math.random)=>entries[Math.min(entries.length-1,Math.max(0,Math.floor(rng()*entries.length)))];
const chance=x=>(100*x).toLocaleString('ko-KR',{maximumFractionDigits:2})+'%';
const tierOf=(A,id)=>A.MIMIC_FLAMES.some(row=>row[1]===id)?2:1;
const modeled=(A,id)=>{const p=A.ALTAR_PICK_BY_ID.get(id);return p&&p.parts.every(x=>!['none','kit','rule','range','gold'].includes(x.stat))&&id!=='f-dmg-top'};
function selectGift(A,altar,id,wave,count=1){
 const next={...altar};for(const k of keys(next))delete next[k];
 if(!id||!A.MIMIC_FLAMES.some(row=>row.slice(0,2).includes(id))||!modeled(A,id))return next;
 const p=A.ALTAR_PICK_BY_ID.get(id);
 for(const part of p.parts)next['mimic@'+Math.max(1,Math.min(100,Math.round(wave)))+':'+part.id]=Math.max(.5,Number(count)||1);
 return next;
}
function render(container,{A,altar={},onChange,allowedTier=null,defaultWave=40,mode='deepsea'}){
 const box=document.createElement('section');box.className='mimic-gift-settings';container.append(box);
 const heading=document.createElement('strong');heading.textContent='미믹 · 4번째 선물 불꽃 (직접 지정)';box.append(heading);
 const first=keys(altar).map(k=>({key:k,match:parse(k)}))[0];
 let selected=first?.match[2]??'',wave=Number(first?.match[1]??defaultWave),count=Number(first?altar[first.key]:1);
 const makeLabel=(text,element)=>{const label=document.createElement('label');label.className='setting-row';const span=document.createElement('span');span.textContent=text;label.append(span,element);box.append(label);return element};
 const picker=makeLabel('실제 획득 불꽃',document.createElement('select'));picker.setAttribute('aria-label','미믹 선물 불꽃');
 picker.append(new Option('미반영 / 미확인',''));
 for(const tier of !["hell","abyss","deepsea"].includes(mode)?[]:allowedTier===null?[1,2]:allowedTier>0?[allowedTier]:[]){const group=document.createElement('optgroup');group.label=tier===1?'1차 · 일반':'2차 · 찬란한';for(const entry of choices(A,tier)){const option=new Option(entry.label+' ('+chance(entry.probability)+' 추정)'+(modeled(A,entry.id)?'':' · 계산 미지원'),entry.id);option.disabled=!modeled(A,entry.id);group.append(option)}picker.append(group);}
 picker.value=selected;
 const randomButton=document.createElement('button');randomButton.type='button';randomButton.className='btn';randomButton.textContent='균등 확률로 선물 추첨';box.append(randomButton);
 const randomTier=allowedTier===null?makeLabel('추첨 해방 단계',document.createElement('select')):null;
 if(randomTier){randomTier.append(new Option('1차 · 일반','1'),new Option('2차 · 찬란한','2'));randomTier.value='2';}
 randomButton.disabled=!["hell","abyss","deepsea"].includes(mode)||allowedTier===0;
 const drawn=document.createElement('p');drawn.setAttribute('role','status');box.append(drawn);
 const when=makeLabel('4번째 미믹 개봉 라운드',document.createElement('input'));when.type='number';when.min=1;when.max=100;when.value=wave;
 const amount=makeLabel('효과 기준 수량',document.createElement('input'));amount.type='number';amount.min=0;amount.max=1e9;amount.value=count;
 const note=document.createElement('p');note.className='skin-note';box.append(note);
 const describe=()=>{const p=A.ALTAR_PICK_BY_ID.get(picker.value),rule=p?.parts.find(x=>x.per||x.at);amount.parentElement.hidden=!rule;note.textContent='기존 제단과 별도로 개봉 라운드부터 적용합니다. 같은 보호막 계열 효과는 기존 모델의 큰 값 규칙을 사용합니다. 공개 확률이 없어 각 후보 1/15(약 6.67%) 균등으로 가정합니다. 추첨은 시나리오용이며 자동 전투 소환 시간은 미확인입니다. '+(p?.id==='f-boss-shield-40'||p?.id==='f-boss-shield-70'?'방벽 붕괴는 기존 보스 보호막 감소와 큰 값 적용을 사용합니다. ':'')+'미지원 효과와 7번째 초마신은 자동 생성하지 않습니다.';};
 const change=()=>{if(!when.checkValidity()||!amount.checkValidity()||!when.value||!amount.value)return;selected=picker.value;wave=+when.value;count=+amount.value;describe();onChange(selectGift(A,altar,selected,wave,count));};
 picker.onchange=()=>{drawn.textContent='';change()};when.onchange=change;amount.onchange=change;
 randomButton.onclick=()=>{const tier=allowedTier??Number(randomTier.value),result=draw(choices(A,tier));if(!result)return;picker.value=result.id;drawn.textContent='추첨: '+result.label+' · '+chance(result.probability)+' (균등 가정)'+(modeled(A,result.id)?'':' · 효과 미지원, 이번 선물은 계산에 미반영');change();};describe();
}
// Explicit gift preview: equal candidate probabilities, no equipment inheritance or late spawning assumed.
function giftSpec(level,lib,slug,D){if(!D.SUPREME_SLUGS.has(slug)||lib<6)return null;return{slug,level,lib,countsTowardLimit:lib<16,dismissible:true,automatic:false};}
root.CoopMimic={parse,keys,choices,supremeChoices,draw,chance,tierOf,modeled,selectGift,giftSpec,render};
if(typeof module!=='undefined')module.exports=root.CoopMimic;
})(globalThis);
