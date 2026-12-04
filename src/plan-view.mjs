import {activityOptions,planSteps,planStepReady,schoolFinishYear,buildAdmissionPlan} from './admission-plan.mjs';
import {programmeName} from './programme-names.mjs';
import {money,testLabels} from './logic.mjs';

export function planView(plan,{routes,lang,e,today,sourceList,testsHtml,awardsHtml,dateText=date=>date}) {
  const route=routes.find(r=>r.id===plan.routeId);
  if(!plan.step || !route) return `<div class="page-body narrow plan-page"><section class="fit-form">
    <h1>My Admission Plan</h1>
    <p>Start with Fit Finder. Answer a few questions and choose a programme from your results to get a plan for your school years.</p>
    <button type="button" class="primary" data-action="page" data-page="fit">Open Fit Finder</button>
  </section></div>`;
  const programme=`<p><strong>${e(programmeName(route.p,lang))}</strong> · ${e(route.i.name)} · ${e(route.name)}</p>`;
  const choice=(name,label,options)=>`<label>${label}<select name="${name}"><option value="">Choose an answer</option>${options.map(([value,text])=>
    `<option value="${e(value)}" ${String(plan[name])===String(value)?'selected':''}>${e(text)}</option>`).join('')}</select></label>`;
  if(plan.step>planSteps.length){
    const result=buildAdmissionPlan(route,plan,today);
    return `<div class="page-body narrow plan-page">
      <h1>My Admission Plan</h1>
      ${programme}
      <p><strong>Planned entry year:</strong> ${e(plan.intake)}</p>
      <p>Preparation steps are suggestions. Check the official sources before applying.</p>
      <p>Check how this programme considers projects, competitions or other activities. Choose one activity you can do well and keep up with.</p>
      <section class="plan-section"><h2>Next action</h2><p>${e(route.nextAction)}</p></section>
      <button type="button" class="secondary" data-action="plan-edit">Edit answers</button>
      ${Number(plan.grade)>route.entryAfter?'<p>Confirm that the college accepts applicants who have already passed the listed entry grade.</p>':''}
      <ol class="plan-timeline">${result.blocks.map(b=>`<li><h2>${b.grade?`Grade ${b.grade}`:'Before the planned intake'} <small>· ${b.grade?`${b.year-1}/${b.year}`:b.year}</small></h2><ul>${b.tasks.map(task=>`<li>${task}</li>`).join('')}</ul>
      ${b.exams.length?`<h3>Published requirements to verify</h3><ul class="plan-requirements">${b.exams.map(exam=>`<li><strong>${e(exam.label)}</strong> <span class="status ${exam.status}">${testLabels[exam.status]}</span>${exam.detail?` <span>${e(exam.detail)}</span>`:''}</li>`).join('')}</ul>`:''}
      ${b.activities.length?`<h3>Projects and activities</h3><ul>${b.activities.map(task=>`<li>${task}</li>`).join('')}</ul>`:''}</li>`).join('')}</ol>
      <section class="plan-section"><h2>Confirmed deadlines</h2>
      ${result.deadlines.length?`<ul>${result.deadlines.map(d=>`<li><time datetime="${e(d.date)}" data-no-i18n>${e(dateText(d.date))}</time> · ${e(d.label)}${d.time?` · ${e(d.time)}${d.timezone?' · '+e(d.timezone):''}`:''}${sourceList(d.sourceIds)}</li>`).join('')}</ul>
      <button type="button" class="primary" data-action="plan-calendar">Download calendar (.ics)</button><p>Open the downloaded file in your calendar. Dates import as all-day reminders. Check the official closing time.</p>`:'<p>No upcoming confirmed dates for this intake. Check the official sources for updates.</p>'}
      ${result.closed?'<p>Some confirmed deadlines for this intake have already passed.</p>':''}</section>
      <details class="plan-section"><summary>Admission requirements and exams</summary><p>${e(route.eligibility)}</p><p>${e(route.recognition)}</p><p>${e(route.subjects)}</p>${testsHtml(route)}</details>
      <details class="plan-section"><summary>Costs and scholarships</summary>${plan.budget? `<p><strong>Budget from Fit Finder:</strong> ${e(money(plan.budget,lang))}</p>`:''}<p>${e(money(route.tuition,lang))} · ${e(route.tuition.note)}</p><p>${e(route.mandatoryFees)}</p><p>${e(route.living)}</p>${awardsHtml(route)}</details>
      <section class="plan-section"><h2>Official sources</h2>${sourceList([...new Set([...route.p.sourceIds,...route.sourceIds])])}</section>
    </div>`;
  }
  const readiness=[['start','I need to start'],['progress','In progress'],['ready','Ready to verify'],['unsure','Not sure yet']];
  const min=plan.grade?schoolFinishYear(today,plan.grade,route.entryAfter):Number(today.slice(0,4));
  const total=plan.step<3 && plan.funding ? planSteps.length-1 : planSteps.length;
  const last=plan.step===total;
  const fields=[
    ()=>choice('grade','What grade are you in now?',[7,8,9,10,11].map(n=>[n,`Grade ${n}`]))+
      choice('intake','Planned entry year',Array.from({length:Math.max(0,2051-min)},(_,i)=>[min+i,min+i])),
    ()=>choice('english','English preparation',readiness)+choice('exams','Exam or portfolio preparation',readiness)+choice('documents','School documents',readiness)+
      choice('activities','What would you like to focus on?',activityOptions),
    ()=>choice('funding','How will you pay for your studies?',[['aid','I will look for scholarships'],['budget','I will plan a budget'],['unsure','Not sure yet']])
  ];
  return `<div class="page-body narrow plan-page"><form id="plan-form" class="fit-form">
    <p>My Admission Plan · ${plan.step} / ${total}</p>
    <progress aria-label="Question progress" value="${plan.step}" max="${total}"></progress>
    <h1 id="plan-question" tabindex="-1">${planSteps[plan.step-1]}</h1>
    ${programme}
    <div class="fit-fields">${fields[plan.step-1]()}</div>
    <p class="plan-storage-note">Your answers stay in this browser.</p>
    <div class="fit-actions"><button type="button" class="secondary" data-action="plan-back">${plan.step===1?'Back to Fit Finder':'Back'}</button>
    <button type="submit" class="primary" ${planStepReady(plan,route,today)?'':'disabled'}>${last?'Build my plan':'Continue'}</button></div>
  </form></div>`;
}
