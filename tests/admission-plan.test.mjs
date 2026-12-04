import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAdmissionPlan,initialPlan,planCalendar,planStepReady,schoolFinishYear} from '../src/admission-plan.mjs';

const today='2026-12-03';
const route={entryAfter:11,tests:{ENGLISH:{status:'required'},UNT:{status:'required'}},
  deadlines:[
    {id:'real',cycle:'2030/31',status:'confirmed',date:'2029-11-15'},
    {id:'old',cycle:'2029/30',status:'confirmed',date:'2028-11-15'},
    {id:'past',cycle:'2030/31',status:'confirmed',date:'2026-11-01'},
    {id:'historical',cycle:'2030/31',status:'historical',date:'2029-11-01'}
  ]};

test('plan spans actual school years and excludes historical, expired and different intake deadlines',()=>{
  const answers={...initialPlan('8'),step:1,intake:'2030',english:'ready',exams:'start',funding:'aid'};
  assert.equal(schoolFinishYear(today,'8',11),2030);
  assert.equal(planStepReady({...answers,intake:'2029'},route,today),false);
  assert.equal(planStepReady(answers,route,today),true);
  const result=buildAdmissionPlan(route,answers,today);
  assert.deepEqual(result.blocks.map(x=>[x.grade,x.year]),[[8,2027],[9,2028],[10,2029],[11,2030]]);
  assert.match(result.blocks[0].tasks.join(' '),/English evidence/);
  assert.match(result.blocks[2].tasks.join(' '),/scholarships/);
  assert.deepEqual(result.deadlines.map(d=>d.id),['real']);
  assert.equal(result.closed,1);
});

test('later intake keeps school preparation and adds a separate application period',()=>{
  const result=buildAdmissionPlan(route,{...initialPlan('11'),intake:'2028'},today);
  assert.equal(result.blocks[0].grade,11);
  assert.match(result.blocks[0].tasks.join(' '),/diploma/);
  assert.equal(result.blocks[1].grade,null);
  assert.match(result.blocks[1].tasks.join(' '),/Submit/);
  assert.equal(result.deadlines.length,0);
});

test('activities follow the subject, grade and preferences, with verified portfolio requirements handled separately',()=>{
  const art={...route,p:{field:'Arts & design'},tests:{PORTFOLIO:{status:'required'}}};
  const answers={...initialPlan('8'),intake:'2030'};
  const [start,develop,,finish]=buildAdmissionPlan(art,answers,today).blocks;
  assert.equal(start.exams[0].status,'required');
  assert.match(start.exams[0].detail,/lists a portfolio requirement/);
  assert.match(start.activities.join(' '),/Keep sketches/);
  assert.match(develop.activities.join(' '),/school or local Olympiad/);
  assert.match(finish.activities.join(' '),/essay, interview or portfolio/);
  assert.ok(!finish.tasks.some(task=>task.includes('exam route')));
  const result=buildAdmissionPlan(route,{...initialPlan('11'),intake:'2028',activities:'competitions'},today);
  assert.match(result.blocks[0].activities.join(' '),/eligibility and registration/);
  assert.match(result.blocks[1].activities.join(' '),/two or three examples/);
  assert.doesNotMatch(result.blocks.flatMap(block=>block.activities).join(' '),/portfolio requirement/);
});

test('calendar uses date-only events and escapes and folds translated text',()=>{
  const file=planCalendar([route.deadlines[0]],{stamp:'20261203T000000Z',
    label:()=>('Поступление, программа; курс '.repeat(8)),description:()=> 'First\nSecond'});
  assert.match(file,/DTSTART;VALUE=DATE:20291115/);
  assert.match(file,/DESCRIPTION:First\\nSecond/);
  assert.ok(file.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
  assert.match(file.replaceAll('\r\n ',''),/Поступление\\, программа\\;/);
});

test('NUET financial support follows English evidence and the regular offer',()=>{
  const nuet={...route,prerequisiteRouteIds:['regular-gpa'],tests:{
    ENGLISH:{status:'required',detail:'IELTS or equivalent TOEFL'},
    IELTS:{status:'alternative'}, SAT:{status:'not_required'}, NUET:{status:'required',detail:'120 total'}
  }};
  const {blocks}=buildAdmissionPlan(nuet,{...initialPlan('10'),intake:'2028'},today);
  assert.deepEqual(blocks[0].exams.map(exam=>exam.label),['English evidence']);
  assert.deepEqual(blocks[1].exams.map(exam=>exam.label),['NUET']);
  assert.ok(blocks[1].tasks.findIndex(task=>task.includes('regular admission offer'))<
    blocks[1].tasks.findIndex(task=>task.includes('separate financial-support application')));
});
