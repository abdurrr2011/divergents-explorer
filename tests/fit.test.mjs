import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCatalogue} from '../scripts/catalogue.mjs';
import {enrich} from '../src/logic.mjs';
import {subjectMatches} from '../src/subjects.mjs';
import {findUniversityFits} from '../src/fit-logic.mjs';
import {newFit} from '../src/fit-view.mjs';

const routes=enrich(await loadCatalogue());
const fit=options=>findUniversityFits(routes,{...newFit().answers,...options});

test('worldwide discovery represents eligible regions and never repeats an institution',()=>{
  const {matches}=fit({});
  assert.equal(matches.length,9);
  assert.equal(new Set(matches.map(match=>match.route.i.id)).size,9);
  assert.equal(new Set(matches.map(match=>match.region)).size,7);
});

test('subject, region, teaching language, and entry stage stay hard constraints',()=>{
  const {matches}=fit({subject:'topic-data',regions:['Europe'],language:'English'});
  assert.ok(matches.length);
  assert.ok(matches.every(({route,region})=>region==='Europe'&&route.entryAfter===11&&
    route.p.languages.includes('English')&&subjectMatches(route.p,'topic-data')));
  assert.equal(fit({subject:'topic-data',stage:'9'}).matches.length,0);
  assert.ok(fit({stage:'',pathway:'college',regions:['Kazakhstan']}).matches.some(match=>match.route.entryAfter===9));
  assert.ok(fit({regions:['UK'],pathway:'foundation'}).matches.every(match=>match.code==='GB'&&match.route.pathway==='foundation'));
  const college=fit({regions:['Kazakhstan'],stage:'9'}).matches;
  assert.ok(college.length&&college.every(match=>match.route.entryAfter===9));
});

test('budget comparison keeps currencies and academic periods separate and does not promise aid',()=>{
  const rs=routes.filter(route=>route.i.id==='ex-inst-asu');
  const options={...newFit().answers,budget:'1',currency:'USD',funding:'living'};
  const [match]=findUniversityFits(rs,options).matches;
  assert.equal(match.cost,'above');
  assert.equal(match.award.coverage,'partial');
  assert.equal(match.aidFits,false);
  assert.equal(match.group,'explore');
  assert.equal(findUniversityFits(rs,{...options,currency:'KZT'}).matches[0].cost,'above');
  assert.equal(findUniversityFits(rs,{...options,currency:'XTS'}).matches[0].cost,'uncompared');
});

test('ordered priorities stop at five and can be removed and re-added',async()=>{
  const {togglePriority}=await import('../src/fit-priorities.mjs');
  const first=['research','projects','placements','campus','cost'];
  assert.deepEqual(togglePriority(first,'size'),first);
  assert.deepEqual(togglePriority(togglePriority(first,'projects'),'size'),['research','placements','campus','cost','size']);
});

test('funding levels distinguish limited living support from a full scholarship',()=>{
  const base=routes.find(route=>route.i.id==='ex-inst-asu');
  const route={...base,awards:[{coverage:'tuition_limited_support'}]};
  const options={...newFit().answers};
  assert.equal(findUniversityFits([route],{...options,funding:'living'}).matches[0].aidFits,true);
  assert.equal(findUniversityFits([route],{...options,funding:'full'}).matches[0].aidFits,false);
});
