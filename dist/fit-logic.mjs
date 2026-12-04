import {convertBudget} from './fit-budget.mjs';
import {fitCampuses} from './fit-campus.mjs';
import {countryCode, countryInRegion, countryRegions} from './destinations.mjs';
import {interestById} from './interests.mjs';
import {subjectMatches} from './subjects.mjs';

// Each tag is backed by the programme's existing practical-study evidence.
export const learningOptions = {
  placements: new Set([
    'prog-berea-cs', 'aw-p-kaist-ee', 'aw-p-kaist-bio', 'exp-aw-p-apu',
    'exp-aw-p-ntu', 'ex-prog-tum-mechanical', 'ex-prog-bologna-genomics',
    'ex-prog-manitoba-commerce', 'more-prog-manitoba-data', 'more-prog-manitoba-statistics',
    'more-prog-unbc-cs', 'more-prog-twente-tcs', 'extra-taylor-hospitality',
    'extra-unbc-conservation', 'km-p-kimep-cs', 'wm-p-ntu-data',
    'wm-p-monash-food', 'wm-p-waikato-primary', 'xk-p-sdu', 'km-p-sdu-primary', 'nu-bsc-cs'
  ]),
  research: new Set([
    'prog-berea-cs', 'aw-p-kaist-mse', 'aw-p-kaist-bio', 'exp-aw-p-unnc',
    'exp-aw-p-monash', 'more-prog-asu-biomedical-data', 'more-prog-unbc-cs',
    'more-prog-twente-tcs', 'extra-unbc-conservation', 'km-p-sdu-data'
  ]),
  projects: new Set([
    'prog-berea-cs', 'prog-berea-art', 'prog-aalto-data-science', 'prog-aalto-design',
    'aw-p-kaist-cs', 'aw-p-hkust-dsct', 'aw-p-uct-bas', 'aw-p-uba-design',
    'exp-aw-p-ntu', 'exp-aw-p-metu', 'ex-prog-twente-create', 'ex-prog-asu-graphic',
    'more-prog-twente-tcs', 'more-prog-aalto-finance', 'km-p-sdu-multimedia',
    'wm-p-monash-data', 'wm-p-melb-data', 'wm-p-ntu-data', 'nu-bsc-cs'
  ])
};

const livingAwards = new Set(['full_scholarship', 'tuition_limited_support']);
const partialAwards = new Set(['partial', 'tuition_only', ...livingAwards]);
const tuitionAwards = new Set(['tuition_only', ...livingAwards]);
const awardWeight = {full_scholarship: 5, tuition_limited_support: 4, tuition_only: 3, partial: 2, conditional: 1};

function evaluate(route, preferences) {
  const {subject, regions, language, budget, currency, funding, priorities = [], campus, stage, pathway} = preferences;
  if ((stage && String(route.entryAfter) !== stage) || (pathway && route.pathway !== pathway)) return null;
  if (subject && !subjectMatches(route.p, subject)) return null;
  const code = countryCode(route.i.country);
  if (regions.length && !regions.some(region => region === 'UK' ? code === 'GB' : countryInRegion(code, region))) return null;
  if (language && !route.p.languages.includes(language)) return null;

  const converted = budget !== '' && route.tuition?.period === 'year' && Number.isFinite(route.tuition.amount)
    ? convertBudget(route.tuition.amount, route.tuition.currency, currency) : null;
  const cost = converted === null ? 'uncompared' : converted > Number(budget) ? 'above' : 'tuitionWithin';
  const award = [...route.awards].sort((a,b) => (awardWeight[b.coverage] || 0) - (awardWeight[a.coverage] || 0))[0];
  const requiredCoverage = {partial: partialAwards, tuition: tuitionAwards, living: livingAwards,
    full: new Set(['full_scholarship'])};
  const aidFits = !!award && !!requiredCoverage[funding]?.has(award.coverage);
  const matchedLearning = priorities.filter(key => learningOptions[key]?.has(route.p.id));
  const learningFits = matchedLearning.length > 0;
  const campusFact = fitCampuses[route.p.id];
  const campusFits = priorities.includes('campus') && !!campus && campusFact?.setting === campus;
  const priorityScore = priorities.reduce((score, key, index) =>
    score + (matchedLearning.includes(key) || (key === 'campus' && campusFits) ||
      (key === 'cost' && (aidFits || cost === 'tuitionWithin')) ? 5 - index : 0), 0);
  const score = (route.pathway === 'direct' ? 2 : 0) + priorityScore +
    (aidFits ? 8 + awardWeight[award.coverage] : 0) + (cost === 'tuitionWithin' ? 4 : cost === 'above' ? -7 : 0);
  return {
    route, code, region: code === 'KZ' ? 'Kazakhstan' : countryRegions[code],
    cost, award, aidFits, learningFits, campusFact, campusFits, score
  };
}

// Tie-break for equal fit: a verified price and an upcoming confirmed deadline make a route easier to act on.
const localDay = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Aqtobe', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
export function evidenceScore(route, today = localDay()) {
  const price = Number.isFinite(route.tuition?.amount) ? 1 : 0;
  const deadline = (route.deadlines || []).some(d => d.status === 'confirmed' && d.date && d.date >= today) ? 1 : 0;
  return price + deadline;
}
const byFit = today => (a, b) => b.score - a.score || evidenceScore(b.route, today) - evidenceScore(a.route, today) ||
  a.route.id.localeCompare(b.route.id);

const maxResults = 9;
const minExactResults = 6;

function rankInstitutions(routes, preferences, excluded = new Set()) {
  const ranked = routes.map(route => evaluate(route, preferences)).filter(Boolean)
    .sort(byFit(preferences.today));
  const seen = new Set(excluded);
  return ranked.filter(({route}) => {
    if (seen.has(route.i.id)) return false;
    seen.add(route.i.id);
    return true;
  });
}

export function findUniversityFits(routes, preferences) {
  const unique = rankInstitutions(routes, preferences);

  const picks = [];
  const picked = new Set();
  const add = item => {
    picks.push(item);
    picked.add(item.route.i.id);
  };
  // Reserve a place for each eligible region on an open search. Fill the rest by fit.
  if (!preferences.regions.length) {
    const varied = new Set();
    for (const item of unique) {
      if (item.cost === 'above' && !item.aidFits) continue;
      if (!varied.has(item.region)) {
        varied.add(item.region);
        add(item);
      }
      if (picks.length === 7) break;
    }
  }
  for (const item of unique) {
    if (picks.length === maxResults) break;
    if (!picked.has(item.route.i.id)) add(item);
  }
  picks.sort(byFit(preferences.today));

  const alternatives = [];
  if (unique.length < minExactResults) {
    const parentSubject = interestById(preferences.subject)?.parentId;
    // Broaden one answer at a time. Keep teaching language, entry stage and pathway.
    const broaderSearches = [
      ...(preferences.regions.length ? [['otherRegions', {...preferences, regions: []}]] : []),
      ...(parentSubject ? [['relatedSubjects', {...preferences, subject: parentSubject}]] : [])
    ];
    for (const [reason, broaderPreferences] of broaderSearches) {
      const remaining = maxResults - picks.length - alternatives.length;
      if (!remaining) break;
      for (const item of rankInstitutions(routes, broaderPreferences, picked).slice(0, remaining)) {
        picked.add(item.route.i.id);
        alternatives.push({...item, reason});
      }
    }
  }
  return {
    institutionCount: unique.length,
    alternatives,
    matches: picks.map((item, index) => ({
      ...item,
      group: (item.cost === 'above' && !item.aidFits) ? 'explore' :
        item.aidFits || item.cost === 'tuitionWithin' ? 'value' :
        (item.learningFits || item.campusFits) ? 'learning' : index < 3 ? 'core' : 'explore'
    }))
  };
}
