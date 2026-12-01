// Hero signature: the school path from Grade 7 that forks after Grade 9.
// Grade 9 can branch to college; continuing to Grade 11 leads to university.
// The intro draw plays once per page load; later renders only re-highlight.
let introPlayed = false;

const nodes = [['7', 40], ['8', 110], ['9', 180], ['10', 290], ['11', 360]];
const trunkBase = 'M40 70 H180';
const trunkUni = 'M180 70 H470';
const branchCollege = 'M180 70 C240 70 230 180 300 180 H470';

const ends = {en: ['University', 'College'], ru: ['Университет', 'Колледж'], kk: ['Университет', 'Колледж']};

export function forkGraphic(grade = '', stage = '', lang = 'en') {
  const [uniLabel, collegeLabel] = ends[lang] || ends.en;
  const intro = introPlayed ? '' : ' fork-intro';
  introPlayed = true;
  const uni = stage !== '9', college = stage !== '11';
  const gradeNodes = nodes.map(([label, x], i) => `<g class="fork-node${grade === label ? ' is-current' : ''}${i > 2 && !uni ? ' is-off' : ''}" style="--i:${i}"><circle cx="${x}" cy="70" r="16"/><text x="${x}" y="75.5" text-anchor="middle">${label}</text></g>`).join('');
  return `<div class="fork${intro}" data-no-i18n data-stage="${stage || 'all'}" aria-hidden="true">
<svg viewBox="16 40 624 170" class="fork-svg" focusable="false">
<path class="fork-line fork-base" pathLength="1" d="${trunkBase}"/>
<g class="fork-pick" data-action="fork" data-stage="11" data-fork><path class="fork-hit" d="M180 70 H600"/><path class="fork-line fork-uni${uni ? ' is-active' : ''}" pathLength="1" d="${trunkUni}"/><g class="fork-end fork-end--uni${uni ? ' is-active' : ''}"><rect x="462" y="54" width="32" height="32" rx="10"/><path d="M470 76h16M472 73v-7m6 7v-7m6 7v-7M469 66l9-5 9 5" /><text x="506" y="76.5">${uniLabel}</text></g></g>
<g class="fork-pick" data-action="fork" data-stage="9" data-fork><path class="fork-hit" d="${branchCollege} H600"/><path class="fork-line fork-college${college ? ' is-active' : ''}" pathLength="1" d="${branchCollege}"/><g class="fork-end fork-end--college${college ? ' is-active' : ''}"><rect x="462" y="164" width="32" height="32" rx="10"/><path d="M470 187h16v-11l-8-5-8 5Z" /><text x="506" y="186.5">${collegeLabel}</text></g></g>

${uni ? `<circle class="fork-traveller" r="6" style="offset-path:path('M40 70 H470')"/>` : ''}
${college ? `<circle class="fork-traveller fork-traveller--college" r="6" style="offset-path:path('M40 70 H180 C240 70 230 180 300 180 H470')"/>` : ''}
${gradeNodes}
</svg></div>`;
}

// Moves the sliding highlight of the "After Grade 9 / 11 / All" control.
let lastIndicator = null;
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
    ], {duration: 420, easing: 'cubic-bezier(.3,1.35,.5,1)'});
  }
  lastIndicator = next;
}

// One-shot class so a just-pressed control can play its feedback animation
// even though the app re-renders its markup after each click.
export function flash(el, cls = 'pop') {
  if (!el?.classList) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 700);
}
