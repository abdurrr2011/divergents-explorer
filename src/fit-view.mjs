import {interests, interestTopics} from './interests.mjs';
import {currencyCodes, currencyName} from './currency.mjs';
import {coverageLabels} from './logic.mjs';
import {findUniversityFits} from './fit-logic.mjs';

export const newFit = () => ({
  step: -1,
  answers: {
    subject: '', regions: [], language: '', budget: '', currency: 'KZT',
    funding: '', learning: '', campus: '', stage: '11', pathway: ''
  }
});

const titles = ['What would you like to study?', 'Where would you study?', 'What can you spend?',
  'How do you like to learn?', 'How would you enter?'];
const regions = ['Kazakhstan', 'Europe', 'UK', 'Asia', 'North America', 'Latin America', 'Africa', 'Oceania'];
const groupTitles = {core: 'Closest matches', value: 'Cost and funding options', learning: 'Learning opportunities', explore: 'Worth exploring'};

function select(name, label, options, current, escape) {
  return `<label>${label}<select name="${name}">${options.map(([id, text]) =>
    `<option value="${escape(id)}" ${id === current ? 'selected' : ''}>${escape(text)}</option>`).join('')}</select></label>`;
}

function questions(step, options) {
  const {answers: a, lang, escape: e} = options;
  const field = (key, label, values) => select(key, label, values, a[key], e);
  if (step === 0) {
    const topicOption = row => `<option data-no-i18n value="${row.id}" ${a.subject === row.id ? 'selected' : ''}>${e(row.labels[lang])}</option>`;
    return `<label>Study Subjects<select name="subject"><option value="">Still exploring</option>${interests.map(group =>
      `<optgroup label="${e(group.labels[lang])}">${topicOption(group)}${interestTopics.filter(row => row.parentId === group.id).map(topicOption).join('')}</optgroup>`).join('')}</select></label>`;
  }
  if (step === 1) {
    return `<fieldset><legend>Regions</legend><p>Pick as many as you like, or leave blank for worldwide.</p>
      <div class="fit-regions">${regions.map(region =>
        `<label><input type="checkbox" name="regions" value="${region}" ${a.regions.includes(region) ? 'checked' : ''}> <span>${region === 'UK' ? 'United Kingdom' : region}</span></label>`).join('')}</div></fieldset>
      ${field('language', 'Teaching language', [['','Any language'], ...['English','Kazakh','Russian','German','Spanish','Japanese'].map(l => [l,l])])}`;
  }
  if (step === 2) {
    return `<div class="fit-budget"><label>Annual budget including living costs<input type="number" name="budget" value="${e(a.budget)}" min="0" step="any" inputmode="decimal"></label>
      ${field('currency', 'Currency', currencyCodes.map(code => [code,currencyName(code,lang)]))}</div>
      ${field('funding', 'Funding preference', [['','No preference'], ['any','Any scholarship'], ['tuition','Full tuition support'], ['living','Tuition and living support']])}
      <p>Budget is optional. We compare published annual tuition in your currency and flag living costs separately.</p>`;
  }
  if (step === 3) {
    return `${field('learning', 'What matters most?', [['','No preference'], ['projects','Hands-on projects'], ['placements','Internships or practical placements'], ['research','Undergraduate research']])}
      ${field('campus', 'Campus setting', [['','No preference'], ['city','Close to a city centre'], ['campus','Campus with its own grounds']])}
      <p>We use documented programme opportunities. Check access and conditions in Details.</p>`;
  }
  return `${field('stage', 'Entry after school', [['11','After Grade 11'],['9','After Grade 9']])}
    ${field('pathway', 'Admission pathway', [['','Any pathway'], ['direct','Direct university entry'], ['foundation','Foundation year'], ['transfer','College transfer pathway'], ['college','College or vocational programme']])}
    <p>Check your planned intake and diploma requirements before applying.</p>`;
}

function results(state, {routes, routeCard, btn, escape: e}) {
  const {matches, institutionCount} = findUniversityFits(routes, state.answers);
  const {subject, regions, language, learning, campus, funding, budget} = state.answers;
  const groups = {};
  for (const match of matches) (groups[match.group] ??= []).push(match);
  const note = match => {
    const reasons = [
      subject && 'Offers your chosen subject.',
      match.learningFits && 'Documents your preferred learning opportunity.',
      match.campusFits && 'Matches your preferred campus setting.',
      match.aidFits && 'Lists an award with the coverage you prefer.',
      language && 'Lists your preferred teaching language.',
      regions.length && 'In a region you selected.'
    ].filter(Boolean).slice(0,3);
    const budgetNote = {
      above: 'Published annual tuition alone exceeds your budget.',
      tuitionWithin: 'Published annual tuition fits your budget before living costs and fees.',
      uncompared: 'Comparable annual tuition is unavailable in your selected currency.'
    };
    const fundingNote = match.award ? coverageLabels[match.award.coverage] : 'Scholarships to confirm';
    return `<div class="fit-notes">
      ${reasons.length ? `<ul>${reasons.map(reason => `<li>${reason}</li>`).join('')}</ul>` : ''}
      <p><strong>Teaching language:</strong> ${e(match.route.p.languages.join(', '))}</p>
      <p><strong>Funding:</strong> ${e(fundingNote)}${match.award ? ' · Check award eligibility.' : ''}</p>
      ${funding && !match.aidFits ? '<p>Your requested award coverage is unconfirmed.</p>' : ''}
      ${budget !== '' ? `<p>${budgetNote[match.cost]}</p>` : ''}
      ${learning && match.learningFits ? `<p>${e(match.route.p.practical)}</p>` : ''}
      ${match.campusFact ? `<p>${e(match.campusFact.note)} <a href="${e(match.campusFact.url)}" target="_blank" rel="noopener noreferrer">Campus source ↗</a></p>` : campus ? '<p>Campus setting to confirm.</p>' : ''}
      <p><strong>Check first:</strong> ${e(match.route.nextAction)}</p>
    </div>`;
  };
  return `<div class="page-body fit-results"><div class="fit-result-head"><h1>Your university fits</h1>
    <p>Explore the programme, costs and admission conditions for each option.</p>
    ${matches.length ? `<p><strong>${matches.length} / ${institutionCount}</strong> · Matching institutions</p>` : ''}
    ${btn('fit-edit','Edit answers','secondary')} ${btn('fit-reset','Start over','text-btn')}
    </div>${matches.length ? Object.keys(groupTitles).filter(key => groups[key]?.length).map(key =>
      `<section class="fit-group"><h2>${groupTitles[key]}</h2><div class="results">${groups[key].map(match => routeCard(match.route, note(match))).join('')}</div></section>`).join('') +
      '<p class="fit-result-tip">Save two or three options, then compare costs, tests and deadlines.</p>' :
      '<div class="empty"><h2>No matches for these choices yet</h2><p>Try a broader subject, another region, or any teaching language. Check that the entry pathway and school stage go together.</p></div>'}</div>`;
}

export function fitPage(state, options) {
  const {step} = state;
  const {btn} = options;
  if (step === titles.length) return results(state, options);
  if (step < 0) return `<section class="hero fit-landing"><div class="hero-content"><p class="hero-eyebrow">Worldwide university discovery</p><h1>Global University Fit Finder</h1>
    <p class="hero-subtitle">Find programmes that fit your interests, budget and way of learning.</p>
    ${btn('fit-next','Start the fit finder','primary')}
    <p class="fit-privacy">Five quick steps. Your answers stay in this tab.</p></div></section>`;
  return `<div class="page-body narrow"><form id="fit-form" class="fit-form">
    <p class="fit-step">Step ${step + 1} / ${titles.length}</p>
    <progress aria-label="Question progress" value="${step + 1}" max="${titles.length}"></progress>
    <h1 id="fit-question" tabindex="-1">${titles[step]}</h1>
    <div class="fit-fields">${questions(step, {...options, answers: state.answers})}</div>
    <div class="fit-actions">${btn('fit-back','Back','secondary')}<button class="primary" type="submit">${step === titles.length - 1 ? 'See my matches' : 'Continue'}</button></div>
  </form></div>`;
}
