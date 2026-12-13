'use strict';
const A = require('node:assert/strict');
const E = require('./ui/equipment-core.js');
const close = (a,b) => A(Math.abs(a-b) < 1e-8);
for (let l = 1; l <= 15; l++) {
  const row = E.odds(l);
  close(row.reduce((a, x) => a + x.percent, 0), 100);
  A(row.every(({ rank,percent }) => rank >= 0 && rank < 20 && percent > 0));
}
A.equal(E.odds(16), null);
A.deepEqual([2,3,4,5,6].map(E.threshold), [0,200,600,1200,2000]);
A.deepEqual(E.progression(599), { level:3, elapsed:399, required:400, remaining:1 });
A.deepEqual(E.progression(600), { level:4, elapsed:0, required:600, remaining:600 });
A.equal(E.totalFromProgress(5, 123), 1323);
A.throws(() => E.totalFromProgress(2,200), /199회/);
A.equal(E.cost(1),50); A.equal(E.cost(100),500); A.equal(E.cost(102),600);
A.equal(E.maxAffordable(621,500),102); A.equal(E.maxAffordable(500,97),10);
A.equal(E.maxAffordable(500,97,true),0);
A.equal(E.CATALOG[0][19].flat, 13000);
A.equal(E.CATALOG[1][19].bonus, 200);
const baseC = { total:199, equipped:0, base:10710 };
const baseH = { total:0, equipped:6, base:51000 };
const c = E.track(0,baseC);
close(c.improve[1], .3915);
close(c.improve[2], 1 - .6085 * .531);
const opt = E.optimize({wallet:500,cannon:baseC,tank:baseH,objective:'attack'});
A.equal(opt.tracks[0].draws,100);
A.deepEqual(opt.tracks[0].intervals,[{level:2,draws:1},{level:3,draws:99}]);
A.equal(opt.best.used,500);
A.equal(opt.tracks[1].draws,0);
const ready = E.optimize({wallet:621,cannon:{...baseC,equipped:8,total:0},tank:baseH});
A.equal(ready.best.used,0);
A.equal(ready.tracks[1].unlock.level,3);
A.equal(ready.tracks[1].unlock.draws,201);
A.equal(ready.tracks[1].unlock.cost,1050);
const end = E.optimize({wallet:1000,cannon:{...baseC,total:E.CAP - 2},tank:{...baseH,total:E.CAP},objective:'attack'});
A.equal(end.tracks[0].draws,2); A.equal(end.tracks[0].end.level,16); A.equal(end.best.used,100);
A.equal(end.tracks[1].draws,0);
const o = {wallet:750,cannon:{...baseC,equipped:4},tank:{...baseH,equipped:2}};
const a = E.track(0,o.cannon), h = E.track(1,o.tank), best = E.optimize(o).best;
let brute = 1;
for (let x=0; x<=110; x++) for (let y=0; y<=110; y++) {
  if (E.cost(x)+E.cost(y) <= o.wallet) brute = Math.max(brute, a.expected[x] / a.before * h.expected[y] / h.before);
}
close(best.score, brute);
A(best.used <= o.wallet);
A.equal(E.optimize({wallet:20000,cannon:{...baseC,equipped:19},tank:{...baseH,equipped:19}}).best.used,0);
console.log('equipment: shared odds, progression, batch costs, boundary rolls, equipment baseline, exact budget search and cap OK');
