// SwiftUI-inspired interactive UI layer (zero dependencies, 60/120fps transform/opacity only):
// 1. Custom animated SwiftUI Picker / Menu popovers progressively enhancing <select>
// 2. matchedGeometryEffect-style sliding pill in top navigation
// 3. Smooth spring DisclosureGroup animations on <details>
// 4. Lightweight stagger reveal for newly rendered cards without layout thrashing

const SPRING = 'cubic-bezier(0.32, 0.72, 0, 1)';
const SPRING_BOUNCE = 'cubic-bezier(0.34, 1.35, 0.64, 1)';

const canEnhance = () =>
  typeof window !== 'undefined' &&
  typeof document !== 'undefined' &&
  typeof window.getComputedStyle === 'function';

const prefersReduced = () =>
  typeof window === 'undefined' ||
  window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

// ---- 1. SwiftUI Picker / Menu Popover -------------------------------------------------

let portal = null;
let openPicker = null; // {select, trigger, menu, close}
let initialized = false;

function ensurePortal() {
  if (!portal && typeof document !== 'undefined') {
    portal = document.createElement('div');
    portal.id = 'sw-portal';
    portal.setAttribute('data-no-i18n', '');
    document.body.append(portal);
  }
  return portal;
}

function closeMenu(immediate = false) {
  if (!openPicker) return;
  const {trigger, menu} = openPicker;
  openPicker = null;
  trigger?.setAttribute('aria-expanded', 'false');
  trigger?.classList.remove('is-open');
  if (!menu) return;
  if (immediate || prefersReduced() || !menu.animate) {
    menu.remove();
    return;
  }
  const anim = menu.animate(
    [
      {opacity: 1, transform: 'scale(1) translateY(0)'},
      {opacity: 0, transform: 'scale(0.94) translateY(-4px)'}
    ],
    {duration: 150, easing: SPRING, fill: 'forwards'}
  );
  anim.onfinish = () => menu.remove();
  anim.oncancel = () => menu.remove();
}

function positionMenu(trigger, menu) {
  const rect = trigger.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 12;
  const minW = Math.max(rect.width, trigger.classList.contains('sw-picker--compact') ? 124 : 220);
  const maxW = Math.min(Math.max(380, rect.width), vw - pad * 2);
  menu.style.minWidth = `${Math.min(minW, maxW)}px`;
  menu.style.maxWidth = `${maxW}px`;

  const spaceBelow = vh - rect.bottom - pad - 6;
  const spaceAbove = rect.top - pad - 6;
  const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
  const maxH = Math.max(150, Math.min(360, openUp ? spaceAbove : spaceBelow));
  menu.style.maxHeight = `${maxH}px`;

  const menuRect = menu.getBoundingClientRect();
  let left = trigger.classList.contains('sw-picker--compact') ? rect.right - menuRect.width : rect.left;
  left = Math.max(pad, Math.min(left, vw - menuRect.width - pad));

  const top = openUp ? Math.max(pad, rect.top - menuRect.height - 6) : rect.bottom + 6;
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(top)}px`;
  menu.style.transformOrigin = openUp
    ? (trigger.classList.contains('sw-picker--compact') ? 'bottom right' : 'bottom left')
    : (trigger.classList.contains('sw-picker--compact') ? 'top right' : 'top left');
}

function buildMenuItems(select) {
  const frag = document.createDocumentFragment();
  const currentValue = select.value;

  const makeItem = (opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sw-menu-item';
    btn.setAttribute('role', 'option');
    btn.dataset.value = opt.value;
    const isSelected = opt.value === currentValue && !opt.disabled;
    btn.setAttribute('aria-selected', String(isSelected));
    if (opt.disabled) {
      btn.disabled = true;
      btn.classList.add('is-disabled');
    }
    btn.innerHTML = `<span class="sw-check" aria-hidden="true">${isSelected ? '<svg viewBox="0 0 16 16"><path d="M3.2 8.4 6.5 11.6 12.8 4.6"/></svg>' : ''}</span><span class="sw-item-label"></span>`;
    btn.querySelector('.sw-item-label').textContent = opt.textContent;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (opt.disabled) return;
      const changed = select.value !== opt.value;
      select.value = opt.value;
      syncTriggerLabel(select);
      closeMenu(false);
      if (changed) {
        select.dispatchEvent(new Event('change', {bubbles: true}));
      }
      const nextTrigger = document.querySelector(`.sw-picker[data-for-id="${CSS.escape(select.id)}"]`) || triggerFor(select);
      nextTrigger?.focus({preventScroll: true});
    });
    return btn;
  };

  for (const child of select.children) {
    if (child.tagName === 'OPTGROUP') {
      const heading = document.createElement('div');
      heading.className = 'sw-menu-group';
      heading.textContent = child.label;
      frag.append(heading);
      for (const opt of child.children) {
        if (opt.tagName === 'OPTION') frag.append(makeItem(opt));
      }
    } else if (child.tagName === 'OPTION') {
      if (child.disabled && child.value === '' && select.value !== '') continue;
      frag.append(makeItem(child));
    }
  }
  return frag;
}

function triggerFor(select) {
  return select?.nextElementSibling?.classList?.contains('sw-picker') ? select.nextElementSibling : null;
}

function syncTriggerLabel(select) {
  const trigger = triggerFor(select);
  if (!trigger) return;
  const opt = select.selectedOptions?.[0] || select.options?.[select.selectedIndex] || select.options?.[0];
  const label = trigger.querySelector('.sw-picker-label');
  if (label && opt) {
    label.textContent = opt.textContent;
    trigger.classList.toggle('is-placeholder', opt.value === '' && opt.disabled);
  }
  trigger.disabled = select.disabled;
}

function openMenuFor(select, trigger) {
  if (openPicker?.select === select) {
    closeMenu(false);
    return;
  }
  closeMenu(true);
  const host = trigger.closest('dialog[open]') || ensurePortal();
  const menu = document.createElement('div');
  menu.className = 'sw-menu';
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('data-no-i18n', '');
  menu.append(buildMenuItems(select));
  host.append(menu);

  positionMenu(trigger, menu);
  trigger.setAttribute('aria-expanded', 'true');
  trigger.classList.add('is-open');
  openPicker = {select, trigger, menu};

  if (!prefersReduced() && menu.animate) {
    menu.animate(
      [
        {opacity: 0, transform: 'scale(0.93) translateY(-6px)'},
        {opacity: 1, transform: 'scale(1) translateY(0)'}
      ],
      {duration: 240, easing: SPRING_BOUNCE}
    );
  }

  const active = menu.querySelector('.sw-menu-item[aria-selected="true"]') || menu.querySelector('.sw-menu-item:not(:disabled)');
  active?.scrollIntoView?.({block: 'nearest'});
  active?.focus?.({preventScroll: true});
}

export function enhanceSelects(root = document) {
  if (!canEnhance() || !root?.querySelectorAll) return;
  for (const select of root.querySelectorAll('select')) {
    if (select.dataset.swEnhanced === '1') {
      syncTriggerLabel(select);
      continue;
    }
    select.dataset.swEnhanced = '1';
    select.classList.add('sw-native-select');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'sw-picker' + (select.id === 'lang' ? ' sw-picker--compact' : '');
    trigger.setAttribute('data-no-i18n', '');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    if (select.id) trigger.dataset.forId = select.id;
    const labelText = select.closest('label')?.childNodes?.[0]?.textContent?.trim();
    if (labelText) trigger.setAttribute('aria-label', labelText);
    trigger.innerHTML = `<span class="sw-picker-label"></span><svg class="sw-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 6.2 8 3.2l3 3M5 9.8 8 12.8l3-3"/></svg>`;

    select.after(trigger);
    syncTriggerLabel(select);

    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openMenuFor(select, trigger);
    });
    trigger.addEventListener('keydown', (e) => {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        openMenuFor(select, trigger);
      }
    });
    select.addEventListener('change', () => syncTriggerLabel(select));
  }
}

// ---- 2. SwiftUI matchedGeometryEffect Nav Pill ----------------------------------------

let lastNavRect = null;

export function placeNavIndicator(headerRoot) {
  if (!canEnhance()) return;
  const nav = headerRoot?.querySelector?.('nav');
  if (!nav || window.innerWidth <= 700) {
    lastNavRect = null;
    return;
  }
  const active = nav.querySelector('button.active');
  if (!active) return;

  let pill = nav.querySelector('.sw-nav-pill');
  if (!pill) {
    pill = document.createElement('span');
    pill.className = 'sw-nav-pill';
    pill.setAttribute('aria-hidden', 'true');
    nav.prepend(pill);
  }
  const next = {x: active.offsetLeft, w: active.offsetWidth};
  pill.style.transform = `translateX(${next.x}px)`;
  pill.style.width = `${next.w}px`;

  if (lastNavRect && (lastNavRect.x !== next.x || lastNavRect.w !== next.w) && pill.animate && !prefersReduced()) {
    pill.animate(
      [
        {transform: `translateX(${lastNavRect.x}px)`, width: `${lastNavRect.w}px`},
        {transform: `translateX(${next.x}px)`, width: `${next.w}px`}
      ],
      {duration: 380, easing: SPRING}
    );
  }
  lastNavRect = next;
}

// ---- 3. Lightweight SwiftUI Card Spring Entrance --------------------------------------

export function animateCards(root) {
  if (!canEnhance() || prefersReduced() || !root?.querySelectorAll) return;
  const cards = root.querySelectorAll('.inst-card, .route-card, .comparison-card, .plan-timeline > li');
  let i = 0;
  for (const card of cards) {
    if (card.dataset.swEntered) continue;
    card.dataset.swEntered = '1';
    if (i < 9 && card.animate) {
      card.animate(
        [
          {opacity: 0, transform: 'translateY(14px) scale(0.985)'},
          {opacity: 1, transform: 'translateY(0) scale(1)'}
        ],
        {duration: 380, delay: i * 35, easing: SPRING, fill: 'backwards'}
      );
    }
    i += 1;
  }
}

export function animatePageTransition(mainEl) {
  if (!canEnhance() || prefersReduced() || !mainEl?.animate) return;
  mainEl.animate(
    [
      {opacity: 0, transform: 'translateY(8px)'},
      {opacity: 1, transform: 'translateY(0)'}
    ],
    {duration: 280, easing: SPRING}
  );
}

// ---- Global Listeners -----------------------------------------------------------------

export function initSwiftUI() {
  if (initialized || !canEnhance()) return;
  initialized = true;

  document.addEventListener('pointerdown', (e) => {
    if (!openPicker) return;
    if (openPicker.menu.contains(e.target) || openPicker.trigger.contains(e.target)) return;
    closeMenu(false);
  });

  document.addEventListener('keydown', (e) => {
    if (!openPicker) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      const trigger = openPicker.trigger;
      closeMenu(false);
      trigger?.focus({preventScroll: true});
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const items = [...openPicker.menu.querySelectorAll('.sw-menu-item:not(:disabled)')];
      if (!items.length) return;
      const idx = items.indexOf(document.activeElement);
      const next = items[(idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length];
      next?.focus();
    }
  });

  window.addEventListener('resize', () => {
    closeMenu(true);
    placeNavIndicator(document.getElementById('header'));
  }, {passive: true});

  window.addEventListener('scroll', () => {
    if (openPicker) closeMenu(true);
  }, {passive: true});
}
