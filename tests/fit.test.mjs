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

test('a narrow Data Science search keeps exact matches and fills the list with distinct institutions elsewhere',()=>{
  const {matches, institutionCount, alternatives}=fit({
    subject:'topic-data',regions:['North America'],language:'English',stage:'11',pathway:'direct'
  });
  assert.equal(institutionCount,2);
  assert.equal(matches.length,2);
  assert.ok(matches.every(match=>match.region==='North America'));
  assert.equal(alternatives.length,7);
  assert.ok(alternatives.every(({route,region,reason})=>reason==='otherRegions'&&region!=='North America'&&
    route.p.languages.includes('English')&&route.entryAfter===11&&route.pathway==='direct'&&subjectMatches(route.p,'topic-data')));
  assert.equal(new Set([...matches,...alternatives].map(match=>match.route.i.id)).size,9);
  assert.equal(fit({subject:'topic-data',language:'English',stage:'11',pathway:'direct'}).alternatives.length,0);
});

test('related subjects are labeled and keep the selected entry and language requirements',()=>{
  const preferences={subject:'topic-databases',language:'English',stage:'11',pathway:'direct'};
  const {matches,alternatives}=fit(preferences);
  assert.equal(matches.length,0);
  assert.equal(alternatives.length,9);
  assert.ok(alternatives.every(({route,reason})=>reason==='relatedSubjects'&&
    route.p.languages.includes('English')&&route.entryAfter===11&&route.pathway==='direct'&&subjectMatches(route.p,'it')));
  assert.equal(fit({...preferences,stage:'9'}).alternatives.length,0);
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

test('at equal fit, routes with a verified price and an upcoming confirmed deadline rank first',async()=>{
  const {evidenceScore}=await import('../src/fit-logic.mjs');
  const today='2026-12-04';
  const base=routes.find(route=>route.i.country==='Kazakhstan'&&route.entryAfter===11);
  const make=(id,institution,amount,date)=>({...base,id,i:{...base.i,id:institution},
    tuition:{amount,currency:'KZT',period:'year',note:''},
    deadlines:date?[{id:`${id}-d`,routeIds:[id],status:'confirmed',date,cycle:'2027 intake'}]:[]});
  const bare=make('a-bare','inst-a',null,null);
  const priced=make('b-priced','inst-b',1000000,null);
  const both=make('c-both','inst-c',1000000,'2027-01-15');
  const passed=make('d-passed','inst-d',null,'2026-07-31');
  assert.equal(evidenceScore(both,today),2);
  assert.equal(evidenceScore(priced,today),1);
  assert.equal(evidenceScore(passed,today),0);
  const {matches}=findUniversityFits([bare,passed,priced,both],{...newFit().answers,regions:['Kazakhstan'],today});
  assert.deepEqual(matches.map(match=>match.route.id),['c-both','b-priced','a-bare','d-passed']);
  // A better fit still wins over evidence.
  const direct={...bare,id:'e-direct',i:{...base.i,id:'inst-e'},pathway:'direct'};
  const foundation={...both,pathway:'foundation'};
  const ranked=findUniversityFits([foundation,direct],{...newFit().answers,regions:['Kazakhstan'],today}).matches;
  assert.equal(ranked[0].route.id,'e-direct');
});
