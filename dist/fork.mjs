// Hero signature: the school path from Grade 7 that forks after Grade 9.
// Grade 9 can branch to college; continuing to Grade 11 leads to university.
// The intro draw plays once per page load; later renders only re-highlight.
let introPlayed = false;

const nodes = [['7', 40], ['8', 110], ['9', 180], ['10', 290], ['11', 360]];
const trunkBase = 'M40 70 H180';
const trunkUni = 'M180 70 H456';
const branchCollege = 'M180 70 C240 70 230 180 300 180 H456';

const ends = {en: ['University', 'College'], ru: ['Университет', 'Колледж'], kk: ['Университет', 'Колледж']};

export function forkGraphic(grade = '', stage = '', lang = 'en') {
  const [uniLabel, collegeLabel] = ends[lang] || ends.en;
  const intro = introPlayed ? '' : ' fork-intro';
  introPlayed = true;
  const uni = stage !== '9', college = stage !== '11';
  const gradeNodes = nodes.map(([label, x], i) => `<g class="fork-node${grade === label ? ' is-current' : ''}${i > 2 && !uni ? ' is-off' : ''}" style="--i:${i}">${grade === label ? `<circle class="fork-pulse" cx="${x}" cy="70" r="22"/>` : ''}<circle class="fork-dot" cx="${x}" cy="70" r="16"/><text x="${x}" y="75.5" text-anchor="middle">${label}</text></g>`).join('');
  return `<div class="fork${intro}" data-no-i18n data-stage="${stage || 'all'}" aria-hidden="true">
<svg viewBox="16 38 624 176" class="fork-svg" focusable="false">
<path class="fork-line fork-base" pathLength="1" d="${trunkBase}"/>
<g class="fork-pick" data-action="fork" data-stage="11" data-fork>
  <path class="fork-hit" d="M180 70 H604"/>
  <path class="fork-line fork-uni${uni ? ' is-active' : ''}" pathLength="1" d="${trunkUni}"/>
  <g class="fork-end fork-end--uni${uni ? ' is-active' : ''}">
    <rect x="462" y="52" width="36" height="36" rx="10"/>
    <path d="M472 77h16M474 74v-7m6 7v-7m6 7v-7M471 67l9-5 9 5" />
    <text x="510" y="76.5">${uniLabel}</text>
  </g>
</g>
<g class="fork-pick" data-action="fork" data-stage="9" data-fork>
  <path class="fork-hit" d="${branchCollege} H604"/>
  <path class="fork-line fork-college${college ? ' is-active' : ''}" pathLength="1" d="${branchCollege}"/>
  <g class="fork-end fork-end--college${college ? ' is-active' : ''}">
    <rect x="462" y="162" width="36" height="36" rx="10"/>
    <path d="M472 187h16v-11l-8-5-8 5Z" />
    <text x="510" y="186.5">${collegeLabel}</text>
  </g>
</g>
${uni ? `<circle class="fork-traveller" r="5.5" style="offset-path:path('M40 70 H452')"/>` : ''}
${college ? `<circle class="fork-traveller fork-traveller--college" r="5.5" style="offset-path:path('M40 70 H180 C240 70 230 180 300 180 H452')"/>` : ''}
${gradeNodes}
</svg></div>`;
}

// Moves the sliding highlight of the "After Grade 9 / 11 / All" segmented control.
let lastIndicator = null;
let resizeBound = false;
export function placePathwayIndicator(root) {
  const group = root?.querySelector?.('.pathway-choices');
  const selected = group?.querySelector('.pathway-choice.selected');
  const pill = group?.querySelector('.pathway-indicator');
  if (!selected || !pill || typeof selected.offsetLeft !== 'number') return;
  const next = {x: selected.offsetLeft, w: selected.offsetWidth};
  pill.style.transform = `translateX(${next.x}px)`;
  pill.style.width = `${next.w}px`;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (lastIndicator && (lastIndicator.x !== next.x || lastIndicator.w !== next.w) && pill.animate && !reduce) {
    pill.animate([
      {transform: `translateX(${lastIndicator.x}px)`, width: `${lastIndicator.w}px`},
      {transform: `translateX(${next.x}px)`, width: `${next.w}px`}
    ], {duration: 380, easing: 'cubic-bezier(0.32, 0.72, 0, 1)'});
  }
  lastIndicator = next;
  if (typeof window !== 'undefined' && !resizeBound) {
    resizeBound = true;
    window.addEventListener('resize', () => placePathwayIndicator(document.getElementById('main')), {passive: true});
    document.fonts?.ready?.then(() => placePathwayIndicator(document.getElementById('main')));
  }
}

export function flash(el, cls = 'pop') {
  if (!el?.classList) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 600);
}
