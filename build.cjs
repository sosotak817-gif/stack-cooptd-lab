const fs=require('fs'),path=require('path');
const {load,modules,cache}=require('./inspect.cjs');
const {KAISER,kaiserModel,applyKaiserData}=require('./kaiser-data.cjs');
const root='.',dist=path.join(root,'dist');fs.mkdirSync(dist,{recursive:true});
fs.cpSync(path.join(root,'original'),dist,{recursive:true});
// Archive portraits use display names while engine slugs retain historical IDs.
for(const [alias,source] of [['space-solider','space-soldier'],['latest-helicopter-machine','helicopter'],['natures-guardian','guardian-of-nature']])fs.copyFileSync(path.join(dist,'assets/units',source+'.webp'),path.join(dist,'assets/units',alias+'.webp'));
const engine=load(98018),data=load(12640),ds=load(34621),extras=load(86245);
load(5706);load(24012);load(90656);load(16871);load(65335);load(49460);load(56584);load(21428);load(1503);load(9469);
applyKaiserData(data,ds.DEMONS,ds.LIBERATION_DATA,load(56584),load(42389));
const plain={source:'https://coop-tools.vercel.app/',collectedAt:new Date().toISOString(),scope:'Public browser-delivered data and JavaScript; not the private source repository or server code.',...data,demons:ds.DEMONS,gems:ds.GEMS,liberation:ds.LIBERATION_DATA,defaults:engine.DEFAULT_PARAMS,traits:extras.TRAITS};
fs.writeFileSync(path.join(root,'data.json'),JSON.stringify(plain,null,2));fs.copyFileSync(path.join(root,'data.json'),path.join(dist,'data.json'));
for(const d of ds.DEMONS)if(d.slug!=='kaiser')engine.computeDemon(d,structuredClone(engine.DEFAULT_PARAMS));
// Optional telemetry and stage-only damage benchmarks. With no benchmark option,
// combat arithmetic remains identical to the archived engine.
function diagnosticFactory(f,id){let source=f.toString();if(id===56584){source=source.replace('function m(e,a){','function m(e,a={}){');}if(id===98018){
 const dispatch='let E=aL[e.slug]??';
 if(!source.includes(dispatch))throw Error('Kaiser model insertion point changed');
 const inject=`aL.kaiser=${kaiserModel.toString()};if("kaiser"!==e.slug&&Number.isFinite(F.p.domination)&&F.p.domination>0){F.baseAtk=F.whiteAtk(F.p.domination);ap(F,"Kaiser's Domination","baseAtk",F.p.domination)}if("kaiser"!==e.slug&&Number.isFinite(F.p.kaiserGracePct)&&F.p.kaiserGracePct>0){F.atkPct+=F.p.kaiserGracePct;ap(F,"Kaiser Grace ×"+(F.p.kaiserGraceWaves||1),"atkPct",F.p.kaiserGracePct);F.critMult+=F.p.kaiserGracePct/100;ap(F,"Kaiser Grace ×"+(F.p.kaiserGraceWaves||1),"critDmg",F.p.kaiserGracePct)}`;
 source=source.replace(dispatch,inject+';'+dispatch);
 const gems='ivy:["legion","awakening","waves"]';
 if(!source.includes(gems))throw Error('Kaiser gem recommendation insertion point changed');
 source=source.replace(gems,gems+',kaiser:["precision","awakening","supremacy"]');
 }if(id===49460){
 const markAnchor='H=w.marks??ei.NO_MARKS,j=';
 if(!source.includes(markAnchor))throw Error('Kaiser aura helper insertion point changed');
 const helper=`H=w.marks??ei.NO_MARKS,kA=(cell,account)=>{const side=(0,c.sideOf)(cell.row),domination=e.reduce((sum,placed)=>{if(placed.slug!=="kaiser")return sum;const team=(0,c.sideOf)(placed.row),build=rG(g,team,w),level=(0,t.effectiveLevel)(build,"kaiser");return sum+Math.trunc(5+.5*(level-1))},0),placed=e.filter(unit=>unit.slug==="kaiser"&&(0,c.sideOf)(unit.row)===side),kaiser=placed.find(unit=>!unit.nolib)||placed[0],lib=kaiser&&!kaiser.nolib?(0,t.effectiveLib)(account,"kaiser"):0,maximum=lib>=11?4:lib>=1?2:1,graceMarks=H.filter(mark=>mark.grace&&(0,c.sideOf)(mark.row)===side).slice(0,maximum),active=placed.length>0&&graceMarks.some(mark=>mark.row===cell.row&&mark.col===cell.col);if(!active)return domination>0?{domination}:{};const level=(0,t.effectiveLevel)(account,"kaiser"),waves=Math.max(1,Math.floor(account.wave||1)-Math.max(1,Math.floor(account.installWave||1))+1),grace=Math.trunc(5+(level-1))*waves;return{...(domination>0?{domination}:{}),kaiserGracePct:grace,kaiserGraceWaves:waves}},j=`;
 source=source.replace(markAnchor,helper);
 const unitParams='...w?{regikAuras:w}:{},...i?{heliMoves:';
 if(!source.includes(unitParams))throw Error('Kaiser aura unit-parameter insertion point changed');
 source=source.replace(unitParams,'...w?{regikAuras:w}:{},...kA(s,r),...i?{heliMoves:');
 const signature='regik:(0,eb.regikAurasOn)(e,t,c.tileWorld)}),N=';
 if(!source.includes(signature))throw Error('Kaiser aura tile-signature insertion point changed');
 source=source.replace(signature,'regik:(0,eb.regikAurasOn)(e,t,c.tileWorld),kaiser:kA(t,rG(g,c.sideOf(t.row),w))}),N=');
 const cacheKey='l.dominion,e.slug===t9.IVY?x:"",l.held';
 if(!source.includes(cacheKey))throw Error('Kaiser aura cache-key insertion point changed');
 source=source.replace(cacheKey,'l.dominion,l.kaiser?.domination,l.kaiser?.kaiserGracePct,e.slug===t9.IVY?x:"",l.held');
 }
 if(f===modules.get(49460)){
 const changes=[
 ['wipe:"deepsea"===I,hits:ee','benchmarkDamageScale:p.benchmarkDamageScale,wipe:"deepsea"===I,hits:ee'],
 ['takes:(e,t,l,a,s)=>{if(e.stunShield>0)','takes:(e,t,l,a,s)=>{if(r.benchmarkDamageScale!==undefined&&!(s&tT.HOP))t*=r.benchmarkDamageScale;if(e.stunShield>0)'],
 // Hop overflow is already scaled; scale its added bonus once, not its overflow twice.
 ['hop:(e,t,l)=>(0,tT.hopDamage)(l,','hop:(e,t,l)=>(r.benchmarkDamageScale??1)*(0,tT.hopDamage)(l/(r.benchmarkDamageScale??1),'],
 ['kind:"spawn",frame:e.frame,enemy:t.id,tid:t.tid','kind:"spawn",frame:e.frame,enemy:t.id,tid:t.tid,lane:t.lane,pool:lb(t)'],
 ['ex=t=>{for(let l of','ex=t=>{z&&z({kind:"gone",frame:e.frame,enemy:t.id,pool:lb(t),fate:t.by});for(let l of'],
 ['for(let e=1;e<=_&&(!O||lR.on);e++)e=eB(e);','for(let e=1;e<=_&&(!O||lR.on);e++){e=eB(e);k&&k({kind:"waveStacks",wave:e,frame:es.frame,kits:[...es.kits].map(([key,value])=>({home:Number(String(key).split(":").at(-1)),clara:value.clara?.h,ivy:value.ivy?.s})),stacks:[...es.counts].map(([home,value])=>({home,spotlight:value.spotlight})),omens:Object.entries(es.omens).map(([home,value])=>({home:Number(home),...value}))});}'],
 ['kind:"shot",frame:e.frame,tower:t.key,enemy:l.id','kind:"shot",frame:e.frame,tower:t.key,enemy:l.id,lane:l.lane,stackSnapshot:{clara:t.clara?.h,ivy:t.ivy?.s}'],
 ['kind:"after",frame:e.frame,tower:t.key,fired:l','kind:"after",frame:e.frame,tower:t.key,fired:l,stackSnapshot:{clara:t.clara?.h,ivy:t.ivy?.s}'],
 ['kind:"hit",frame:e.frame,tower:l.key,enemy:t.id,tid:t.tid,dmg:u,dealt:a','kind:"hit",frame:e.frame,tower:l.key,enemy:t.id,tid:t.tid,dmg:u,dealt:a,stackSnapshot:{clara:l.clara?.h,ivy:l.ivy?.s}']
 ];for(const [before,after]of changes){if(!source.includes(before))throw Error('Original stack diagnostic hook changed: '+before);source=source.replace(before,after);}
 }return source;}
const reg=[...modules.entries()].filter(([id])=>cache.has(id)).map(([id,f])=>`${JSON.stringify(id)}:${diagnosticFactory(f,id)}`).join(',\n');
let loader=fs.readFileSync('inspect.cjs','utf8').match(/function load\(id\)\{[\s\S]*?\nif\(require.main/)[0].replace(/\nif\(require.main$/,'');
const kaiserBootstrap=`const raw=load(12640),demon=${JSON.stringify(KAISER.demon)},rawUnit=${JSON.stringify(KAISER.rawUnit)},liberation=${JSON.stringify(KAISER.liberation)},relic=${JSON.stringify(KAISER.relic)},exclusiveRelic=${JSON.stringify(KAISER.exclusiveRelic)};demon.libAtk=l=>500+100*Math.min(10,Math.max(0,Math.round(l)))+150*Math.max(0,Math.round(l)-10);raw.UNITS.kaiser=rawUnit;raw.LIB_ATK.kaiser={base:500,t1:100,t2:150};raw.RELICS.push(relic);const catalog=load(34621);catalog.DEMONS.push(demon);catalog.DEMON_BY_SLUG.set('kaiser',demon);catalog.SUPREME_SLUGS.add('kaiser');catalog.LIBERATION_DATA.kaiser=liberation;load(42389).EXCLUSIVE_RELIC_BY_SLUG.set('kaiser',exclusiveRelic);const board=load(56584);board.UNITS.push({id:'kaiser',name:'Kaiser',rarity:'supreme'});board.UNIT_BY_ID.set('kaiser',board.UNITS.at(-1));`;
fs.writeFileSync(path.join(dist,'engine.js'),`(()=>{const registry={${reg}};const modules=new Map(Object.entries(registry).map(([k,v])=>[+k,v])),cache=new Map(),fncache=new Map();\n${loader}\n${kaiserBootstrap}\nglobalThis.CoopRange=load(5706);globalThis.CoopOmen=load(24012);globalThis.CoopWall=load(90656);globalThis.CoopWallRules=load(16871);globalThis.CoopWallArrival=load(65335);globalThis.CoopEngine=load(98018);globalThis.CoopData=catalog;globalThis.CoopBoss=load(49460);globalThis.CoopBoard=board;globalThis.CoopGeometry=load(21428);globalThis.CoopTargets=load(1503);globalThis.CoopRules=load(9469);globalThis.CoopExtras=load(86245);globalThis.CoopAccount=load(42389);})();`);
const translations=JSON.parse(fs.readFileSync('ko.json','utf8'));
fs.copyFileSync('ko.json',path.join(dist,'ko.json'));
for(const name of fs.readdirSync(path.join(dist,'_next/static/immutable/chunks'))){
 if(!name.endsWith('.js'))continue;
 const p=path.join(dist,'_next/static/immutable/chunks',name),original=fs.readFileSync(p,'utf8');let s=original;
 // Use the original template-tag translator with a Korean lookup before locale fallback.
 // Preserve the original hydration strings. The DOM translator starts after load.
 // The archived standalone edition does not collect original analytics.
 s=s.replace(/navigator\.sendBeacon\("\/api\/log",/g,'(()=>true)("/api/log",');
 if(s!==original)fs.writeFileSync(p,s);
}
for(const route of ['dps-compare','dps-rank','board','boss-sim','charts','tickets','lib-sim','wall-sim']){
 const p=path.join(dist,route,'index.html');let s=fs.readFileSync(p,'utf8');
 s=s.replace('<head>',`<head><script>globalThis.COOP_KO=${JSON.stringify(translations).replace(/</g,'\\u003c')};</script><script src="/localize.js" defer></script>`);
 const temp=p+'.codex-tmp';fs.writeFileSync(temp,s);fs.renameSync(temp,p);
}
const accountVersion=require('crypto').createHash('sha256');
for(const file of ['home-account.js','achievement-rankings.js','achievement-rankings.html','achievements.js','achievements.html','pin-account.js','pin-account.html','portal.css','board.css','responsive.css','design-system.css','design-shell.js'])accountVersion.update(fs.readFileSync('ui/'+file));
const accountAssetVersion=accountVersion.digest('hex').slice(0,12);
const writeAccountPage=(source,target)=>fs.writeFileSync(path.join(dist,target),fs.readFileSync('ui/'+source,'utf8').replaceAll('__ACCOUNT_VERSION__',accountAssetVersion));
writeAccountPage('home.html','index.html');
fs.mkdirSync(path.join(dist,'achievements'),{recursive:true});
writeAccountPage('achievements.html','achievements/index.html');
fs.mkdirSync(path.join(dist,'rankings/achievements'),{recursive:true});
writeAccountPage('achievement-rankings.html','rankings/achievements/index.html');
fs.copyFileSync('ui/achievement-rankings.js',path.join(dist,'achievement-rankings.js'));
fs.copyFileSync('ui/achievements.js',path.join(dist,'achievements.js'));
fs.copyFileSync('ui/archive-discovery.js',path.join(dist,'archive-discovery.js'));
fs.copyFileSync('ui/home-account.js',path.join(dist,'home-account.js'));
for(const code of ['first-verified-puzzle','first-deck','first-guide','first-weekly-challenge'])fs.copyFileSync('ui/badge-'+code+'.svg',path.join(dist,'badge-'+code+'.svg'));
fs.mkdirSync(path.join(dist,'account'),{recursive:true});
writeAccountPage('pin-account.html','account/index.html');
fs.copyFileSync('ui/pin-account.js',path.join(dist,'pin-account.js'));
fs.mkdirSync(path.join(dist,'research'),{recursive:true});fs.copyFileSync('ui/research.html',path.join(dist,'research/index.html'));

const journeyPages={growth:'내 덱 다음 성장 추천',diagnosis:'막힌 스테이지 진단',guide:'초보자 성장 로드맵',decks:'덱 공략 공유'};
for(const [route,title]of Object.entries(journeyPages)){fs.mkdirSync(path.join(dist,route),{recursive:true});fs.writeFileSync(path.join(dist,route,'index.html'),fs.readFileSync('ui/journey.html','utf8').replaceAll('__JOURNEY_TITLE__',title).replaceAll('__JOURNEY_PAGE__',route));}

const dealerRankingHash=require('./dealer-revision.cjs')();let dealerRankingCache=null;try{dealerRankingCache=JSON.parse(fs.readFileSync(path.join(dist,'dealer-rankings.json'),'utf8'));}catch{}if(dealerRankingCache?.sourceHash!==dealerRankingHash)require('child_process').execFileSync(process.execPath,['dealer-rankings-build.cjs'],{stdio:'inherit'});for(const [route,source]of [['fortune','fortune'],['upgrade','upgrade'],['lab','board'],['giant','board'],['stages','stages'],['wall','wall'],['units','units'],['dealer-tiers','dealer-tiers'],['dealer-tiers/create','personal-tiers'],['admin','admin'],['gem-tiers','gem-tiers'],['gem-tiers/create','personal-gem-tiers']]){fs.mkdirSync(path.join(dist,route),{recursive:true});fs.copyFileSync('ui/'+source+'.html',path.join(dist,route,'index.html'));}for(const f of ['upgrade-core.js','upgrade-store.js','upgrade-page.js','upgrade.css','site-themes.js','site-themes.css','fortune-export.js','fortune.js','fortune.css','gem-tier-icons.js','feature-access.js','worldcup-core.js','admin.js','growth-experience.js','growth-experience.css','research-audit.js','research.js','research.css','research-bridge.js','research-focus.css','guide-board.js','journey-core.js','journey-page.js','journey-worker.js','journey.css','dealer-conditions.js','unit-cache.js','dealer-tools.js','design-system.css','design-shell.js','dashboard.js','gem-info.js','gem-info.css','shared-results.js','compute-pool.js','recovery-tools.js','workspace-shell.js','workspace-shell.css','mobile-board.js','board-convenience.js','board-range-tools.js','unit-position-tools.js','units.css','units-page.js','dealer-tiers.css','dealer-tiers-page.js','personal-tiers.js','unit-worker.js','unit-tools.js','wall-page.js','wall-tools.js','portal.css','portal.js','stages-page.js','stage-compare.js','stage-compare-ui.js','stage-tools.js','eggby-tools.js','clara-tools.js','account-ui.js','account-board-ui.js','account.css','pressure-tools.js','rank-ui.js','ranking-page.js','ranking-result.js','rankings.js','rankings.css','responsive.css','gem-tools.js','board-presets.js','board-app.js','battle-replay.js','battle-worker.js','battle-replay.css','board.css','board-worker.js','optimizer-core.js','localize.js','logo.svg'])fs.copyFileSync('ui/'+f,path.join(dist,f));
fs.mkdirSync(path.join(dist,'rankings'),{recursive:true});
fs.mkdirSync(path.join(dist,'weekly-puzzle'),{recursive:true});
for(const file of ['weekly-rules.js','weekly-page.js','puzzle-ranking.js'])fs.copyFileSync('ui/'+file,path.join(dist,file));
const patchNotes=require('./patch-notes.cjs'),patchEntries=JSON.parse(fs.readFileSync('ui/patch-notes.json','utf8'));
const homePath=path.join(dist,'index.html');fs.writeFileSync(homePath,fs.readFileSync(homePath,'utf8').replace('<!--PATCH_NOTES_PREVIEW-->',patchNotes.render(patchEntries,3)));
fs.mkdirSync(path.join(dist,'updates'),{recursive:true});fs.writeFileSync(path.join(dist,'updates/index.html'),fs.readFileSync('ui/updates.html','utf8').replace('<!--PATCH_NOTES_ALL-->',patchNotes.render(patchEntries)));
require('child_process').execFileSync(process.execPath,['unit-cache-build.cjs'],{stdio:'inherit'});
fs.writeFileSync(path.join(dist,'units-page.js'),'globalThis.CoopAltarKo='+JSON.stringify(require('./altar-ko.cjs')(load(42389)))+';\n'+fs.readFileSync(path.join(dist,'units-page.js'),'utf8'));
const crypto=require('crypto');const revision=crypto.createHash('sha256').update(fs.readFileSync('ui/wall-tools.js')).update(fs.readFileSync('ui/stage-tools.js')).update(fs.readFileSync('ui/stage-compare.js')).update(fs.readFileSync('ui/eggby-tools.js')).update(fs.readFileSync('ui/clara-tools.js')).update(fs.readFileSync(path.join(dist,'pressure-tools.js'))).update(fs.readFileSync(path.join(dist,'engine.js'))).update(fs.readFileSync(path.join(dist,'gem-tools.js'))).update(fs.readFileSync(path.join(dist,'board-worker.js'))).update(fs.readFileSync(path.join(dist,'optimizer-core.js'))).digest('hex');fs.writeFileSync(path.join(dist,'cache-version.js'),'self.COOP_DATA_REVISION='+JSON.stringify(revision)+';');fs.writeFileSync(path.join(dist,'dealer-recommendations.js'),'globalThis.CoopDealerRecommendations='+fs.readFileSync(path.join(dist,'dealer-rankings.json'),'utf8')+';');const sharedRevision=crypto.createHash('sha256').update(revision);for(const file of ['ui/shared-results.js','ui/unit-worker.js','ui/unit-tools.js','ui/unit-position-tools.js','ui/dealer-tools.js','ui/board-presets.js'])sharedRevision.update(fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n'));const sharedHash=sharedRevision.digest('hex');fs.writeFileSync(path.join(dist,'shared-calculation-version.js'),'globalThis.COOP_SHARED_REVISION='+JSON.stringify(sharedHash)+';');fs.writeFileSync('server/shared-calculation-version.mjs','export const revision='+JSON.stringify(sharedHash)+';\n');fs.writeFileSync(path.join(dist,'gem-info.json'),JSON.stringify({grades:ds.GRADES,gems:Object.fromEntries(ds.GEMS.map(g=>[g.id,{id:g.id,name:translations[g.name]||g.name,special:!!g.special,vals:g.vals,vals2:g.vals2,vals3:g.vals3}]))}));const assetVersion=crypto.createHash('sha256').update(fs.readFileSync('ui/site-themes.js')).update(fs.readFileSync('ui/site-themes.css')).update(fs.readFileSync('ui/fortune-export.js')).update(fs.readFileSync('ui/fortune.js')).update(fs.readFileSync('ui/fortune.css')).update(fs.readFileSync('ui/fortune.html')).update(fs.readFileSync('ui/upgrade.html')).update(fs.readFileSync('ui/upgrade-core.js')).update(fs.readFileSync('ui/upgrade-store.js')).update(fs.readFileSync('ui/upgrade-page.js')).update(fs.readFileSync('ui/upgrade.css')).update(fs.readFileSync('ui/gem-tier-icons.js')).update(fs.readFileSync('ui/growth-experience.js')).update(fs.readFileSync('ui/growth-experience.css')).update(fs.readFileSync('ui/research.html')).update(fs.readFileSync('ui/research.js')).update(fs.readFileSync('ui/research-audit.js')).update(fs.readFileSync('ui/research.css')).update(fs.readFileSync('ui/research-bridge.js')).update(fs.readFileSync('ui/research-focus.css')).update(fs.readFileSync('ui/guide-board.js')).update(fs.readFileSync('ui/journey.html')).update(fs.readFileSync('ui/journey-core.js')).update(fs.readFileSync('ui/journey-page.js')).update(fs.readFileSync('ui/journey-worker.js')).update(fs.readFileSync('ui/journey.css')).update(fs.readFileSync('ui/stage-compare-ui.js')).update(fs.readFileSync('ui/stages-page.js')).update(fs.readFileSync('ui/portal.css')).update(fs.readFileSync('ui/gem-info.js')).update(fs.readFileSync('ui/gem-info.css')).update(fs.readFileSync('ui/dealer-tools.js')).update(fs.readFileSync('ui/design-system.css')).update(fs.readFileSync('ui/design-shell.js')).update(fs.readFileSync('ui/dashboard.js')).update(fs.readFileSync('ui/dealer-conditions.js')).update(revision).update(sharedHash).update(fs.readFileSync('ui/compute-pool.js')).update(fs.readFileSync('ui/recovery-tools.js')).update(fs.readFileSync('ui/workspace-shell.js')).update(fs.readFileSync('ui/workspace-shell.css')).update(fs.readFileSync('ui/mobile-board.js')).update(fs.readFileSync('ui/board-convenience.js')).update(fs.readFileSync('ui/board-range-tools.js')).update(fs.readFileSync('ui/units.html')).update(fs.readFileSync('ui/units.css')).update(fs.readFileSync('ui/units-page.js')).update(fs.readFileSync('ui/dealer-tiers.html')).update(fs.readFileSync('ui/dealer-tiers.css')).update(fs.readFileSync('ui/dealer-tiers-page.js')).update(fs.readFileSync('ui/worldcup-core.js')).update(fs.readFileSync('ui/feature-access.js')).update(fs.readFileSync('ui/admin.js')).update(fs.readFileSync('ui/admin.html')).update(fs.readFileSync('ui/gem-tiers.html')).update(fs.readFileSync('ui/personal-gem-tiers.html')).update(fs.readFileSync('ui/dealer-tiers-page.js')).update(fs.readFileSync('ui/worldcup-core.js')).update(fs.readFileSync('ui/feature-access.js')).update(fs.readFileSync('ui/personal-tiers.js')).update(fs.readFileSync('ui/personal-tiers.html')).update(fs.readFileSync(path.join(dist,'dealer-rankings.json'))).update(fs.readFileSync('dealer-rankings-build.cjs')).update(fs.readFileSync('ui/unit-worker.js')).update(fs.readFileSync('ui/unit-cache.js')).update(fs.readFileSync('dist/unit-calculation-version.js')).update(fs.readFileSync('ui/unit-tools.js')).update(fs.readFileSync('ui/unit-position-tools.js')).update(fs.readFileSync('ui/wall.html')).update(fs.readFileSync('ui/wall-page.js')).update(fs.readFileSync('ui/home.html')).update(fs.readFileSync('ui/updates.html')).update(fs.readFileSync('ui/patch-notes.json')).update(fs.readFileSync('ui/stages.html')).update(fs.readFileSync('ui/board.html')).update(fs.readFileSync('ui/battle-replay.js')).update(fs.readFileSync('ui/battle-worker.js')).update(fs.readFileSync('ui/battle-replay.css')).update(fs.readFileSync('ui/portal.css')).update(fs.readFileSync('ui/portal.js')).update(fs.readFileSync('ui/stages-page.js')).update(fs.readFileSync('ui/account-ui.js')).update(fs.readFileSync('ui/account-board-ui.js')).update(fs.readFileSync('ui/account.css')).update(fs.readFileSync(path.join(dist,'board-presets.js'))).update(fs.readFileSync(path.join(dist,'board-app.js'))).update(fs.readFileSync(path.join(dist,'index.html'))).update(fs.readFileSync(path.join(dist,'board.css'))).update(fs.readFileSync(path.join(dist,'responsive.css'))).update(fs.readFileSync(path.join(dist,'ko.json'))).update(fs.readFileSync(path.join(dist,'rankings.js'))).update(fs.readFileSync(path.join(dist,'rankings.css'))).update(fs.readFileSync('ui/rank-ui.js')).update(fs.readFileSync('ui/ranking-result.js')).update(fs.readFileSync('ui/ranking-page.js')).update(fs.readFileSync('ui/ranking.html')).digest('hex').slice(0,16);fs.writeFileSync(path.join(dist,'sw.js'),fs.readFileSync('ui/sw.js','utf8').replaceAll('__VERSION__',assetVersion));
const weeklyVersion=crypto.createHash('sha256').update(assetVersion).update(fs.readFileSync('ui/weekly-page.js')).update(fs.readFileSync('ui/weekly-rules.js')).update(fs.readFileSync('ui/puzzle-ranking.js')).digest('hex').slice(0,16);
fs.writeFileSync(path.join(dist,'weekly-puzzle/index.html'),fs.readFileSync('ui/weekly.html','utf8').replace(/((?:src|href)="\/[^"]+)"/g,'$1?v='+weeklyVersion+'"'));
fs.writeFileSync(path.join(dist,'rankings/index.html'),fs.readFileSync('ui/puzzle-ranking.html','utf8').replace(/((?:src|href)="\/[^"]+\.(?:css|js)")/g,match=>match.slice(0,-1)+'?v='+weeklyVersion+'"'));
for(const entry of ['upgrade/index.html','fortune/index.html','rankings/achievements/index.html','achievements/index.html','account/index.html','research/index.html','growth/index.html','diagnosis/index.html','guide/index.html','decks/index.html','index.html','lab/index.html','giant/index.html','stages/index.html','wall/index.html','units/index.html','dealer-tiers/index.html','dealer-tiers/create/index.html','admin/index.html','gem-tiers/index.html','gem-tiers/create/index.html','updates/index.html']){const entryPath=path.join(dist,entry);fs.writeFileSync(entryPath,fs.readFileSync(entryPath,'utf8').replace(/<script src="\/workspace-shell\.js" defer><\/script>/g,'').replace('<head>','<head><link rel="stylesheet" href="/gem-info.css"><script src="/gem-info.js" defer></script><link rel="stylesheet" href="/workspace-shell.css"><script src="/dealer-conditions.js" defer></script><script src="/dealer-tools.js" defer></script><script src="/dealer-recommendations.js" defer></script><script src="/shared-calculation-version.js" defer></script><script src="/shared-results.js" defer></script><script src="/compute-pool.js" defer></script><script src="/workspace-shell.js" defer></script>').replace('</head>','<link rel="stylesheet" href="/design-system.css"><script src="/feature-access.js" defer></script><script src="/design-shell.js" defer></script><link rel="stylesheet" href="/research-focus.css"><script src="/research-bridge.js" defer></script></head>').replace(/(src|href)="\/(upgrade-core\.js|upgrade-store\.js|upgrade-page\.js|upgrade\.css|fortune-export\.js|fortune\.js|fortune\.css|gem-tier-icons\.js|growth-experience\.js|growth-experience\.css|research-audit\.js|research\.js|research\.css|research-bridge\.js|research-focus\.css|guide-board\.js|journey-core\.js|journey-page\.js|journey-worker\.js|journey\.css|dealer-conditions\.js|unit-calculation-version\.js|unit-cache\.js|dealer-tools\.js|dealer-recommendations\.js|design-system\.css|design-shell\.js|dashboard\.js|gem-info\.js|gem-info\.css|shared-calculation-version\.js|shared-results\.js|compute-pool\.js|recovery-tools\.js|workspace-shell\.js|workspace-shell\.css|mobile-board\.js|board-convenience\.js|board-range-tools\.js|units\.css|units-page\.js|feature-access\.js|worldcup-core\.js|admin\.js|dealer-tiers\.css|dealer-tiers-page\.js|personal-tiers\.js|unit-worker\.js|unit-tools\.js|wall-page\.js|wall-tools\.js|portal\.css|portal\.js|stages-page\.js|stage-compare\.js|stage-compare-ui\.js|stage-tools\.js|eggby-tools\.js|clara-tools\.js|account-ui\.js|account\.css|pressure-tools\.js|rank-ui\.js|ranking-page\.js|ranking-result\.js|rankings\.js|rankings\.css|engine\.js|gem-tools\.js|board-presets\.js|board-app\.js|battle-replay\.js|battle-replay\.css|board\.css|responsive\.css|optimizer-core\.js)"/g,(_,attr,file)=>attr+'="/'+file+'?v='+assetVersion+'"'));}
const summary={files:fs.readdirSync(path.join(dist,'_next/static/immutable/chunks')).length,units:Object.keys(data.UNITS).length,demons:ds.DEMONS.length,gems:ds.GEMS.length};
console.log(JSON.stringify(summary));

// Leaderboard identity changes only for an explicit season; calculation/cache versions remain separate.
const rankingRevision=JSON.parse(fs.readFileSync('ranking-season.json','utf8')).revision;
const calculationRevision=crypto.createHash('sha256').update(revision).update(fs.readFileSync('ui/board-presets.js')).digest('hex').slice(0,24);
const rankingCatalog={revision:rankingRevision,calculationRevision,targets:load(1503).TARGETS.filter(t=>t.type.includes('Boss')).map(t=>({id:t.id,mode:t.mode,name:load(1503).targetName(t).replace(/Final boss/g,'최종 보스').replace(/Colossal Giant/g,'거대 거인').replace(/Boss/g,'보스')}))};
fs.mkdirSync('server',{recursive:true});
fs.writeFileSync('server/ranking-catalog.mjs','export const catalog='+JSON.stringify(rankingCatalog)+';\n');
fs.writeFileSync(path.join(dist,'ranking-catalog.json'),JSON.stringify(rankingCatalog));
const accessRoutes=[...new Set(['/api/*','/admin','/admin/*',...require('./server/feature-catalog.cjs').features.flatMap(feature=>(feature.pages||[]).flatMap(page=>page==='/'?['/','/index.html']:[page,page+'/*']))])];
const functionRoutes=accessRoutes.filter(route=>!accessRoutes.some(other=>other!==route&&other.endsWith('*')&&route.startsWith(other.slice(0,-1))));
fs.writeFileSync(path.join(dist,'_routes.json'),JSON.stringify({version:1,include:functionRoutes,exclude:[]}));

fs.cpSync('ui/assets',path.join(dist,'assets'),{recursive:true});

// Keep the server ballot allowlist aligned with the browser roster.
require('./dist/engine.js');fs.writeFileSync('server/tier-roster.mjs','export const roster='+JSON.stringify(globalThis.CoopData.demonsIn('supreme').map(d=>d.slug))+';\n');

// Share the engine's validation catalog with the public guide API.
const guideCatalog={units:Object.fromEntries(CoopData.DEMONS.map(d=>[d.slug,CoopData.maxLevelFor(d.slug)])),gems:CoopData.GEMS.map(g=>g.id),grades:CoopData.GRADES,targets:CoopTargets.TARGETS.map(t=>t.id),tiles:[...CoopGeometry.tilesOf('you'),...CoopGeometry.tilesOf('partner')].map(t=>t.row+':'+t.col),lastWave:Object.fromEntries(['hard','hell','abyss','deepsea'].map(mode=>[mode,CoopTargets.lastWave(mode)])),accountKeys:[...Object.keys(CoopEngine.DEFAULT_PARAMS),'pressureExplicit']};
fs.writeFileSync('server/guide-catalog.mjs','export const catalog='+JSON.stringify(guideCatalog)+';\n');

require('./build-mobile-assistant.cjs');
// Restore the chosen theme before rendering every shared-shell page.
for(const relative of fs.readdirSync(dist,{recursive:true})){
 if(!relative.endsWith('.html'))continue;
 const file=path.join(dist,relative),html=fs.readFileSync(file,'utf8');
 if(!html.includes('/design-shell.js'))continue;
 fs.writeFileSync(file,html.replace('<head>','<head><script src="/site-themes.js?v='+assetVersion+'"></script>').replace('</head>','<link rel="stylesheet" href="/site-themes.css?v='+assetVersion+'"></head>'));
}


fs.writeFileSync('server/gem-tier-roster.mjs','export const roster='+JSON.stringify(globalThis.CoopData.GEMS.map(g=>g.id))+';\n');
