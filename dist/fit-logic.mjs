import {fitCampuses} from './fit-campus.mjs';
import {countryCode, countryInRegion, countryRegions} from './destinations.mjs';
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
const tuitionAwards = new Set(['tuition_only', ...livingAwards]);
const awardWeight = {full_scholarship: 5, tuition_limited_support: 4, tuition_only: 3, partial: 2, conditional: 1};

function evaluate(route, preferences) {
  const {subject, regions, language, budget, currency, funding, learning, campus, stage, pathway} = preferences;
  if (String(route.entryAfter) !== stage || (pathway && route.pathway !== pathway)) return null;
  if (subject && !subjectMatches(route.p, subject)) return null;
  const code = countryCode(route.i.country);
  if (regions.length && !regions.some(region => region === 'UK' ? code === 'GB' : countryInRegion(code, region))) return null;
  if (language && !route.p.languages.includes(language)) return null;

  const comparable = budget !== '' && route.tuition?.period === 'year' &&
    route.tuition.currency === currency && Number.isFinite(route.tuition.amount);
  const cost = !comparable ? 'uncompared' : route.tuition.amount > Number(budget) ? 'above' : 'tuitionWithin';
  const award = [...route.awards].sort((a,b) => (awardWeight[b.coverage] || 0) - (awardWeight[a.coverage] || 0))[0];
  const aidFits = award && (funding === 'living' ? livingAwards.has(award.coverage) :
    funding === 'tuition' ? tuitionAwards.has(award.coverage) : funding === 'any');
  const learningFits = learningOptions[learning]?.has(route.p.id) || false;
  const campusFact = fitCampuses[route.p.id];
  const campusFits = !!campus && campusFact?.setting === campus;
  // Prefer direct entry as a starting point when the student is open to all routes.
  const score = (route.pathway === 'direct' ? 2 : 0) + (learningFits ? 5 : 0) + (campusFits ? 3 : 0) +
    (aidFits ? 8 + awardWeight[award.coverage] : 0) + (cost === 'tuitionWithin' ? 4 : cost === 'above' ? -7 : 0);
  return {
    route, code, region: code === 'KZ' ? 'Kazakhstan' : countryRegions[code],
    cost, award, aidFits, learningFits, campusFact, campusFits, score
  };
}

export function findUniversityFits(routes, preferences) {
  const ranked = routes.map(route => evaluate(route, preferences)).filter(Boolean)
    .sort((a,b) => b.score - a.score || a.route.id.localeCompare(b.route.id));
  const seen = new Set();
  const unique = ranked.filter(({route}) => {
    if (seen.has(route.i.id)) return false;
    seen.add(route.i.id);
    return true;
  });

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
    if (picks.length === 9) break;
    if (!picked.has(item.route.i.id)) add(item);
  }
  picks.sort((a,b) => b.score - a.score || a.route.id.localeCompare(b.route.id));
  return {
    institutionCount: unique.length,
    matches: picks.map((item, index) => ({
      ...item,
      group: (item.cost === 'above' && !item.aidFits) ? 'explore' :
        item.aidFits || item.cost === 'tuitionWithin' ? 'value' :
        (item.learningFits || item.campusFits) ? 'learning' : index < 3 ? 'core' : 'explore'
    }))
  };
}
