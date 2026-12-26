// Verified game 1.7.5 balance values from the official Korean notice
// https://naver.me/539JwCG7?tc=shared_link and in-game skill screenshots.
// Factories are patched before load so both build-time and browser data agree.
const mimicSkills={skills:[
 {name:'Unexpected Gift',unlock:1,desc:'The fourth summoned Mimic grants a random Altar Flame when opened, stacking with the existing flame.',upgraded:{at:11,desc:'The fourth summoned Mimic grants a random Radiant Altar Flame when opened, stacking with the existing flame.'}},
 {name:'Gift Winner!',unlock:6,desc:'The seventh summoned Mimic grants a random liberated Supreme Demon God using Mimic level and liberation. It can be dismissed and counts toward the liberation limit.',upgraded:{at:16,desc:'The seventh summoned Mimic grants a random liberated Supreme Demon God using Mimic level and liberation. It can be dismissed and does not count toward the liberation limit.'}}
]};
// The 15 possible outcome IDs per stage are from the in-game help table supplied
// by the user. No probability or repeated-trigger rule is assumed.
const mimicPool=[
 ["f-counter","f-counter-r","카운터","카운터"],
 ["f-divine-judgment","f-triple-yolk","심판의 번개","쌍쌍란"],
 ["f-dmg-count","f-dmg-count-r","강한 캡틴","강한 캡틴"],
 ["f-critdmg-units","f-critdmg-units-r","치명적인 캡틴","치명적인 캡틴"],
 ["f-dmg-top","f-dmg-all","선별 강화","출력 강화"],
 ["f-race","f-race-r","종족의 힘","종족의 힘"],
 ["f-def-trade","f-def-trade-r","중압감","중압감"],
 ["f-dmg-gold","f-dmg-gold-r","금빛 성장","금빛 성장"],
 ["f-shield-shatter","f-shield-shatter-r","보호막 분쇄","보호막 분쇄"],
 ["f-boss-shield-40","f-boss-shield-70","방벽 붕괴","방벽 붕괴"],
 ["f-atkspd","f-atkspd-r","질풍가도","질풍가도"],
 ["f-golem-mark","f-golem-mark-r","골렘의 주먹","골렘의 주먹"],
 ["f-skeleton","f-skeleton-r","스켈레톤의 뼈","스켈레톤의 뼈"],
 ["f-orc-club","f-orc-club-r","오크의 몽둥이","오크의 몽둥이"],
 ["f-dragon-flame","f-dragon-flame-r","용의 불꽃","용의 불꽃"]
];
const allowedMimicParts=mimicPool.flatMap(r=>r.slice(0,2));
function apply175(id,source){
 const sub=(before,after)=>{
  if(!source.includes(before))throw Error('1.7.5 patch anchor missing ('+id+'): '+before);
  source=source.replace(before,after);
 };
 if(id===12640){
  sub('asura:{id:"Unit_God_Asura",grade:5,tower:"God",canMergeGod:!1,atk:25e3,atkEnh:.06','asura:{id:"Unit_God_Asura",grade:5,tower:"God",canMergeGod:!1,atk:25e3,atkEnh:.1');
  sub('ap:[300,3,2,1,100,250,100,.5,.25,5,50,5,50,100,50],apEnh:[30,0,0,0,0,0,0,0,0,0,0,.1,1,2,1]','ap:[500,3,2,1,100,250,100,.5,.25,5,50,5,50,100,50],apEnh:[50,0,0,0,0,0,0,0,0,0,0,.2,2,2,2]');
 }
 if(id===34621 || id===40403){
  sub('asura:{skills:[','mimic:'+JSON.stringify(mimicSkills)+',asura:{skills:[');
  sub('next 15 Asura Part spawns','next 8 Asura Part spawns');
  sub('having 1 of every Asura Part','having 2 of every Asura Part');
  sub('next 10 Asura Part spawns','next 8 Asura Part spawns');
  sub('having 3 of every Asura Part','having 5 of every Asura Part');
  sub('30 Parts merged into Asura. (Max 4)','30 Parts merged into Asura. (Max 5)');
  sub('15 Parts merged into Asura. (Max 8)','20 Parts merged into Asura. (Max 8)');
  sub('new Set(["big-hand","phantom-slime","scalluck","mimic"])','new Set(["big-hand","phantom-slime","scalluck"])');
  // The attack progression is not provided by the notice; never present zero as verified.
  sub('img:"mimic",att:2e3,lvlatt:0,as:1,lvlas:0,range:1,bd:2e3,lvlbd:0,...m,role:"economy"','img:"mimic",att:2e3,lvlatt:0,as:1,lvlas:0,range:1,bd:2e3,lvlbd:0,...m,libAtkSource:"unverified",role:"economy"');
 }
 if(id===56584 || id===96229){
  sub('{id:"mimic",name:"Mimic",rarity:"supreme",liberatable:!1}','{id:"mimic",name:"Mimic",rarity:"supreme"}');
 }
 if(id===98018){
  sub('asuraLittles:10','asuraLittles:8');
  sub('Math.max(0,t>=1?e.asuraLittles:0)*(t>=11?3:1)','Math.min(8,Math.max(0,t>=1?e.asuraLittles:0))*(t>=11?5:2)');
  sub('each worth ${e.lib>=11?3:1} of every part','each worth ${e.lib>=11?5:2} of every part');
  sub('let a=e.lib>=16?15:30,i=e.lib>=16?8:4','let a=e.lib>=16?20:30,i=e.lib>=16?8:5');
  sub('— 300% (+30 per level)','— 500% (+50 per level)');
  sub('so none of them are counted here`,verified:!0})','so none of them are counted here`,verified:!0},{text:"1.7.5: fourth Mimic gives a flame; seventh gives a liberated Supreme. Outcomes and liberation ATK are not simulated in this direct-DPS figure.",verified:!1})');
 }
 if([42389,59413,51715].includes(id)){
  sub('function eF(e,t){','const mimicPool175='+JSON.stringify(mimicPool)+',mimicParts175=new Set('+JSON.stringify(allowedMimicParts)+'),mimicKey175=k=>{let m=/^mimic@(\\d+):(.+)$/.exec(k);return m&&+m[1]>=1&&+m[1]<=100&&mimicParts175.has(m[2])?m:null};function eF(e,t){');
  sub('for(let e of r)n(a.flames[e],e!==s);return o}','for(let e of r)n(a.flames[e],e!==s);for(const [key,value] of Object.entries(e)){const m=mimicKey175(key);if(!m||+m[1]>t||!(value>0))continue;const part=eM.get(m[2]);if(!part)continue;if(["target","model"].includes(part.stat))o[m[2]]=Math.max(o[m[2]]??0,value);else if(!eL(part.stat))o[key]=value;}return o}');
  sub('m("Other ATK %","atkPct",e.otherAtk)','m("Shared target: higher Golem mark","dmgTakenPct",e.sharedGolemBonus??0),m("Other ATK %","atkPct",e.otherAtk)');
  sub('let o=eM.get(t);!(!o||!a||eL(o.stat))','let o=eM.get(mimicKey175(t)?.[2]??t);!(!o||!a||eL(o.stat))');
  sub('m(`Altar: ${o.name}`,o.stat','m(`${mimicKey175(t)?"Mimic gift":"Altar"}: ${o.name}`,o.stat');
  sub('let r=eM.get(o)?.per?.from??eM.get(o)?.at?.from','let part=eM.get(mimicKey175(o)?.[2]??o),r=part?.per?.from??part?.at?.from');
  sub('a.has(t)&&o>0&&(n[t]=o)','(a.has(t)||mimicKey175(t))&&o>0&&(n[t]=o)');
  sub('"ALTAR_BOSS_SHIELD_40",0,ey','"MIMIC_FLAMES",0,mimicPool175,"ALTAR_BOSS_SHIELD_40",0,ey');
 }
 if([49460,75473,42951,84261,45437,78352].includes(id)){
  // For a shared target, both sides use the larger Golem mark; lanes retain their own.
  sub('g={...e,partnerDef:p.total','g={...e,sharedGolemBonus:(0,c.sharedTarget)(rL(e))?Math.max(0,mark175(i,rL(e).wave)-mark175(e,rL(e).wave)):0,partnerDef:p.total');
  sub('function r_(e,l,a=[],','function mark175(account,wave){const live=(0,s.altarLiveAt)(account.altar,wave);return Object.entries(live).reduce((sum,[id,value])=>sum+(value>0?(id.endsWith("f-golem-mark-r")?15:id.endsWith("f-golem-mark")?10:0):0),0)}function r_(e,l,a=[],');
  sub('let{healBlock:a}=(0,t.healCutFor)("",-1,e.altar,R),s=0','let{healBlock:a}=(0,t.healCutFor)("",-1,e.altar,R);if(C)a=Math.max(a,...c.SIDES.map(side=>(0,t.healCutFor)("",-1,rG(g,side,w).altar,R).healBlock));let s=0');
  sub('J=e=>(0,t.bossShieldCut)(N.you.altar,e)>0?N.you.altar:N.partner.altar','J=(e,side)=>(0,c.sharedTarget)(e)?((0,t.bossShieldCut)(N.you.altar,e)>=(0,t.bossShieldCut)(N.partner.altar,e)?N.you.altar:N.partner.altar):N[side??"you"].altar');
  sub('tk(ep,"you",0,!0),tk(ep,"partner",2,!0)','tk((0,t.withBossShieldCut)(em,J(em,"you")),"you",0,!0),tk((0,t.withBossShieldCut)(em,J(em,"partner")),"partner",2,!0)');
  sub('let rR=["targetId","partnerDef"','let rR=["targetId","sharedGolemBonus","partnerDef"');
 }
 return source;
}
module.exports={apply175,mimicSkills,mimicPool};
