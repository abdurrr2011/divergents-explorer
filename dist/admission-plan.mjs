import {deadlineState} from './logic.mjs';

export const planSteps = ['Your school timeline', 'Your preparation', 'Your funding plan'];
export const activityOptions = [
  ['balanced','A mix of activities'], ['projects','Projects and portfolio'],
  ['competitions','Olympiads and competitions'], ['community','Clubs and community activities']
];
export const localToday = () => new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Aqtobe',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

export function initialPlan(grade='', routeId='') {
  return {step:0, routeId, grade, schoolDate:'', intake:'', english:'', exams:'', documents:'', funding:'', activities:'balanced'};
}

export function planFromFit(grade, routeId, {budget, currency, funding}) {
  return {
    ...initialPlan(grade, routeId),
    step:1,
    funding:funding ? 'aid' : budget !== '' ? 'budget' : funding === '' ? 'unsure' : '',
    budget:budget === '' ? null : {amount:Number(budget), currency, period:'year'}
  };
}

export function schoolFinishYear(today, grade, entryAfter) {
  return Number(today.slice(0,4)) + (today.slice(5,7) >= '09' ? 1 : 0) + Math.max(0, entryAfter - Number(grade));
}

export function planStepReady(plan, route, today) {
  switch(plan.step) {
    case 1: return !!route && /^[789]$|^1[01]$/.test(plan.grade) &&
      plan.intake !== '' && Number.isInteger(Number(plan.intake)) &&
      Number(plan.intake) >= schoolFinishYear(today, plan.grade, route.entryAfter) && Number(plan.intake) <= 2050;
    case 2: return !!(plan.english && plan.exams && plan.documents);
    case 3: return !!plan.funding;
    default: return false;
  }
}

const projectIdeas = {
  Technology:'Build a small app or analyse a public dataset. Save a demo and explain what you learned.',
  Engineering:'Sketch and test a simple model. Record what worked and what you would change.',
  'Health & life sciences':'Try a school science project with a teacher. Write up your observations and conclusions.',
  'Arts & design':'Create a short design or art series. Keep sketches and show how your work developed.',
  'Business & economics':'Compare prices or costs for a small idea. Use a spreadsheet to explain your assumptions.',
  'Social sciences':'Research a local issue using public sources and write a short evidence-based brief.'
};

function addActivities(route, focus, firstGrade, blocks) {
  const start = blocks[0].activities;
  const develop = (blocks[1]?.grade ? blocks[1] : blocks[0]).activities;
  const finish = blocks.at(-1).activities;
  const project = projectIdeas[route.p?.field] || 'Choose a question in your subject and make a small project you can explain.';
  const portfolio = route.tests.PORTFOLIO?.status;
  if (portfolio === 'required' || portfolio === 'alternative') {
    start.push(portfolio === 'required'
      ? 'This route lists a portfolio requirement. Check the brief, file formats and submission date for your intake.'
      : 'A portfolio is one accepted option on this route. Check when it applies and review the official brief.');
  }
  if (focus !== 'competitions' && focus !== 'community') start.push(project);
  if (focus === 'community') start.push('Pick one school club or community activity related to your interests. Take on a small role you can sustain.');
  if (focus === 'balanced' || focus === 'competitions') {
    const competition = firstGrade <= 9
      ? 'Ask a teacher about a school or local Olympiad. Try a few past problems before deciding whether to join.'
      : 'Find one relevant Olympiad, contest or school showcase. Check eligibility and registration, then plan time to prepare.';
    (focus === 'competitions' ? start : develop).push(competition);
  }
  if (focus === 'projects') develop.push('Ask a teacher for feedback on a draft. Finish one piece and keep notes on what you improved.');
  if (focus === 'competitions') develop.push('Save your solutions or feedback and apply one thing you learned in a small project.');
  if (focus === 'community') develop.push('Keep a short record of what you contributed and what changed. Ask your club leader for feedback.');
  develop.push('Keep a private folder with your best work, dates, your role and any feedback or results.');
  finish.push('Pick two or three examples you can explain. Use them in an essay, interview or portfolio if the programme asks for them.');
}

export function buildAdmissionPlan(route, answers, today) {
  const schoolDate = answers.schoolDate || today;
  const {grade, intake, english, exams, documents, funding} = answers;
  const first = Number(grade), last = Math.max(first,route.entryAfter);
  const blocks = Array.from({length:last-first+1},(_,i)=>({grade:first+i,tasks:[],activities:[]}));
  const now = blocks[0].tasks;
  const prep = blocks[Math.max(0,blocks.length-2)].tasks;
  if (Number(intake) > schoolFinishYear(schoolDate,grade,route.entryAfter)) {
    blocks.push({grade:null,tasks:['Before your planned intake, recheck current rules, fees and dates.'],activities:[]});
  }
  addActivities(route, answers.activities || 'balanced', first, blocks);
  const apply = blocks.at(-1).tasks;
  now.push('Check whether your diploma is accepted for this route.');
  if (route.prerequisiteRouteIds?.length) now.push('Check the prerequisite admission option before planning separate tests or funding.');
  now.push('Check which school subjects matter for this programme.');
  if (route.tests.ENGLISH?.status !== 'not_required') {
    now.push(english==='ready' ? 'Check whether your English evidence is accepted and valid for your intake.' :
      'Build your English skills and check which proof the programme accepts.');
  }
  if (Object.entries(route.tests).some(([key,value])=>!['ENGLISH','PORTFOLIO'].includes(key)&&['required','alternative'].includes(value.status))) {
    prep.push(exams==='ready' ? 'Check score validity and how to send your results.' :
      'Choose the exam route that applies to you and check registration dates.');
  } else prep.push('Confirm any exams, interviews or portfolios for your intake.');
  prep.push(documents==='ready' ? 'Review your documents and check which need official copies or translations.' :
    'Start gathering your transcript, diploma and any required documents.');
  prep.push(funding==='aid' ? 'Check scholarships, eligibility and separate application dates.' :
    'Build a budget for tuition, fees, housing and travel.');
  apply.push('Submit the application and required documents through the official portal.');
  apply.push('Track your offer and check enrolment, housing and travel steps if applicable.');
  for (const block of blocks) {
    block.year = block.grade ? schoolFinishYear(schoolDate, grade, block.grade) : Number(intake);
    if (!block.tasks.length) block.tasks.push('Review your subject choices and progress towards the entry requirements.');
  }
  if (funding==='unsure') prep.push('Compare the full cost with available scholarships before deciding how to pay.');
  const confirmed = route.deadlines.filter(d=>deadlineState(d,Number(intake))==='Confirmed for selected cycle');
  const deadlines = confirmed.filter(d=>d.date>=today).sort((a,b)=>a.date.localeCompare(b.date));
  return {blocks,deadlines, closed:confirmed.length-deadlines.length};
}

const icsText = value => String(value).replaceAll('\\','\\\\').replace(/\r\n|\r|\n/g,'\\n').replaceAll(',','\\,').replaceAll(';','\\;');

function foldLine(line) {
  const encoder = new TextEncoder();
  let output='', bytes=0;
  for (const char of line) {
    const size=encoder.encode(char).length;
    if(bytes+size>75){output+='\r\n ';bytes=1;}
    output+=char;bytes+=size;
  }
  return output;
}

export function planCalendar(deadlines, {stamp, label, description}) {
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Divergents//Admission plan//EN','CALSCALE:GREGORIAN',
    ...deadlines.flatMap(d=>['BEGIN:VEVENT',`UID:${encodeURIComponent(d.id)}@divergents-explorer`,
      `DTSTAMP:${stamp}`,`DTSTART;VALUE=DATE:${d.date.replaceAll('-','')}`,
      `SUMMARY:${icsText(label(d))}`,`DESCRIPTION:${icsText(description(d))}`,'END:VEVENT']),
    'END:VCALENDAR',''].map(foldLine).join('\r\n');
}
