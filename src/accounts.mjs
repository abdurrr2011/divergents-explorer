// Accounts (sign-in, synced lists) and the admin panel (catalogue, users, statistics).
import {interests} from './interests.mjs';
import {countryRecords} from './destinations.mjs';
import {countryRegions} from './destination-regions.mjs';
import {currencyCodes} from './currency.mjs';
import {subjectMatches} from './subjects.mjs';

const interestCode = {it: '0613', engineering: '0732', business: '0413', health: '0912', creative: '0211', society: '0313',
  education: '0114', science: '0541', nature: '0521', services: '1015', transport: '1041', preparation: '0011'};
const interestField = {it: 'Technology', engineering: 'Engineering', business: 'Business & economics', health: 'Health & life sciences',
  creative: 'Arts & design', society: 'Social sciences', education: 'Social sciences', science: 'Health & life sciences',
  nature: 'Health & life sciences', services: 'Business & economics', transport: 'Business & economics', preparation: 'General preparation'};
const UNKNOWN = 'Requirement not verified for this applicant route.';
const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'item';
const rand = () => Math.random().toString(36).slice(2, 7);
const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));
const today = () => new Date().toISOString().slice(0, 10);
const errorText = error => {
  const code = String(error?.code || error?.message || '');
  if (/invalid_credentials|Invalid login/i.test(code)) return 'Wrong email or password.';
  if (/already|exists|registered/i.test(code)) return 'An account with this email already exists.';
  if (/demo_reset/.test(code)) return 'Password reset by email works only with the real server.';
  if (/not_allowed|permission|policy/i.test(code)) return 'You do not have permission for this action.';
  if (/Email not confirmed/i.test(code)) return 'Confirm your email first: open the link we sent you.';
  return 'Something went wrong. Please try again.';
};

export function createAccounts(ctx) {
  const {backend, $, esc, btn, t, tr, toast, localize} = ctx;
  if (!backend) return null;
  let user = null, profile = null, authMode = 'signin', adminTab = 'catalogue', editing = null, recovery = false;

  document.body.insertAdjacentHTML('beforeend', '<dialog id="account" aria-labelledby="account-title"></dialog>');
  const dialog = $('#account');
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });

  const isAdmin = () => profile?.role === 'admin' && !profile.blocked;

  let guestLists = ctx.getLists();
  let sessionId = null;
  let sessionRevision = 0;
  let listsReady = false;

  async function refreshProfile() {
    const revision = sessionRevision;
    const next = user ? await backend.profile.get().catch(() => null) : null;
    if (revision !== sessionRevision) return;
    profile = next;
    if (ctx.page() === 'admin' && !isAdmin()) ctx.go('explore'); else ctx.render();
  }

  async function switchSession(next) {
    const nextId = next?.id ?? null;
    if (nextId === sessionId) return;
    const revision = ++sessionRevision;
    if (!sessionId) guestLists = ctx.getLists();
    sessionId = nextId;
    user = next;
    profile = null;
    editing = null;
    adminTab = 'catalogue';
    listsReady = false;
    if (!next) {
      ctx.setLists(guestLists.saved, guestLists.compare);
      await refreshProfile();
      return;
    }
    ctx.setLists([], []);
    if (ctx.page() === 'admin') ctx.go('explore'); else ctx.render();
    await refreshProfile();
    if (revision !== sessionRevision) return;
    if (profile?.blocked) {
      try { await backend.auth.signOut(); await switchSession(null); } catch { /* Keep lists and admin controls unavailable. */ }
      toast('Your account is blocked. Contact the school administrator.');
      return;
    }
    if (!profile) return;
    try {
      const lists = await backend.lists.load();
      if (revision !== sessionRevision) return;
      ctx.setLists(lists.saved.filter(ctx.routeExists), lists.compare.filter(ctx.routeExists).slice(0, 3));
      listsReady = true;
      ctx.render();
    } catch {
      if (revision === sessionRevision) toast('Could not sync your saved options.');
    }
  }

  async function start() {
    backend.auth.onChange((event, next) => {
      if (event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') return;
      void switchSession(next);
      if (event === 'PASSWORD_RECOVERY') { recovery = true; openDialog('newpass'); }
    });
    const restored = await backend.auth.session().catch(() => null);
    if (sessionRevision === 0) await switchSession(restored);
  }

  // ---- Header pieces ---------------------------------------------------------------
  function headerButton() {
    const name = profile?.display_name || user?.email?.split('@')[0];
    return `<button type="button" class="account-btn${user ? ' signed-in' : ''}" data-action="acct-open" aria-label="${esc(tr('Account'))}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.3-3.6 4.2-5.4 7.5-5.4s6.2 1.8 7.5 5.4"/></svg>
      ${user ? `<span class="account-name" data-no-i18n>${esc(name)}</span>` : `<span>${tr('Sign in')}</span>`}</button>`;
  }

  // ---- Account dialog ----------------------------------------------------------------
  function gradeSelect(value) {
    return `<select name="grade"><option value="">Not set</option>${[7, 8, 9, 10, 11].map(g => `<option value="${g}" ${String(value) === String(g) ? 'selected' : ''}>Grade ${g}</option>`).join('')}</select>`;
  }
  function dialogHtml() {
    const head = `<div class="detail-head"><span class="eyebrow">Account</span>${btn('acct-close', `${t('close')} ×`, 'text-btn')}</div>`;
    const demo = backend.mode === 'demo' ? '<p class="notice">Demo mode: accounts and changes are stored only in this browser.</p>' : '';
    if (user && !recovery) {
      return `${head}<div class="account-body"><h2 id="account-title" data-no-i18n>${esc(profile?.display_name || user.email)}</h2>
        <p class="subtle" data-no-i18n>${esc(user.email)}</p>${isAdmin() ? '<p><span class="tag stage-11">Administrator</span></p>' : ''}
        <form id="profile-form" class="account-form"><label>Name (optional)<input name="display_name" maxlength="60" value="${esc(profile?.display_name || '')}" autocomplete="nickname"></label>
        <label>Your grade${gradeSelect(profile?.grade)}</label><button class="primary" type="submit">Save changes</button></form>
        <p class="notice">Your saved and compared options are kept in your account and appear on any device where you sign in.</p>${demo}
        <div class="account-actions">${isAdmin() ? btn('page', 'Open the admin panel', 'secondary', 'data-page="admin"') : ''}${btn('acct-signout', 'Sign out', 'text-btn')}</div></div>`;
    }
    const titles = {signin: 'Sign in', signup: 'Create account', reset: 'Reset your password', newpass: 'Set a new password'};
    const fields = authMode === 'newpass'
      ? '<label>New password<input name="password" type="password" minlength="8" required autocomplete="new-password"></label>'
      : `<label>Email<input name="email" type="email" required autocomplete="email" inputmode="email"></label>
         ${authMode !== 'reset' ? `<label>Password<input name="password" type="password" minlength="8" required autocomplete="${authMode === 'signup' ? 'new-password' : 'current-password'}"></label>` : ''}
         ${authMode === 'signup' ? `<label>Name (optional)<input name="display_name" maxlength="60" autocomplete="nickname"></label><label>Your grade${gradeSelect('')}</label>
           <p class="subtle small-print">We keep only your email, the optional name and grade, and your saved options.</p>` : ''}`;
    const submit = {signin: 'Sign in', signup: 'Create account', reset: 'Send reset link', newpass: 'Save password'}[authMode];
    return `${head}<div class="account-body"><h2 id="account-title">${titles[authMode]}</h2>
      ${backend.mode === 'demo' && ['signin', 'signup'].includes(authMode) ? `<div class="auth-tabs" role="group">${btn('acct-mode', 'Sign in', 'auth-tab' + (authMode === 'signin' ? ' selected' : ''), `data-mode="signin" aria-pressed="${authMode === 'signin'}"`)}${btn('acct-mode', 'Create account', 'auth-tab' + (authMode === 'signup' ? ' selected' : ''), `data-mode="signup" aria-pressed="${authMode === 'signup'}"`)}</div>` : ''}
      ${demo}<form id="auth-form" class="account-form" novalidate>${fields}<p class="form-error" role="alert"></p><button class="primary" type="submit">${submit}</button></form>
      ${authMode === 'signin' ? btn('acct-mode', 'Forgot password?', 'text-btn', 'data-mode="reset"') : ''}${authMode === 'reset' ? btn('acct-mode', 'Back to sign in', 'text-btn', 'data-mode="signin"') : ''}</div>`;
  }
  function paintDialog() { dialog.innerHTML = dialogHtml(); localize(dialog); }
  function openDialog(mode) { if (mode) authMode = mode; paintDialog(); if (!dialog.open) dialog.showModal?.(); dialog.querySelector('input')?.focus(); }
  const formError = message => { const el = dialog.querySelector('.form-error'); if (el) { el.textContent = tr(message); } };

  async function submitAuth(form) {
    const data = Object.fromEntries(new FormData(form));
    if (authMode !== 'newpass' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email || '')) return formError('Enter a valid email address.');
    if (['signin', 'signup', 'newpass'].includes(authMode) && String(data.password || '').length < 8) return formError('Password must be at least 8 characters.');
    const button = form.querySelector('[type=submit]'); button.disabled = true;
    try {
      if (authMode === 'signin') { await backend.auth.signIn(data); dialog.close(); toast('Signed in. Your saved options now sync to your account.'); }
      else if (authMode === 'signup' && backend.mode === 'demo') {
        const result = await backend.auth.signUp({email: data.email, password: data.password, displayName: data.display_name, grade: data.grade ? Number(data.grade) : null});
        if (result.needsConfirmation) { authMode = 'signin'; paintDialog(); formError('Check your email to confirm your account, then sign in.'); return; }
        dialog.close(); toast('Account created. Your saved options now sync to your account.');
      } else if (authMode === 'reset') { await backend.auth.resetPassword(data.email); formError('Reset link sent. Check your email.'); }
      else if (authMode === 'newpass') { await backend.auth.updatePassword(data.password); recovery = false; dialog.close(); toast('Password updated.'); await refreshProfile(); }
    } catch (error) { formError(errorText(error)); }
    finally { if (button.isConnected) button.disabled = false; }
  }

  // ---- Admin panel -------------------------------------------------------------------
  function adminPage() {
    if (!isAdmin()) return '';
    const tabs = [['catalogue', 'Institutions and programmes'], ['users', 'Users'], ['stats', 'Statistics']];
    return `<div class="page-body admin-page"><div class="page-title"><h1>Admin panel</h1><p>Manage the catalogue, accounts and see what students choose.</p></div>
      ${backend.mode === 'demo' ? '<p class="notice">Demo mode: accounts and changes are stored only in this browser.</p>' : ''}
      <div class="admin-tabs" role="tablist">${tabs.map(([id, label]) => btn('adm-tab', label, 'admin-tab' + (adminTab === id ? ' selected' : ''), `data-tab="${id}" role="tab" aria-selected="${adminTab === id}"`)).join('')}</div>
      <section id="admin-panel" class="admin-panel" aria-live="polite"><p class="subtle">Loading…</p></section></div>`;
  }

  async function fillAdmin() {
    const panel = $('#admin-panel');
    if (!panel || !isAdmin()) return;
    const revision = sessionRevision;
    let html;
    try {
      html = await (adminTab === 'catalogue' ? catalogueTab() : adminTab === 'users' ? usersTab() : statsTab());
    } catch (error) {
      html = `<div class="empty"><h3>${esc(tr(errorText(error)))}</h3></div>`;
    }
    if (revision !== sessionRevision || panel !== $('#admin-panel') || !isAdmin()) return;
    panel.innerHTML = html;
    localize(panel);
  }

  const routeLabel = r => `${tr(r.i.name)} · ${ctx.programmeName(r.p)}${r.name ? ` · ${tr(r.name)}` : ''}`;

  async function catalogueTab() {
    const records = await backend.admin.records();
    const options = [...ctx.routes()].sort((a, b) => routeLabel(a).localeCompare(routeLabel(b)))
      .map(r => `<option value="${esc(r.id)}" data-no-i18n>${esc(routeLabel(r))}</option>`).join('');
    const rows = records.map(rec => {
      const d = rec.data || {};
      return `<tr><td data-no-i18n><strong>${esc(d.programme?.name || rec.id)}</strong><small>${esc(d.institution?.name || '')}</small></td>
        <td><span class="tag ${rec.published ? 'green' : ''}">${rec.published ? 'Published' : 'Draft'}</span></td>
        <td data-no-i18n>${esc(String(rec.updated_at || '').slice(0, 10))}</td>
        <td class="row-actions-cell">${btn('adm-edit', 'Edit', 'text-btn', `data-id="${esc(rec.id)}"`)}${btn('adm-publish', rec.published ? 'Unpublish' : 'Publish', 'text-btn', `data-id="${esc(rec.id)}"`)}${btn('adm-delete', 'Delete', 'text-btn danger', `data-id="${esc(rec.id)}"`)}</td></tr>`;
    }).join('');
    return `<div class="admin-toolbar">${btn('adm-new', 'Add a programme', 'primary')}
        <label class="admin-existing">Edit a programme already in the catalogue<span><select id="adm-existing"><option value="">Choose…</option>${options}</select>${btn('adm-load', 'Edit', 'secondary')}</span></label></div>
      <div id="adm-form-wrap">${editing ? formHtml(editing) : ''}</div>
      <h2 class="admin-h2">Changes made in the admin panel</h2>
      ${records.length ? `<div class="scroll"><table class="admin-table"><thead><tr><th>Programme</th><th>Status</th><th>Updated</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
        : '<p class="subtle">No changes yet. Add a programme or edit one from the catalogue.</p>'}
      <p class="subtle small-print">Published changes appear for every visitor on the next page load. Drafts are visible only here.</p>`;
  }

  // Form model: a bundle with institution, programme, route, optional source and deadline.
  function blankBundle() {
    return {isNew: true, published: false, institution: {name: '', city: '', country: 'Kazakhstan'}, programme: {name: '', description: '', qualification: 'Bachelor’s degree', duration: '', languages: ['To be confirmed'], subjectCodes: ['0613']},
      route: {entryAfter: 11, pathway: 'direct', eligibility: '', subjects: '', nextAction: '', tests: {UNT: {status: 'required'}}, tuition: {amount: null, currency: 'KZT', period: 'year'}},
      sourceUrl: '', deadlineDate: '', phrases: []};
  }
  function bundleFromRoute(r) {
    const {institution, programme, route} = ctx.rawRecords(r.id);
    const firstSource = ctx.sourceUrl(route.sourceIds?.[0]);
    return {isNew: false, published: true, institution: clone(institution), programme: clone(programme), route: clone(route), sourceUrl: firstSource || '', deadlineDate: '', phrases: []};
  }
  const phraseFor = (phrases, en) => phrases.find(row => row[0] === en) || [en, ctx.translate(en, 'ru') === en ? '' : ctx.translate(en, 'ru'), ctx.translate(en, 'kk') === en ? '' : ctx.translate(en, 'kk')];
  function tri(name, label, en, phrases, {area = false, required = true} = {}) {
    const [, ru, kk] = en ? phraseFor(phrases, en) : ['', '', ''];
    const input = (lang, value, langLabel) => area
      ? `<label class="tri-field"><span>${langLabel}</span><textarea name="${name}.${lang}" rows="2" ${required ? 'required' : ''}>${esc(value)}</textarea></label>`
      : `<label class="tri-field"><span>${langLabel}</span><input name="${name}.${lang}" value="${esc(value)}" ${required ? 'required' : ''}></label>`;
    return `<fieldset class="tri"><legend>${label}</legend><div class="tri-grid">${input('en', en, 'English')}${input('ru', ru, 'Russian')}${input('kk', kk, 'Kazakh')}</div></fieldset>`;
  }
  function formHtml(b) {
    const p = b.programme, r = b.route, i = b.institution, ph = b.phrases;
    const interest = Object.entries(interestCode).find(([, code]) => (p.subjectCodes || [])[0] === code)?.[0]
      || interests.find(g => (p.subjectCodes || []).some(code => g.prefixes.some(prefix => code.startsWith(prefix))))?.id || 'it';
    const countries = [...countryRecords].filter(c => c.code !== 'AQ').sort((a, b) => a.labels.en.localeCompare(b.labels.en));
    const countryCodeNow = countryRecords.find(c => c.labels.en === i.country || c.aliases.includes(i.country))?.code || 'KZ';
    const sel = (name, values, current) => `<select name="${name}">${values.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(current) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    return `<form id="admin-form" class="admin-form" novalidate data-key="${esc(b.isNew ? 'new' : r.id)}">
      <h2 class="admin-h2">${b.isNew ? 'New programme' : 'Edit programme'}</h2>
      <p class="subtle small-print">Fill every language: students see the text in English, Russian or Kazakh. Write only facts you checked on the official website.</p>
      <h3>Institution</h3>
      ${tri('inst', 'Institution name', i.name, ph)}
      <div class="admin-row"><label>Country<select name="country">${countries.map(c => `<option value="${c.code}" ${c.code === countryCodeNow ? 'selected' : ''} data-no-i18n>${esc(c.labels[ctx.lang()] || c.labels.en)}</option>`).join('')}</select></label></div>
      ${tri('city', 'City', i.city, ph)}
      <h3>Programme</h3>
      ${tri('prog', 'Programme name', p.name, ph)}
      <div class="admin-row">
        <label>Interest group<select name="interest">${interests.map(g => `<option value="${g.id}" ${g.id === interest ? 'selected' : ''} data-no-i18n>${esc(g.labels[ctx.lang()])}</option>`).join('')}</select></label>
        <label>Teaching language${sel('language', [['To be confirmed', 'To be confirmed'], ['Kazakh', 'Kazakh'], ['Russian', 'Russian'], ['English', 'English']], (p.languages || [])[0])}</label>
      </div>
      ${tri('qual', 'Qualification', p.qualification, ph)}
      ${tri('dur', 'Duration', p.duration, ph)}
      ${tri('desc', 'Short description for students', p.description, ph, {area: true})}
      <h3>How to apply</h3>
      <div class="admin-row">
        <label>Entry after${sel('entryAfter', [[11, 'After Grade 11'], [9, 'After Grade 9']], r.entryAfter)}</label>
        <label>Pathway${sel('pathway', [['direct', 'Direct entry'], ['college', 'College programme'], ['foundation', 'Foundation year'], ['transfer', 'Transfer']], r.pathway)}</label>
        <label>ЕНТ / ҰБТ / UNT${sel('unt', [['required', 'Required'], ['not_required', 'Not required'], ['unknown', 'To be confirmed']], r.tests?.UNT?.status || 'unknown')}</label>
      </div>
      ${tri('elig', 'Eligibility', r.eligibility, ph, {area: true})}
      ${tri('subj', 'School subjects or UNT subjects', r.subjects, ph)}
      ${tri('next', 'Next step for students', r.nextAction, ph, {area: true})}
      <div class="admin-row">
        <label>Tuition per period (leave empty if unknown)<input name="amount" type="number" min="0" step="1" inputmode="numeric" value="${r.tuition?.amount ?? ''}"></label>
        <label>Currency${sel('currency', currencyCodes.map(c => [c, c]), r.tuition?.currency || 'KZT')}</label>
        <label>Billing period<select name="period" data-no-i18n>${[['year', {en: 'per year', ru: 'в год', kk: 'жылына'}], ['programme', {en: 'whole programme', ru: 'за всю программу', kk: 'бүкіл бағдарлама үшін'}], ['credit', {en: 'per credit', ru: 'за кредит', kk: 'кредит үшін'}], ['unknown', {en: 'to be confirmed', ru: 'уточняется', kk: 'нақтыланады'}]].map(([v, l]) => `<option value="${v}" ${v === (r.tuition?.period && r.tuition.period !== 'unknown' ? r.tuition.period : 'year') ? 'selected' : ''}>${l[ctx.lang()] || l.en}</option>`).join('')}</select></label>
      </div>
      <h3>Evidence</h3>
      <div class="admin-row">
        <label class="wide">Official page (https://…)<input name="sourceUrl" type="url" required value="${esc(b.sourceUrl)}" placeholder="https://"></label>
        <label>Application deadline (optional)<input name="deadlineDate" type="date" value="${esc(b.deadlineDate || '')}"></label>
      </div>
      <label class="check"><input type="checkbox" name="published" ${b.published ? 'checked' : ''}> Publish now (visible to every visitor)</label>
      <p class="form-error" role="alert"></p>
      <div class="admin-form-actions"><button class="primary" type="submit">Save changes</button>${btn('adm-cancel', 'Cancel', 'text-btn')}</div>
    </form>`;
  }

  async function submitAdminForm(form) {
    const f = new FormData(form), get = k => String(f.get(k) || '').trim(), err = form.querySelector('.form-error');
    const triVals = name => [get(`${name}.en`), get(`${name}.ru`), get(`${name}.kk`)];
    const fields = ['inst', 'city', 'prog', 'qual', 'dur', 'desc', 'elig', 'subj', 'next'].map(n => [n, triVals(n)]);
    const missing = fields.find(([, v]) => v.some(x => !x));
    if (missing) { err.textContent = tr('Fill in all three languages for every text field.'); form.querySelector(`[name="${missing[0]}.${['en', 'ru', 'kk'][missing[1].findIndex(x => !x)]}"]`)?.focus(); return; }
    const url = get('sourceUrl');
    if (!/^https:\/\/[^\s]+\.[^\s]+/.test(url)) { err.textContent = tr('Add the official page address starting with https://'); form.querySelector('[name=sourceUrl]').focus(); return; }
    const amountText = get('amount'), amount = amountText === '' ? null : Number(amountText);
    if (amount !== null && !(amount >= 0)) { err.textContent = tr('Tuition must be a number.'); return; }
    const v = Object.fromEntries(fields.map(([n, vals]) => [n, vals[0]]));
    const phrases = fields.map(([, vals]) => vals);
    const base = editing, key = base.isNew ? `adm-${slug(v.prog)}-${rand()}` : base.route.id;
    const code = get('country'), country = countryRecords.find(c => c.code === code);
    const intl = code !== 'KZ';
    const applicant = intl ? 'International applicants' : 'Kazakhstan school leavers';
    const interest = get('interest');
    const institution = {...(base.isNew ? {aliases: [], sourceIds: []} : clone(base.institution)),
      id: base.isNew ? `adm-i-${slug(v.inst)}-${rand()}` : base.institution.id, name: v.inst, country: country.labels.en,
      region: code === 'KZ' ? 'Kazakhstan' : (countryRegions[code] === 'Antarctica' ? 'Asia' : countryRegions[code]), city: v.city};
    const sourceId = `adm-s-${key}`;
    const knownSource = ctx.sourceIdForUrl(url);
    const source = knownSource ? null : {id: sourceId, url, title: `${v.inst}: ${v.prog}`, checked: today(), cycle: 'current catalogue', applicant, status: 'partial', note: 'Added in the admin panel; a school reviewer should confirm it.'};
    const sid = knownSource || sourceId;
    if (!institution.sourceIds?.length) institution.sourceIds = [sid];
    const programme = {...(base.isNew ? {credits: 'Not yet verified', descriptionLanguage: 'en', curriculum: 'Check the current study plan with the institution.', practical: 'Programme-specific practice arrangements need verification.'} : clone(base.programme)),
      id: base.isNew ? `adm-p-${key}` : base.programme.id, institutionId: institution.id, name: v.prog, field: interestField[interest],
      subjectCodes: base.isNew || !(base.programme.subjectCodes || []).some(c => interests.find(g => g.id === interest).prefixes.some(p => c.startsWith(p))) ? [interestCode[interest]] : base.programme.subjectCodes,
      qualification: v.qual, duration: v.dur, languages: [get('language') || 'To be confirmed'], description: v.desc, campus: v.city,
      sourceIds: [...new Set([sid, ...(base.isNew ? [] : base.programme.sourceIds || [])])]};
    const tests = base.isNew ? Object.fromEntries(['UNT', 'SAT', 'ACT', 'IELTS', 'TOEFL', 'ENGLISH'].map(k => [k, {status: 'unknown', detail: UNKNOWN}])) : clone(base.route.tests);
    const untStatus = get('unt');
    tests.UNT = {status: untStatus, detail: untStatus === 'required' ? 'UNT is required for this programme; check the current minimum score.' : untStatus === 'not_required' ? 'UNT is not required for this applicant route.' : UNKNOWN};
    const route = {...(base.isNew ? {name: intl ? 'International applicant route' : 'School-leaver UNT route', cycle: 'current catalogue', applicant, recognition: 'Confirm diploma and document requirements with the admissions office.', mandatoryFees: 'Ask for the current mandatory-fee schedule.', living: 'No verified living-cost estimate.', questions: ['Confirm the selected intake, tuition, funding conditions and document deadlines before applying.']} : clone(base.route)),
      id: base.isNew ? `adm-r-${key}` : base.route.id, programmeId: programme.id, entryAfter: Number(get('entryAfter')), pathway: get('pathway'),
      eligibility: v.elig, subjects: v.subj, nextAction: v.next, tests,
      tuition: {amount, currency: get('currency'), period: amount === null ? 'unknown' : get('period'), note: amount === null ? 'Current domestic tuition and its billing period need verification.' : 'Entered in the admin panel from the official page.'},
      sourceIds: [...new Set([sid, ...(base.isNew ? [] : base.route.sourceIds || [])])]};
    const date = get('deadlineDate');
    const deadline = /^\d{4}-\d{2}-\d{2}$/.test(date) ? {id: `adm-d-${key}`, routeIds: [route.id], type: 'admission', label: 'Application deadline', date, time: null, timezone: null, cycle: 'current catalogue', applicant, status: 'confirmed', nextAction: 'Check the deadline on the official page before applying.', sourceIds: [sid]} : null;
    const published = f.get('published') === 'on';
    try {
      await backend.admin.saveRecord({kind: 'bundle', id: key, published, data: {institution, programme, route, source, deadline, phrases}});
      editing = null; toast(published ? 'Saved and published. Reload the page to see it in the catalogue.' : 'Saved as a draft.'); await fillAdmin();
    } catch (error) { err.textContent = tr(errorText(error)); }
  }

  async function usersTab() {
    const users = await backend.admin.users();
    const rows = users.map(u => `<tr class="${u.blocked ? 'is-blocked' : ''}"><td data-no-i18n><strong>${esc(u.display_name || '—')}</strong><small>${esc(u.email)}</small></td>
      <td>${u.grade ? `Grade ${u.grade}` : 'Not set'}</td><td><span class="tag ${u.role === 'admin' ? 'stage-11' : ''}">${u.role === 'admin' ? 'Administrator' : 'Student'}</span>${u.blocked ? ' <span class="tag danger-tag">Blocked</span>' : ''}</td>
      <td data-no-i18n>${esc(String(u.created_at || '').slice(0, 10))}</td>
      <td class="row-actions-cell">${u.id === user.id ? '<small>This is you</small>' : `${btn('adm-role', u.role === 'admin' ? 'Make student' : 'Make admin', 'text-btn', `data-id="${esc(u.id)}" data-role="${u.role === 'admin' ? 'student' : 'admin'}"`)}${btn('adm-block', u.blocked ? 'Unblock' : 'Block', 'text-btn danger', `data-id="${esc(u.id)}" data-blocked="${!u.blocked}"`)}`}</td></tr>`).join('');
    return `<p class="subtle">${tr('Total accounts')}: <span data-no-i18n>${users.length}</span></p><div class="scroll"><table class="admin-table"><thead><tr><th>User</th><th>Grade</th><th>Role</th><th>Registered</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function bars(rows, total) {
    if (!rows.length) return '<p class="subtle">No data yet.</p>';
    const max = Math.max(...rows.map(r => r[1]), 1);
    return `<ul class="stat-bars">${rows.map(([label, n, raw]) => `<li><span class="stat-label"${raw ? ' data-no-i18n' : ''}>${esc(label)}</span><span class="stat-track"><span style="width:${Math.max(4, Math.round(n / max * 100))}%"></span></span><span class="stat-n" data-no-i18n>${n}</span></li>`).join('')}</ul>`;
  }
  async function statsTab() {
    const s = await backend.admin.stats(), routes = ctx.routes(), byId = new Map(routes.map(r => [r.id, r]));
    const saved = (s.saved || []).filter(x => byId.has(x.route_id));
    const tally = (fn) => { const m = new Map(); for (const {route_id, count} of saved) { const key = fn(byId.get(route_id)); if (key) m.set(key, (m.get(key) || 0) + count); } return [...m].sort((a, b) => b[1] - a[1]).slice(0, 8); };
    const interestOf = r => interests.find(g => subjectMatches(r.p, g.id));
    const gradeRows = Object.entries(s.students_by_grade || {}).sort().map(([g, n]) => [g === 'unknown' ? tr('Not set') : tr(`Grade ${g}`), n, true]);
    return `<div class="stat-cards"><div><strong data-no-i18n>${s.users ?? 0}</strong><span>Total accounts</span></div><div><strong data-no-i18n>${s.signups_30d ?? 0}</strong><span>New in the last 30 days</span></div><div><strong data-no-i18n>${saved.reduce((a, x) => a + x.count, 0)}</strong><span>Saved options (top 20)</span></div></div>
      <div class="stat-grid">
        <section><h3>Most saved options</h3>${bars(saved.slice(0, 10).map(x => [routeLabel(byId.get(x.route_id)), x.count, true]))}</section>
        <section><h3>Popular interest groups</h3>${bars(tally(r => interestOf(r)?.labels[ctx.lang()]).map(([k, n]) => [k, n, true]))}</section>
        <section><h3>Popular countries</h3>${bars(tally(r => tr(r.i.country)).map(([k, n]) => [k, n, true]))}</section>
        <section><h3>Accounts by grade</h3>${bars(gradeRows)}</section>
      </div>`;
  }

  // ---- Events ----------------------------------------------------------------------
  document.addEventListener('click', async e => {
    const el = e.target.closest('[data-action]'); if (!el) return;
    const a = el.dataset.action;
    if (a.startsWith('adm-') && !isAdmin()) return;
    if (a === 'acct-open') openDialog(user ? null : 'signin');
    else if (a === 'acct-close') dialog.close();
    else if (a === 'acct-mode') { if(el.dataset.mode === 'signup' && backend.mode !== 'demo') return; authMode = el.dataset.mode; paintDialog(); dialog.querySelector('input')?.focus(); }
    else if (a === 'acct-signout') {
      try {
        await backend.auth.signOut();
        recovery = false;
        await switchSession(null);
        dialog.close();
        toast('Signed out.');
      } catch (error) { toast(errorText(error)); }
    }
    else if (a === 'page' && el.closest('#account')) dialog.close();
    else if (a === 'adm-tab') { adminTab = el.dataset.tab; ctx.render(); }
    else if (a === 'adm-new') { editing = blankBundle(); await fillAdmin(); $('#admin-form input')?.focus(); }
    else if (a === 'adm-load') { const id = $('#adm-existing')?.value; const r = ctx.routes().find(x => x.id === id); if (!r) return; editing = bundleFromRoute(r); await fillAdmin(); $('#admin-form')?.scrollIntoView({block: 'start'}); }
    else if (a === 'adm-cancel') { editing = null; await fillAdmin(); }
    else if (a === 'adm-edit' || a === 'adm-publish' || a === 'adm-delete') {
      const revision = sessionRevision;
      const rec = (await backend.admin.records()).find(x => x.id === el.dataset.id);
      if (!rec || revision !== sessionRevision || !isAdmin()) return;
      if (a === 'adm-edit') { const d = rec.data; editing = {isNew: false, published: rec.published, institution: d.institution, programme: d.programme, route: d.route, sourceUrl: d.source?.url || ctx.sourceUrl(d.route.sourceIds?.[0]) || '', deadlineDate: d.deadline?.date || '', phrases: d.phrases || []}; await fillAdmin(); $('#admin-form')?.scrollIntoView({block: 'start'}); }
      else if (a === 'adm-publish') { await backend.admin.saveRecord({...rec, published: !rec.published}).catch(err => toast(errorText(err))); toast(rec.published ? 'Unpublished.' : 'Published. Reload the page to see it in the catalogue.'); await fillAdmin(); }
      else { el.closest('td').innerHTML = `${btn('adm-delete-yes', 'Delete for good', 'text-btn danger', `data-id="${esc(rec.id)}"`)}${btn('adm-cancel', 'Cancel', 'text-btn')}`; localize(el.closest('table') || document.body); }
    }
    else if (a === 'adm-delete-yes') { await backend.admin.deleteRecord('bundle', el.dataset.id).catch(err => toast(errorText(err))); toast('Deleted.'); await fillAdmin(); }
    else if (a === 'adm-role') { await backend.admin.setRole(el.dataset.id, el.dataset.role).catch(err => toast(errorText(err))); await fillAdmin(); }
    else if (a === 'adm-block') { await backend.admin.setBlocked(el.dataset.id, el.dataset.blocked === 'true').catch(err => toast(errorText(err))); await fillAdmin(); }
  });
  document.addEventListener('submit', async e => {
    if (e.target.id === 'auth-form') { e.preventDefault(); await submitAuth(e.target); }
    else if (e.target.id === 'profile-form') {
      e.preventDefault(); const f = new FormData(e.target);
      await backend.profile.update({display_name: String(f.get('display_name') || '').trim().slice(0, 60), grade: f.get('grade') ? Number(f.get('grade')) : null}).catch(err => toast(errorText(err)));
      await refreshProfile(); paintDialog(); toast('Changes saved.');
    } else if (e.target.id === 'admin-form' && isAdmin()) { e.preventDefault(); await submitAdminForm(e.target); }
  });

  return {
    start, headerButton, adminPage, isAdmin,
    afterRender(page) { if (page === 'admin' && isAdmin()) fillAdmin(); if (dialog.open) localize(dialog); },
    hasSession: () => !!sessionId,
    canChangeLists: () => !sessionId || listsReady,
    listsChanged(saved, compare) { if (user && listsReady) backend.lists.save(saved, compare).catch(() => toast('Could not sync your saved options.')); }
  };
}
