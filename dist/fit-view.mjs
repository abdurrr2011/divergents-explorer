import {schoolGradePicker} from './school-grade.mjs';
import {interests, interestTopics} from './interests.mjs';
import {budgetLevels, budgetPreset, fitCurrencies, rateDate, exchangeSource} from './fit-budget.mjs';
import {priorityCards} from './fit-priorities.mjs';
import {coverageLabels} from './logic.mjs';
import {findUniversityFits} from './fit-logic.mjs';
import {fitCountLabel, fitShownLabel} from './fit-i18n.mjs';

export const newFit = () => ({
  step: -1,
  answers: {
    subject: null, regions: [], language: null, budget: '', budgetChoice: null, currency: 'KZT',
    funding: null, priorities: [], skipPriorities: false, campus: '', stage: null, pathway: ''
  }
});

export function fitStepAnswered({step, answers}) {
  switch (step) {
    case 0: return answers.subject !== null;
    case 1: return answers.regions.length > 0 || answers.language !== null;
    case 2:
      if (answers.budgetChoice === 'custom') {
        return answers.budget.trim() !== '' && Number.isFinite(Number(answers.budget)) && Number(answers.budget) >= 0;
      }
      return answers.budgetChoice !== null || answers.funding !== null;
    case 3: return answers.priorities.length > 0 || answers.skipPriorities;
    case 4: return answers.stage !== null;
    default: return false;
  }
}

const titles = ['What would you like to study?', 'Where would you study?', 'What can you spend?',
  'What matters to you at university?', 'How would you enter?'];
export function restoreFit(stored) {
  const fit = newFit();
  if (!Number.isInteger(stored?.step) || stored.step < -1 || stored.step > titles.length) return fit;
  for (const [key, fallback] of Object.entries(fit.answers)) {
    const value = stored.answers?.[key];
    if (Array.isArray(fallback)) {
      if (Array.isArray(value)) fit.answers[key] = value.filter(item => typeof item === 'string');
    } else if (typeof value === typeof fallback || (fallback === null && typeof value === 'string')) {
      fit.answers[key] = value;
    }
  }
  if (!fitCurrencies.includes(fit.answers.currency)) fit.answers.currency = 'KZT';
  fit.step = stored.step;
  return fit;
}
const regions = ['Kazakhstan', 'Europe', 'UK', 'Asia', 'North America', 'Latin America', 'Africa', 'Oceania'];
const groupTitles = {core: 'Closest matches', value: 'Cost and funding options', learning: 'Learning opportunities', explore: 'Worth exploring'};

function select(name, label, options, current, escape, localized = false) {
  return `<label>${label}<select name="${name}">${current === null ? '<option value="" selected disabled>Choose an answer</option>' : ''}${options.map(([id, text]) =>
    `<option ${localized ? "data-no-i18n" : ""} value="${escape(id)}" ${id === current ? 'selected' : ''}>${escape(text)}</option>`).join('')}</select></label>`;
}

function questions(step, options) {
  const {answers: a, lang, escape: e} = options;
  const field = (key, label, values) => select(key, label, values, a[key], e);
  if (step === 0) {
    const topicOption = row => `<option data-no-i18n value="${row.id}" ${a.subject === row.id ? 'selected' : ''}>${e(row.labels[lang])}</option>`;
    return `<label>Study Subjects<select name="subject">${a.subject === null ? '<option value="" selected disabled>Choose an answer</option>' : ''}<option value="" ${a.subject === '' ? 'selected' : ''}>Still exploring</option>${interests.map(group =>
      `<optgroup label="${e(group.labels[lang])}">${topicOption(group)}${interestTopics.filter(row => row.parentId === group.id).map(topicOption).join('')}</optgroup>`).join('')}</select></label>`;
  }
  if (step === 1) {
    return `<fieldset><legend>Regions</legend><p>Choose regions or a teaching language. Leave regions blank to search worldwide.</p>
      <div class="fit-regions">${regions.map(region =>
        `<label><input type="checkbox" name="regions" value="${region}" ${a.regions.includes(region) ? 'checked' : ''}> <span>${region === 'UK' ? 'United Kingdom' : region}</span></label>`).join('')}</div></fieldset>
      ${field('language', 'Teaching language', [['','Any language'], ...['English','Kazakh','Russian','German','Spanish','Japanese'].map(l => [l,l])])}`;
  }
  if (step === 2) {
    const display = new Intl.DisplayNames(lang, {type:'currency'});
    const format = new Intl.NumberFormat(lang, {style:'currency', currency:a.currency, maximumFractionDigits:0});
    const currencies = ['KZT','USD','EUR', ...fitCurrencies.filter(code => !['KZT','USD','EUR'].includes(code))];
    const date = rateDate(a.currency);
    const card = (id, text) => `<button type="button" class="fit-choice" data-action="fit-budget" data-id="${id}" aria-pressed="${a.budgetChoice === id}">${text}</button>`;
    const presets = budgetLevels.map(level => {
      const amount = budgetPreset(level, a.currency);
      return amount === null ? '' : card(String(level), `<strong data-no-i18n>${lang === "kk" ? `${e(format.format(amount))} дейін` : `${lang === "ru" ? "До" : "Up to"} ${e(format.format(amount))}`}</strong>`);
    }).join('');
    return `${select('currency', 'Currency', currencies.map(code => [code, display.of(code) === code ? code : `${display.of(code)} (${code})`]), a.currency, e, true)}
      <fieldset><legend>Annual budget including living costs</legend>
        <div class="fit-choice-grid">${presets}</div>
        <div class="fit-choice-grid fit-budget-extra">${card('custom','Enter your own amount')}${card('','Not sure yet')}</div>
        ${a.budgetChoice === 'custom' ? `<label>Your annual budget<input type="number" name="budget" value="${e(a.budget)}" min="0" step="any" inputmode="decimal"></label>` : ''}
      </fieldset>
      ${field('funding', 'Funding preference', [['','No preference'], ['partial','Partial tuition aid is enough'], ['tuition','Need full tuition coverage'], ['living','Need tuition and some living support'], ['full','Need tuition and basic living costs covered']])}
      <p>${presets ? `Approximate conversions${date ? ` · ${date}` : ''} · <a data-no-i18n href="${exchangeSource}" target="_blank" rel="noopener noreferrer">Frankfurter ↗</a>` : 'Reference rate unavailable. You can enter your own amount.'}</p>
      <p>We compare annual tuition where exchange rates are available. Check fees and living costs separately.</p>`;
  }
  if (step === 3) {
    return `<p>Choose up to five priorities in order of importance. Select a card again to remove it.</p>
      <p aria-live="polite"><strong>${a.priorities.length} / 5</strong></p>
      <div class="fit-choice-grid">${priorityCards.map(([id, icon, title, description]) => {
        const rank = a.priorities.indexOf(id) + 1;
        return `<button type="button" class="fit-choice fit-priority" data-action="fit-priority" data-id="${id}" aria-pressed="${!!rank}" aria-disabled="${!rank && a.priorities.length >= 5}">
          <span aria-hidden="true">${icon}</span><span><strong>${title}</strong><small>${description}</small></span>${rank ? `<b class="fit-rank">${rank}</b>` : ''}</button>`;
      }).join('')}</div>
      <button type="button" class="fit-choice" data-action="fit-priority" data-id="none" aria-pressed="${a.skipPriorities}">No preference</button>
      ${a.priorities.includes('campus') ? field('campus', 'Preferred campus setting', [['','No preference'], ['city','Close to a city centre'], ['campus','Campus with its own grounds']]) : ''}
      <p>Size, climate and student life are research prompts until the catalogue has comparable information.</p>`;
  }
  return `${schoolGradePicker(options.grade)}
    ${field('stage', 'When would you like to start college or university?', [['','Show both pathways'],['9','After Grade 9'],['11','After Grade 11']])}
    ${field('pathway', 'Admission pathway', [['','Any pathway'], ['direct','Direct university entry'], ['foundation','Foundation year'], ['transfer','College transfer pathway'], ['college','College or vocational programme']])}
    <p>Check your planned intake and diploma requirements before applying.</p>`;
}

function affordabilitySummary(matches, {budget, funding}) {
  if (!matches.length || (budget === '' && !funding)) return '';
  const counts = {tuitionWithin:0, above:0, uncompared:0, awards:0};
  for (const item of matches) {
    counts[item.cost]++;
    if (item.aidFits) counts.awards++;
  }
  return `<section class="fit-affordability" aria-labelledby="fit-affordability-heading">
    <h2 id="fit-affordability-heading">Cost and funding for the matches shown</h2>
    ${budget !== '' ? `<ul>
      <li><strong>${counts.tuitionWithin}</strong> · <span>Annual tuition within budget</span></li>
      <li><strong>${counts.above}</strong> · <span>Annual tuition above budget</span></li>
      <li><strong>${counts.uncompared}</strong> · <span>Annual tuition needs checking</span></li>
    </ul><p>Housing, living costs and fees are separate. An award can change what you pay.</p>` : ''}
    ${funding ? (counts.awards ? `<p><strong>${counts.awards}</strong> · <span>Lists the award coverage you asked for. Check who qualifies.</span></p>` :
      '<p>None of these matches lists the award coverage you asked for.</p>') : ''}
  </section>`;
}

function results(state, {routes, routeCard, btn, lang, escape: e}) {
  const {matches, institutionCount, alternatives} = findUniversityFits(routes, state.answers);
  const {subject, regions, language, priorities, campus, funding, budget} = state.answers;
  const groups = {};
  for (const match of matches) (groups[match.group] ??= []).push(match);
  const note = match => {
    const reasons = [
      match.reason === 'otherRegions' && 'Your subject in another region.',
      match.reason === 'relatedSubjects' && 'A related subject.',
      subject && !match.reason && 'Offers your chosen subject.',
      match.learningFits && 'Documents your preferred learning opportunity.',
      match.campusFits && 'Matches your preferred campus setting.',
      match.aidFits && 'Lists an award with the coverage you prefer.',
      language && 'Lists your preferred teaching language.',
      regions.length && match.reason !== 'otherRegions' && 'In a region you selected.'
    ].filter(Boolean).slice(0,3);
    const budgetNote = {
      above: 'Estimated annual tuition alone exceeds your budget.',
      tuitionWithin: 'Estimated annual tuition alone fits your budget. Add fees and living costs.',
      uncompared: 'Comparable annual tuition or an exchange rate is unavailable.'
    };
    const fundingNote = match.award ? coverageLabels[match.award.coverage] : 'Scholarships to confirm';
    // The card keeps photo, institution, programme, price, nearest deadline, grant and actions.
    // Everything else opens under "More details" inside the card.
    return `${btn('plan-route','Plan for this programme','secondary fit-plan',`data-id="${e(match.route.id)}"`)}
      <details class="fit-more"><summary>Why it fits and what to check</summary><div class="fit-notes">
      ${reasons.length ? `<ul>${reasons.map(reason => `<li>${reason}</li>`).join('')}</ul>` : ''}
      <p><strong>Teaching language:</strong> ${e(match.route.p.languages.join(', '))}</p>
      <p><strong>Funding:</strong> ${e(fundingNote)}${match.award ? ' · Check award eligibility.' : ''}</p>
      ${match.award ? `<p>${e(match.award.benefits)}</p>` : ''}
      ${funding && !match.aidFits ? '<p>Your requested award coverage is unconfirmed.</p>' : ''}
      ${budget !== '' ? `<p>${budgetNote[match.cost]}</p>` : ''}
      ${match.learningFits ? `<p>${e(match.route.p.practical)}</p>` : ''}
      ${match.campusFact ? `<p>${e(match.campusFact.note)} <a href="${e(match.campusFact.url)}" target="_blank" rel="noopener noreferrer">Campus source ↗</a></p>` : campus && priorities.includes('campus') ? '<p>Campus setting to confirm.</p>' : ''}
      <p><strong>Check first:</strong> ${e(match.route.nextAction)}</p>
    </div></details>`;
  };
  return `<div class="page-body fit-results"><div class="fit-result-head"><div class="fit-head-copy"><h1>Your university fits</h1>
    <p>Compare your options, then pick a programme to build your admission plan.</p></div>
    <aside class="fit-summary"><p class="fit-count"><strong>${institutionCount}</strong><span data-no-i18n>${e(fitCountLabel(institutionCount, lang))}</span></p>
    ${matches.length && matches.length < institutionCount ? `<p class="fit-shown" data-no-i18n>${e(fitShownLabel(matches.length, lang))}</p>` : ''}
    ${priorities.some(key=>['size','climate','life'].includes(key)) ? `<p class="fit-check">Check separately: ${priorityCards.filter(([id])=>priorities.includes(id)&&['size','climate','life'].includes(id)).map(([, ,title])=>title).join(' · ')}</p>` : ''}
    <div class="fit-summary-actions">${btn('fit-edit','Edit answers','secondary')} ${btn('fit-reset','Start over','text-btn')}</div></aside>
    </div>${affordabilitySummary(matches, state.answers)}${matches.length ? Object.keys(groupTitles).filter(key => groups[key]?.length).map(key =>
      `<section class="fit-group"><h2>${groupTitles[key]}</h2><div class="results">${groups[key].map(match => routeCard(match.route, note(match))).join('')}</div></section>`).join('') :
      '<div class="empty"><h2>No matches for these choices yet</h2><p>Try a broader subject, another region, or any teaching language. Check that the entry pathway and school stage go together.</p></div>'}
    ${alternatives.length ? `<section class="fit-group fit-alternatives"><h2>More options to consider</h2><div class="results">${alternatives.map(match => routeCard(match.route, note(match))).join('')}</div></section>` : ''}
    ${matches.length || alternatives.length ? '<p class="fit-result-tip">Save two or three options, then compare costs, tests and deadlines.</p>' : ''}</div>`;
}

export function fitPage(state, options) {
  const {step} = state;
  const {btn} = options;
  if (step === titles.length) return results(state, options);
  if (step < 0) return `<section class="hero fit-landing"><div class="hero-content"><p class="hero-eyebrow">Worldwide university discovery</p><h1>Global University Fit Finder</h1>
    <p class="hero-subtitle">Find programmes that fit your interests, budget and way of learning.</p>
    ${btn('fit-next','Start the fit finder','primary')}
    <p class="fit-privacy">Five quick steps. Your answers stay in this browser.</p><ol class="fit-steps">${titles.map(title => `<li>${title}</li>`).join('')}</ol>
    <p class="fit-outcome">See up to nine institutions based on your answers.</p></div></section>`;
  return `<div class="page-body narrow"><form id="fit-form" class="fit-form">
    <p class="fit-step">Step ${step + 1} / ${titles.length}</p>
    <progress aria-label="Question progress" value="${step + 1}" max="${titles.length}"></progress>
    <div class="fit-meter" aria-hidden="true">${titles.map((_, i) => `<span class="${i < step ? 'done' : i === step ? 'now' : ''}"></span>`).join('')}</div>
    <h1 id="fit-question" tabindex="-1">${titles[step]}</h1>
    <div class="fit-fields">${questions(step, {...options, answers: state.answers})}</div>
    <div class="fit-actions">${btn('fit-back','Back','secondary')}<button class="primary" type="submit" ${fitStepAnswered(state) ? '' : 'disabled'}>${step === titles.length - 1 ? 'See my matches' : 'Continue'}</button></div>
  </form></div>`;
}
