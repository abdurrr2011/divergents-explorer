import {initSwiftUI,enhanceSelects,placeNavIndicator,animateCards,animatePageTransition} from './swift-ui.mjs';
import {initialPlan,planFromFit,localToday,planSteps,planStepReady,buildAdmissionPlan,planCalendar} from './admission-plan.mjs';
import {planView} from './plan-view.mjs';
import {currentGrade,schoolGradePicker} from './school-grade.mjs';
import {forkGraphic,placePathwayIndicator,flash} from './fork.mjs';
import {budgetPreset, changeBudgetCurrency} from './fit-budget.mjs';
import {togglePriority} from './fit-priorities.mjs';
import {fitPage,fitStepAnswered,newFit,restoreFit} from './fit-view.mjs';
import {programmeName} from './programme-names.mjs';
import {campusPhotos,photoRecords} from './campus-photos.mjs';
import {comparisonTests,nearestDeadline} from './comparison.mjs';
import {interests,interestTopics,interestDescription,catalogueSummary} from './interests.mjs';
import {countryMatches,countryInRegion,countryLabel,destinationOptions,destinationRegions} from './destinations.mjs';
import {subjectMatches} from './subjects.mjs';
import {translateText,localizeDOM,searchAliases,addPhrases} from './localize.mjs';
import {createBackend,applyCatalogueRecords} from './backend.mjs';
import {createAccounts} from './accounts.mjs';
import {translations} from './i18n.mjs';
import {calendarWords} from './ui-i18n.mjs';
import {regions,coverageLabels,testLabels,money,enrich,filterRoutes,deadlineState,addComparison,safeStored,safeSave} from './logic.mjs';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let storage;try{storage=window.localStorage;}catch{storage={getItem:()=>null,setItem:()=>{throw Error('Unavailable');}};}
const themeKey='divergents.theme';
const deviceTheme=window.matchMedia?.('(prefers-color-scheme: dark)');
const storedTheme=safeStored(storage,themeKey,null);
let theme=['light','dark'].includes(storedTheme)?storedTheme:null;
function applyTheme(){
  const mode=theme||(deviceTheme?.matches?'dark':'light');
  document.documentElement.dataset.theme=mode;
  $('meta[name="theme-color"]').content=mode==='dark'?'#000000':'#f2f2f7';
  $('.theme-toggle')?.setAttribute('aria-pressed',String(mode==='dark'));
}
applyTheme();
deviceTheme?.addEventListener('change',applyTheme);
const prefs=safeStored(storage,'divergents.preferences',{});
let lang=['en','kk','ru'].includes(prefs.lang)?prefs.lang:'en',year=+prefs.year||2027;
let saved=safeStored(storage,'divergents.shortlist',[]),compare=safeStored(storage,'divergents.compare',[]),page=window.location?.hash==='#plan'?'plan':window.location?.hash==='#fit'?'fit':'explore',selected=null,onlySaved=false;
let f={fields:[],year,costUnknown:true,testUnknown:false};
let visibleLimit=6,locationOpen=false;
const fitKey='divergents.fitFinder';
let fit=restoreFit(safeStored(storage,fitKey,null));
function saveFit(){safeSave(storage,fitKey,fit);}
let grade=currentGrade(prefs.currentGrade);
const planKey='divergents.admissionPlan';
const storedPlan=safeStored(storage,planKey,null);
let plan={...initialPlan(grade),...storedPlan};
if(!Number.isInteger(plan.step)||plan.step<0||plan.step>4)plan=initialPlan(grade);
const d=await fetch('./catalogue-data.json').then(r=>{if(!r.ok)throw Error('Catalogue unavailable');return r.json();}).catch(e=>{$('#main').innerHTML='<div class="empty">The catalogue could not load. Please reload this page.</div>';localizeDOM($('#main'),lang);throw e;});
const backend=await createBackend(storage).catch(()=>null);
if(backend)applyCatalogueRecords(d,await backend.catalogue.published().catch(()=>[]),addPhrases);
const routes=enrich(d);
if(plan.step>0 && !routes.some(r=>r.id===plan.routeId))plan=initialPlan(grade);
saved=Array.isArray(saved)?saved.filter(id=>routes.some(r=>r.id===id)):[];compare=Array.isArray(compare)?compare.filter(id=>routes.some(r=>r.id===id)).slice(0,3):[];
const t=k=>translations[lang][k]||translations.en[k]||k;
function localize(root=document.body){localizeDOM(root,lang);}
const tr=value=>translateText(value,lang);
for(const r of routes)r.searchAliases=searchAliases(r);
function persist(){safeSave(storage,'divergents.preferences',{lang,year,currentGrade:grade});}
function toast(message){$('#toast').textContent=tr(message);$('#toast').classList.add('show');setTimeout(()=>$('#toast').classList.remove('show'),3500);}
function storeList(){if(accounts?.hasSession()){accounts.listsChanged(saved,compare);return;}if(!safeSave(storage,'divergents.shortlist',saved)||!safeSave(storage,'divergents.compare',compare))toast('Browser storage unavailable. Changes will last for this visit only.');}
function btn(action,label,cls='',attrs=''){return `<button type="button" data-action="${action}" class="${cls}" ${attrs}>${label}</button>`;}
function options(values,current,any=t('all')){return `<option value="">${esc(any)}</option>`+values.map(v=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(v)}</option>`).join('');}
const navIcons={"explore": "<circle cx=\"10.5\" cy=\"10.5\" r=\"6.5\"/><path d=\"m16 16 4.5 4.5\"/>", "fit": "<path d=\"M4 12h6c4 0 4-6 10-6M10 12c4 0 4 6 10 6\"/>", "shortlist": "<path d=\"M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z\"/>", "compare": "<path d=\"M4 6h7v13H4zM13 4h7v15h-7z\"/>", "calendar": "<rect x=\"4\" y=\"5\" width=\"16\" height=\"15\" rx=\"3\"/><path d=\"M4 10h16M9 3v4M15 3v4\"/>", "admin": "<path d=\"M12 3 4.5 6v5.5c0 4.6 3.1 8 7.5 9.5 4.4-1.5 7.5-4.9 7.5-9.5V6Z\"/><path d=\"m9 12 2 2 4-4\"/>"};
function themeButton(){
  return btn('theme-toggle',
    '<svg class="theme-moon" aria-hidden="true" viewBox="0 0 24 24"><path d="M20.9 13.4A9 9 0 0 1 10.6 3.1 9 9 0 1 0 20.9 13.4Z"/></svg>'+
    '<svg class="theme-sun" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>',
    'theme-toggle',`aria-label="Dark theme" title="Switch light or dark theme" aria-pressed="${document.documentElement.dataset.theme==='dark'}"`);
}
function header(){document.documentElement.lang=lang;document.title=tr('Divergents · Find your next direction');document.querySelector('meta[name=description]').content=tr('Explore colleges and universities after Grade 9 or Grade 11 with Divergents. Search, save and compare your options.');$('.skip').textContent=tr('Skip to content');$('#header').innerHTML=`<div class="header-inner"><a class="brand" href="#" data-action="home"><span class="brandmark" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M6 16h8c4 0 5-7 12-7M14 16c4 0 5 7 12 7"/><circle cx="26" cy="9" r="2.6"/></svg></span><span>Divergents</span></a><nav aria-label="Main navigation">${['explore','fit','plan','shortlist','compare','calendar',...(accounts?.isAdmin()?['admin']:[])].map(p=>btn('page',`<svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true">${navIcons[p]||'<path d="M6 4h12v16H6zM9 8h6m-6 4h6m-6 4h4"/>'}</svg><span class="nav-label">${p==='fit'?'Fit Finder':p==='plan'?'My Admission Plan':p==='admin'?'Admin':t(p)}</span>${p==='shortlist'&&saved.length?` <span class="count">${saved.length}</span>`:''}`,page===p?'active':'',`data-page="${p}" aria-current="${page===p?'page':'false'}"`)).join('')}</nav>${accounts?accounts.headerButton():''}<div class="header-tools">${themeButton()}<label class="language"><span class="sr">Interface language</span><select id="lang"><option value="en" ${lang==='en'?'selected':''}>EN</option><option value="kk" ${lang==='kk'?'selected':''}>ҚАЗ</option><option value="ru" ${lang==='ru'?'selected':''}>РУС</option></select></label></div></div>`;}
function hero(){return `<section class="hero simple-hero"><div class="hero-content"><div class="hero-copy"><h1>Where would you like to study?</h1><p class="hero-subtitle">Start with a country or an interest.</p></div><div class="hero-grid">${forkGraphic(grade,f.stage||'',lang)}<div class="hero-controls">${schoolGradePicker(grade)}<p id="pathway-caption" class="pathway-caption">When would you like to start college or university?</p><div class="pathway-choices" role="group" aria-labelledby="pathway-caption"><span class="pathway-indicator" aria-hidden="true"></span>${btn('entry','After Grade 9','pathway-choice '+(f.stage==='9'?'selected':''),'data-stage="9" aria-pressed="'+(f.stage==='9')+'"')}${btn('entry','After Grade 11','pathway-choice '+(f.stage==='11'?'selected':''),'data-stage="11" aria-pressed="'+(f.stage==='11')+'"')}${btn('entry','All options','pathway-choice '+(!f.stage?'selected':''),'data-stage="" aria-pressed="'+(!f.stage)+'"')}</div></div></div></div></section>`;}
function selectFilter(id,label,vals,current){return `<label>${label}<select id="${id}" data-filter="${id}">${options(vals,current)}</select></label>`;}
function locationFilter(){const value=f.country?countryLabel(f.country,lang):f.region?tr(f.region):tr('All regions');return `<div class="location-filter"><span id="location-label">${t('country')}</span><details id="location-picker" class="location-picker" ${locationOpen?'open':''}><summary aria-labelledby="location-label location-value"><span id="location-value" data-no-i18n>${esc(value)}</span><svg class="sw-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.2 6.2 8 10l3.8-3.8"/></svg></summary><div class="location-panel"><p>Choose a region, then a country.</p><div class="region-choices" role="group" aria-label="Choose a region">${btn('location-region','All regions','region-choice '+(!f.region?'selected':''),'data-region="" aria-pressed="'+(!f.region)+'"')}${destinationRegions.filter(region=>region!=='Antarctica').map(region=>btn('location-region',esc(tr(region)),'region-choice '+(f.region===region?'selected':''),`data-region="${region}" aria-pressed="${f.region===region}"`)).join('')}</div>${f.region?`<label class="country-refinement">${t('country')}<select id="country" data-filter="country"><option value="">All countries in this region</option>${destinationOptions(lang,f.region).map(row=>`<option data-no-i18n value="${row.code}" ${f.country===row.code?'selected':''}>${esc(row.labels[lang])}</option>`).join('')}</select></label>`:''}${btn('location-done','Done','text-btn location-done')}</div></details></div>`;}
function filters(){const selected=f.fields[0]||'';const topicOption=row=>`<option data-no-i18n value="${row.id}" ${selected===row.id?'selected':''}>${esc(row.labels[lang])}</option>`;return `<aside class="filters" aria-label="${t('filters')}">${locationFilter()}<label>Study Subjects<select id="subject" data-filter="subject" aria-describedby="subject-help"><option value="">All interests</option>${interests.map(group=>{const topics=interestTopics.filter(row=>row.parentId===group.id);return topics.length?`<optgroup label="${esc(group.labels[lang])}">${topicOption(group)}${topics.map(topicOption).join('')}</optgroup>`:topicOption(group);}).join('')}</select><span id="subject-help" class="subject-help" data-no-i18n ${!selected?'hidden':''}>${esc(interestDescription(selected,lang))}</span></label>${btn('reset',t('reset'),'text-btn reset-simple')}</aside>`;}

function photoLicense(photo){return /^CC(?:0|[ -])/.test(photo.license)?photo.license:/public domain|^PD\b/i.test(photo.license)?tr('Public domain'):tr('Photo source');}
function campusImage(institution,variant='card'){const photo=campusPhotos[institution.id];if(!photo)return variant==='detail'?'':`<div class="campus-photo campus-photo--${variant} campus-photo--none" aria-hidden="true"></div>`;return `<figure class="campus-photo campus-photo--${variant}"><img data-campus-photo="${institution.id}" src="./${photo.src}" alt="${esc(photo.alt[lang])}" width="${photo.width}" height="${photo.height}" loading="lazy" decoding="async" style="object-position:${esc(photo.position||'50% 50%')}">${photo.needsContextCaption&&variant!=='detail'?`<span class="photo-context" data-no-i18n>${esc(photo.caption[lang])}</span>`:''}<span class="photo-fallback" hidden>${tr('Photo unavailable')}</span><figcaption class="photo-credit${variant==='detail'?'':' photo-credit--compact'}" data-no-i18n><a href="${esc(photo.sourcePage)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(tr('Photo source'))}: ${esc(photo.caption[lang])} · ${esc(photo.credit)} · ${esc(photoLicense(photo))}" title="${esc(photo.caption[lang])} · ${esc(photo.credit)} · ${esc(photoLicense(photo))}">${variant==='detail'?'':'<span class="credit-icon" aria-hidden="true">©</span>'}<span class="credit-text">${esc(photo.credit)} · ${esc(photoLicense(photo))}</span></a></figcaption></figure>${variant==='detail'?`<p class="campus-caption" data-no-i18n>${esc(photo.caption[lang])}</p>`:''}`;}
function photoCredits(){return `<details class="about-section photo-credits"><summary>Photo credits</summary><ul class="sources">${photoRecords.map(photo=>{const institution=d.institutions.find(i=>i.id===photo.institutionId);return `<li><strong>${esc(tr(institution.name))}</strong><p class="photo-caption" data-no-i18n>${esc(photo.caption[lang])}</p><span data-no-i18n>${esc(photo.credit)} · ${photo.licenseUrl?`<a href="${esc(photo.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(photoLicense(photo))}</a>`:esc(photoLicense(photo))}</span> · <a href="${esc(photo.sourcePage)}" target="_blank" rel="noopener noreferrer">Photo source ↗</a></li>`;}).join('')}</ul></details>`;}
function routeCard(r,extra=''){const multiple=routes.filter(x=>x.programmeId===r.programmeId&&x.entryAfter===r.entryAfter).length>1;return `<article class="route-card">${campusImage(r.i)}<div class="card-top"><span class="tag stage-${r.entryAfter}">${r.entryAfter===9?'After Grade 9':'After Grade 11'}</span>${btn('save',`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>`,'bookmark',`data-id="${r.id}" aria-label="${saved.includes(r.id)?t('remove'):t('save')} ${esc(programmeName(r.p,lang))} ${esc(r.name)}" aria-pressed="${saved.includes(r.id)}"`)}</div><p class="institution">${esc(r.i.name)}</p><h3>${esc(programmeName(r.p,lang))}</h3><p class="location">${esc(r.i.city)} · ${esc(r.i.country)}</p>${multiple?`<p class="route-name">${esc(r.name)}</p>`:''}${r.tuition?.amount!=null?`<div class="simple-price"><small>Tuition reference</small><strong>${esc(money(r.tuition,lang))}</strong></div>`:''}${routeMeta(r,true)}${extra}<div class="card-footer">${btn('detail','Details','primary',`data-id="${r.id}"`)}${btn('compare',`${compare.includes(r.id)?'✓ ':''}${t('compare')}`,'compare-btn',`data-id="${r.id}" aria-pressed="${compare.includes(r.id)}"`)}</div></article>`;}

const kkMonths=['қаң.','ақп.','нау.','сәу.','мам.','мау.','шіл.','там.','қыр.','қаз.','қар.','жел.'];
function shortDate(date){if(lang==='kk'){const [y,m,dd]=date.split('-');return `${+dd} ${kkMonths[+m-1]} ${y}`;}return new Intl.DateTimeFormat(lang,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));}
function routeMeta(r,block=false){const next=nearestDeadline(r,year);const bits=[];if(next)bits.push(`<span class="badge badge-due${(new Date(next.date+'T12:00:00Z')-Date.now())/864e5<=30?' is-soon':''}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg><span>Apply by</span> <time datetime="${next.date}" data-no-i18n>${esc(shortDate(next.date))}</time></span>`);if(r.awards.length)bits.push(`<span class="badge badge-grant">Grant available</span>`);return bits.length?`<${block?'p':'span'} class="route-meta">${bits.join('')}</${block?'p':'span'}>`:'';}
function institutionGroups(list){const groups=new Map();for(const r of list){if(!groups.has(r.i.id))groups.set(r.i.id,{i:r.i,routes:[]});groups.get(r.i.id).routes.push(r);}return [...groups.values()];}
function programmeRow(r,showStage=true){const multiple=routes.filter(x=>x.programmeId===r.programmeId&&x.entryAfter===r.entryAfter).length>1;const price=r.tuition?.amount!=null?`<span class="row-price">${esc(money(r.tuition,lang))}</span>`:'';return `<li class="programme-row"><button type="button" class="programme-open" data-action="detail" data-id="${r.id}"><span class="programme-title">${showStage?`<span class="tag stage-${r.entryAfter}">${r.entryAfter===9?'After Grade 9':'After Grade 11'}</span>`:''}<span class="programme-name">${esc(programmeName(r.p,lang))}</span></span>${multiple?`<span class="programme-route">${esc(r.name)}</span>`:''}${price||routeMeta(r)?`<span class="programme-meta">${price}${routeMeta(r)}</span>`:''}</button><span class="row-actions">${btn('save',`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>`,'bookmark',`data-id="${r.id}" aria-label="${saved.includes(r.id)?t('remove'):t('save')} ${esc(programmeName(r.p,lang))} ${esc(r.name)}" aria-pressed="${saved.includes(r.id)}"`)}${btn('compare',`<svg viewBox="0 0 24 24" aria-hidden="true">${compare.includes(r.id)?'<path d="m5 12.5 4.5 4.5L19 7.5"/>':'<path d="M12 5v14M5 12h14"/>'}</svg>`,'compare-toggle',`data-id="${r.id}" aria-pressed="${compare.includes(r.id)}" aria-label="${t('compare')} ${esc(programmeName(r.p,lang))} ${esc(r.name)}" title="${t('compare')}"`)}</span></li>`;}
// The grade label only helps when one card mixes entry after Grade 9 and after Grade 11.
function institutionCard(g){const mixed=!f.stage&&new Set(g.routes.map(r=>r.entryAfter)).size>1;return `<article class="inst-card">${campusImage(g.i)}<div class="inst-body"><h3>${esc(g.i.name)}</h3><p class="location">${esc(g.i.city)} · ${esc(g.i.country)}</p><ul class="programme-list">${g.routes.map(r=>programmeRow(r,mixed)).join('')}</ul></div></article>`;}
function quickPicks(){const field=f.fields[0]||'';const label=id=>interests.find(x=>x.id===id)?.labels[lang]||id;const kz=f.region==='Kazakhstan'&&!f.country;return `<div class="quick-picks" role="group" aria-label="Popular searches">${['it','health'].map(id=>btn('quick-field',`<span data-no-i18n>${esc(label(id))}</span>`,'chip',`data-field="${id}" aria-pressed="${field===id}"`)).join('')}${btn('quick-region','Kazakhstan','chip',`aria-pressed="${kz}"`)}${btn('quick-unt','With UNT','chip',`aria-pressed="${f.test==='UNT'}"`)}</div>`;}
function explorer(){return `${hero()}<div class="page-body explore-body"><section class="catalogue" id="catalogue"><div class="search-panel"><div class="search-wrap"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input type="search" id="search" value="${esc(f.q)}" placeholder="${t('search')}" aria-label="${t('search')}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="searchSuggest" autocomplete="off"><div id="searchSuggest" class="search-suggest" role="listbox" hidden></div></div>${quickPicks()}${filters()}</div><div class="catalogue-layout"><div><div class="result-bar"><strong id="resultCount" role="status" aria-live="polite"></strong></div><div class="active-filters" id="activeFilters"></div><div id="results" class="results"></div><div id="pagination" class="pagination"></div></div></div></section></div>`;}
function renderResults({reset=false}={}){if(reset)visibleLimit=6;const list=filterRoutes(routes,{...f,year});const later=f.stage==='9'&&filterRoutes(routes,{...f,stage:'11',year}).length;$('#resultCount').textContent=catalogueSummary(list,lang);$('#activeFilters').innerHTML='';const regionEmpty=f.region&&!routes.some(r=>countryInRegion(r.i.country,f.region));const countryGap=f.country&&!routes.some(r=>countryMatches(r.i.country,f.country));const subjectGap=f.fields.length&&!routes.some(r=>f.fields.some(field=>subjectMatches(r.p,field)));const groups=institutionGroups(list);$('#results').innerHTML=list.length?groups.slice(0,visibleLimit).map(institutionCard).join(''):`<div class="empty"><h3>${countryGap?'No verified programmes for this destination yet':subjectGap?'No verified programmes in this subject yet':regionEmpty?'Verified coverage is still growing here':t('empty')}</h3><p>${countryGap||subjectGap||regionEmpty?'We are still adding verified options here.':'Try another country, interest or search.'}</p>${later?btn('after11','See options after Grade 11','primary'):''}${btn('reset',t('reset'),later?'text-btn':'primary')}${btn('page',t('coverage'),'text-btn','data-page="coverage"')}</div>`;$('#pagination').innerHTML=groups.length>visibleLimit?btn('more','Show more','secondary','aria-controls="results"'):'';if($('#subject-help')){$('#subject-help').textContent=interestDescription(f.fields[0],lang);$('#subject-help').hidden=!f.fields.length;}for(const id of ['results','resultCount','activeFilters','pagination'])localize($('#'+id));markLoaded();packCards();animateCards($('#results'));}
let packWidth=0;const packObserver=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{const w=Math.round(entries[0].contentRect.width);if(w!==packWidth){packWidth=w;requestAnimationFrame(packCards);}}):null;
function packCards(){if(typeof getComputedStyle!=='function')return;const grid=document.getElementById('results');if(!grid)return;const cards=[...grid.querySelectorAll(':scope > .inst-card')];grid.classList.toggle('is-packed',cards.length>0);if(!cards.length)return;const cs=getComputedStyle(grid);const row=parseFloat(cs.gridAutoRows)||4;const gap=parseFloat(cs.rowGap)||0;for(const c of cards){c.style.gridRowEnd='';const h=c.getBoundingClientRect().height+(parseFloat(getComputedStyle(c).marginBottom)||0);c.style.gridRowEnd=`span ${Math.max(1,Math.ceil((h+gap)/(row+gap)))}`;}if(packObserver&&!grid.dataset.packWatch){grid.dataset.packWatch='1';packObserver.observe(grid);}for(const img of grid.querySelectorAll('img[data-campus-photo]'))if(!img.complete)img.addEventListener('load',packCards,{once:true});}
function markLoaded(){for(const img of document.querySelectorAll('img[data-campus-photo]'))if(img.complete&&img.naturalWidth)img.closest('.campus-photo')?.classList.add('loaded');}
function pageTitle(k,sub){return `<div class="page-title"><h1>${t(k)}</h1><p>${sub}</p></div>`;}
function shortlistPage(){return `<div class="page-body">${pageTitle('shortlist',t('local'))}<div class="results wide">${saved.length?saved.map(id=>routeCard(routes.find(r=>r.id===id))).join(''):`<div class="empty"><h2>A little curiosity goes a long way.</h2><p>Save any applicant route with the heart button. Come back here to compare your next steps.</p>${btn('page',t('explore'),'primary','data-page="explore"')}</div>`}</div></div>`;}
// Dates in words for each language; Kazakh is assembled by hand, like shortDate.
const dateParts=date=>{const [y,m,dd]=date.split('-').map(Number);return {y,m:m-1,dd};};
function longDate(date){const {y,m,dd}=dateParts(date);return calendarWords[lang].date(dd,m,y);}
function monthTitle(date){const {y,m}=dateParts(date);return calendarWords[lang].monthTitle(m,y);}
const dayCount=(date,today)=>Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/864e5);
function countdown(date,today){const n=dayCount(date,today);return n>=0?calendarWords[lang].days(n):calendarWords[lang].ago(-n);}
// A dated deadline is upcoming until its day ends; status alone decides "awaiting publication".
const isUndated=x=>!x.date||x.status==='awaiting_publication';
const isUpcoming=(x,today)=>!isUndated(x)&&x.status!=='historical'&&x.date>=today;
function deadlineHtml(x,today=localToday()){const state=deadlineState(x,year);const dated=!isUndated(x);const soon=dated&&isUpcoming(x,today)&&dayCount(x.date,today)<=30;const when=[x.time,x.timezone].filter(Boolean).map(esc).join(' · ');return `<article class="deadline${dated?'':' deadline--undated'}"><div class="deadline-when">${dated?`<time datetime="${x.date}" data-no-i18n>${esc(longDate(x.date))}</time><span class="deadline-countdown${soon?' is-soon':''}" data-no-i18n>${esc(countdown(x.date,today))}</span>`:'<strong>Date awaiting publication</strong>'}${dated&&when?`<span class="deadline-time">${when}</span>`:''}</div><div class="deadline-body"><span class="tag ${state==='Confirmed for selected cycle'?'green':''}">${esc(x.type)} · ${esc(state!=='Confirmed for selected cycle'&&isUpcoming(x,today)?x.cycle:state)}</span><h4>${esc(x.label)}</h4><details class="deadline-evidence"><summary>Applicant and official sources</summary><p><b>${t('next')}:</b> ${esc(x.nextAction)}</p><p>Cycle: ${esc(x.cycle)} · ${esc(x.applicant)}</p>${sourceList(x.sourceIds)}</details></div></article>`;}
function calendarPage(){const today=localToday();const ds=d.deadlines.filter(x=>!onlySaved||x.routeIds.some(id=>saved.includes(id)));const upcoming=ds.filter(x=>isUpcoming(x,today)).sort((a,b)=>a.date.localeCompare(b.date));const passed=ds.filter(x=>!isUndated(x)&&!upcoming.includes(x)).sort((a,b)=>b.date.localeCompare(a.date));const undated=ds.filter(isUndated);const pending=routes.filter(r=>(!onlySaved||saved.includes(r.id))&&!r.deadlines.some(x=>String(x.cycle).startsWith(String(year))&&x.status!=='historical'));const months=new Map();for(const x of upcoming){const key=x.date.slice(0,7);if(!months.has(key))months.set(key,[]);months.get(key).push(x);}return `<div class="page-body narrow calendar-page">${pageTitle('calendar','Keep track of your next steps.')}<div class="calendar-controls"><label>${t('year')}<input type="number" id="year" min="2026" max="2040" value="${year}"></label><label class="check"><input type="checkbox" id="onlySaved" ${onlySaved?'checked':''}> Shortlisted routes only</label></div>${upcoming.length?[...months.values()].map((list,index)=>index<2?`<section class="deadline-month"><h2 data-no-i18n>${esc(monthTitle(list[0].date))}</h2>${list.map(x=>deadlineHtml(x,today)).join('')}</section>`:`<details class="deadline-month deadline-month--later"><summary><span data-no-i18n>${esc(monthTitle(list[0].date))}</span> <span class="deadline-month-count">(${list.length})</span></summary>${list.map(x=>deadlineHtml(x,today)).join('')}</details>`).join(''):`<div class="empty"><h3>No upcoming confirmed dates yet</h3><p>Check the dates awaiting publication below.</p></div>`}${passed.length?`<details class="pending-routes historical-dates"><summary>Already passed (${passed.length})</summary>${passed.map(x=>deadlineHtml(x,today)).join('')}</details>`:''}${undated.length?`<details class="pending-routes undated-dates"><summary>Dates awaiting publication (${undated.length})</summary>${undated.map(x=>deadlineHtml(x,today)).join('')}</details>`:''}<details class="pending-routes"><summary>Routes awaiting ${year} deadline confirmation (${pending.length})</summary>${pending.map(r=>`<p>${btn('detail',`${esc(r.i.name)} · ${esc(programmeName(r.p,lang))}`,'text-btn',`data-id="${r.id}"`)}<small>${esc(r.nextAction)}</small></p>`).join('')}</details></div>`;}
function sourceList(ids){return `<ul class="sources">${[...new Set(ids||[])].map(id=>{const s=d.sources.find(s=>s.id===id);return s?`<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ↗</a><small>${t('checked')} ${esc(s.checked)} · ${esc(s.cycle)} · ${esc(s.status)}<br>${esc(s.applicant)}${s.note?`<br>${esc(s.note)}`:''}</small></li>`:'';}).join('')}</ul>`;}
function testsHtml(r){return `<dl class="tests">${Object.entries(r.tests).map(([key,value])=>`<div><dt>${key==='UNT'?'ЕНТ / ҰБТ / UNT':key==='ENGLISH'?'English evidence':key==='PSYCHOMETRIC'?'Psychometric assessment':key==='PEDAGOGICAL'?'Teaching aptitude assessment':key==='CREATIVE'?'Creative exam':key==='PORTFOLIO'?'Portfolio':esc(key)}<span class="status ${value.status}">${testLabels[value.status]||'Awaiting verification'}</span></dt><dd>${esc(value.detail)}</dd></div>`).join('')}</dl>`;}
function awardsHtml(r){return r.awards.length?r.awards.map(a=>`<article class="award"><span class="tag green">${esc(coverageLabels[a.coverage])}</span><h4>${esc(a.name)}</h4><p>${esc(a.benefits)}</p><dl><dt>Who may apply</dt><dd>${esc(a.eligibility)}</dd><dt>Separate steps</dt><dd>${esc(a.application)}</dd><dt>Renewal</dt><dd>${esc(a.renewal)}</dd><dt>Upfront / remaining expenses</dt><dd>${esc(a.upfront)}</dd></dl><small>Award cycle: ${esc(a.cycle)} · Selection is competitive; eligibility thresholds are not acceptance odds.</small>${sourceList(a.sourceIds)}</article>`).join(''):`<p>${t('noAwards')}. Funding is unknown, rather than assumed unavailable or guaranteed.</p>`;}
function keyFacts(r){const next=nearestDeadline(r,year);return `<dl class="key-facts"><div><dt>Tuition reference</dt><dd>${esc(money(r.tuition,lang))}</dd></div><div><dt>${t('exams')}</dt><dd><ul class="comparison-tests">${comparisonTests(r).map(item=>`<li class="${item.status}">${esc(item.label)}${item.english?'':`<small>${esc(testLabels[item.status])}</small>`}</li>`).join('')}</ul></dd></div><div><dt>Next confirmed deadline</dt><dd>${next?`<time datetime="${next.date}" data-no-i18n>${esc(shortDate(next.date))}</time><small>${esc(next.type)}</small>`:'No upcoming confirmed date'}</dd></div><div><dt>Scholarship options</dt><dd>${r.awards.length?[...new Set(r.awards.map(a=>coverageLabels[a.coverage]))].map(label=>`<span>${esc(label)}</span>`).join(''):'Scholarships to confirm'}</dd></div>${r.under18?`<div class="kf-wide"><dt>If you are under 18</dt><dd class="kf-note">${esc(r.under18)}</dd></div>`:''}</dl>`;}
function openDetail(id){const r=routes.find(r=>r.id===id);if(!r)return;selected=id;$('#detail').innerHTML=`<div class="detail-head"><span class="eyebrow">${esc(r.i.country)}</span>${btn('close',`${t('close')} ×`,'text-btn')}</div><div class="detail-body">${campusImage(r.i,'detail')}<p class="institution">${esc(r.i.name)}</p><h2 id="detail-title">${esc(programmeName(r.p,lang))}</h2><p class="detail-intro">${esc(r.p.description)}</p><div class="detail-meta"><span>After Grade ${r.entryAfter}</span><span>${esc(r.p.duration)}</span></div>${keyFacts(r)}<div class="detail-actions detail-actions--top">${btn('save',saved.includes(r.id)?t('saved'):t('save'),'primary',`data-id="${r.id}"`)}${btn('compare',`${compare.includes(r.id)?'✓ ':''}${t('compare')}`,'secondary',`data-id="${r.id}"`)}</div>${routes.filter(x=>x.programmeId===r.programmeId&&x.entryAfter===r.entryAfter).length>1?`<label class="route-picker">Admission option<select id="detail-route">${routes.filter(x=>x.programmeId===r.programmeId&&x.entryAfter===r.entryAfter).map(x=>`<option value="${x.id}" ${x.id===r.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>`:''}<section><h3>${t('curriculum')}</h3><p class="full-programme-title"><b>Full programme title:</b> ${esc(r.p.name)}</p><p>${esc(r.p.languages.join(', '))}</p><p>${esc(r.p.qualification)} · ${esc(r.p.duration)} · ${esc(r.p.credits)}</p><p>${esc(r.p.campus)}</p><p>${esc(r.p.curriculum)}</p><p><b>Practical experience:</b> ${esc(r.p.practical)}</p></section><section><h3>${t('eligibility')}</h3><p><b>Admission option:</b> ${esc(r.name)} · ${esc(r.pathway)}</p><p><b>Applicant:</b> ${esc(r.applicant)}</p><p>${esc(r.eligibility)}</p><p><b>School subjects:</b> ${esc(r.subjects)}</p><p><b>Diploma recognition:</b> ${esc(r.recognition)}</p>${r.prerequisiteRouteIds?.length?`<div class="notice"><b>Regular-offer prerequisite · one available academic route</b>${r.prerequisiteRouteIds.map(id=>btn('detail',`${esc(routes.find(x=>x.id===id)?.name)} →`,'text-btn',`data-id="${id}"`)).join('')}</div>`:''}</section><section><h3>${t('exams')}</h3>${testsHtml(r)}<p class="context-note">Missing or unknown requirements need verification. Published minimum scores only establish eligibility to be considered.</p></section><section><h3>${t('cost')}</h3><h4>${esc(money(r.tuition,lang))}</h4><p>${esc(r.tuition.note)}</p><p><b>${t('fees')}:</b> ${esc(r.mandatoryFees)}</p><p><b>${t('living')}:</b> ${esc(r.living)}</p><p class="context-note">Native currencies are kept separate; no KZT conversion or net-cost estimate is implied.</p></section><section><h3>${t('funding')}</h3>${awardsHtml(r)}</section><section><h3>${t('calendar')} · planned entry ${year}</h3>${r.deadlines.length?r.deadlines.map(deadlineHtml).join(''):'No sourced deadline record. Confirm the selected intake directly.'}${!r.deadlines.some(x=>String(x.cycle).startsWith(String(year))&&x.status!=='historical')?`<div class="notice">${year} cycle dates await confirmation.</div>`:''}</section>${r.questions?.length?`<section><h3>${t('questions')}</h3><ul>${r.questions.map(q=>`<li>${esc(q)}</li>`).join('')}</ul></section>`:''}<div class="next-detail"><span>↗</span><div><strong>${t('next')}</strong><p>${esc(r.nextAction)}</p></div></div><section><h3>${t('source')}</h3>${sourceList([...(r.p.sourceIds||[]),...r.sourceIds])}</section><section><h3>Suggest a source correction</h3><p>Copy this note for the school’s designated reviewer. No submission destination has been configured.</p><label>Correction or question<textarea id="correction" rows="3" placeholder="Which fact should a reviewer check? Add an official source if you have one."></textarea></label>${btn('correction',t('copy'),'secondary',`data-id="${r.id}"`)}</section></div>`;simplifyDetail();localize($('#detail'));if(!$('#detail').open)$('#detail').showModal();$('#detail').scrollTop=0;const db=$('#detail .detail-body');if(db)db.scrollTop=0;enhanceSelects($('#detail'));}
function simplifyDetail(){const body=$('#detail .detail-body');const groups=new Map();for(const section of [...body.querySelectorAll(':scope > section')]){const heading=section.querySelector('h3');if(!heading)continue;const title=heading.textContent;let group=title===t('curriculum')?'About the programme':[t('eligibility'),t('exams'),t('questions')].includes(title)?'How to apply':[t('cost'),t('funding')].includes(title)?'Costs and scholarships':title.startsWith(t('calendar'))?'Deadlines':'Official sources';if(!groups.has(group)){const details=document.createElement('details');details.className='detail-section';const summary=document.createElement('summary');summary.textContent=group;details.append(summary);section.before(details);groups.set(group,details);}const subtitle=document.createElement('h4');subtitle.textContent=title;heading.replaceWith(subtitle);groups.get(group).append(section);}const next=body.querySelector('.next-detail');if(next)groups.get('How to apply')?.append(next);for(const note of body.querySelectorAll('.context-note'))note.remove();}
function comparePage(){const rs=compare.map(id=>routes.find(r=>r.id===id));return `<div class="page-body compare-page">${pageTitle('compare',t('limit'))}${rs.length?`<div class="comparison-toolbar"><label>${t('year')}<input type="number" id="year" min="2026" max="2040" value="${year}"></label>${btn('clearCompare',t('clear'),'text-btn')}</div><section class="comparison-grid" style="--compare-count:${rs.length}" aria-label="Programme route comparison">${rs.map(r=>{const next=nearestDeadline(r,year);const multiple=routes.filter(x=>x.programmeId===r.programmeId&&x.entryAfter===r.entryAfter).length>1;return `<article class="comparison-card" data-comparison-id="${r.id}"><div class="comparison-header">${campusImage(r.i,'comparison')}<div class="comparison-heading"><p class="institution">${esc(r.i.name)}</p>${btn('compare','×','comparison-remove',`data-id="${r.id}" aria-label="${t('remove')} ${esc(programmeName(r.p,lang))} ${esc(r.name)}"`)}</div><h2>${esc(programmeName(r.p,lang))}</h2><p class="comparison-location">${esc(r.i.country)} · After Grade ${r.entryAfter} · ${esc(r.p.duration)}</p>${multiple?`<p class="comparison-route">${esc(r.name)}</p>`:''}</div><dl class="comparison-facts"><div data-fact="cost"><dt>Tuition reference</dt><dd>${esc(money(r.tuition,lang))}</dd></div><div data-fact="funding"><dt>Scholarship options</dt><dd>${r.awards.length?[...new Set(r.awards.map(a=>coverageLabels[a.coverage]))].map(label=>`<span>${esc(label)}</span>`).join(''):'Scholarships to confirm'}</dd></div><div data-fact="tests"><dt>${t('exams')}</dt><dd><ul class="comparison-tests">${comparisonTests(r).map(item=>`<li class="${item.status}">${esc(item.label)}${item.english?'':`<small>${esc(testLabels[item.status])}</small>`}</li>`).join('')}</ul></dd></div><div data-fact="deadline"><dt>Next confirmed deadline</dt><dd>${next?`<time datetime="${next.date}">${esc(shortDate(next.date))}</time><small>${esc(next.type)}</small>`:'No upcoming confirmed date'}</dd></div></dl><div class="comparison-action">${btn('detail','Details','primary',`data-id="${r.id}"`)}</div></article>`;}).join('')}</section><p class="comparison-note">Prices and scholarships are references. Check the intake and conditions in Details.</p>`:`<div class="empty"><h2>Nothing to compare yet</h2><p>Add options from the catalogue.</p>${btn('page',t('explore'),'primary','data-page="explore"')}</div>`}</div>`;}
function latestCheck(){return d.meta?.checked||d.sources.map(s=>s.checked).sort().at(-1);}
function latestCycle(sources){return sources.filter(s=>s.status==='verified').map(s=>s.cycle).filter(c=>/20\d{2}/.test(c)).sort((a,b)=>Math.max(...(b.match(/20\d{2}/g)||[0]).map(Number))-Math.max(...(a.match(/20\d{2}/g)||[0]).map(Number)))[0]||'Undated — cycle confirmation needed';}
function referenceCredits(){return `<details class="all-sources"><summary>Country and subject lists</summary><p>Country and territory list: ISO 3166-1. Subject names adapted and translated from UNESCO-UIS ISCED-F 2013 (2015).</p><p><a href="https://www.iso.org/iso-3166-country-codes.html" target="_blank" rel="noopener noreferrer">ISO 3166-1 ↗</a> · <a href="https://www.uis.unesco.org/sites/default/files/medias/fichiers/2025/04/international-standard-classification-of-education-fields-of-education-and-training-2013-detailed-field-descriptions-2015-en.pdf" target="_blank" rel="noopener noreferrer">UNESCO-UIS ISCED-F 2013 ↗</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/igo/" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0 IGO ↗</a></p></details>`;}
function coveragePage(){return `<div class="page-body narrow">${pageTitle('coverage','A simple way to explore your next step.')}<div class="about-intro"><p>Search, save a few options and compare them.</p><p class="subtle">The catalogue is growing. Check the official requirements before applying.</p></div><div class="coverage-summary"><div><strong>${d.institutions.length}</strong><span>institutions</span></div><div><strong>${d.programmes.length}</strong><span>programmes</span></div><div><strong>${esc(new Intl.DateTimeFormat(lang,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(latestCheck()+'T12:00:00Z')))}</strong><span>latest research check</span></div></div><details class="about-section"><summary>Where you can study</summary><div class="coverage-grid">${destinationRegions.map(region=>{const rs=routes.filter(r=>countryInRegion(r.i.country,region));const sources=[...new Set(rs.flatMap(r=>r.sourceIds))].map(id=>d.sources.find(s=>s.id===id)).filter(Boolean);return `<article><h3>${region}</h3><p>${rs.length} routes · ${new Set(rs.map(r=>r.p.id)).size} programmes</p><small>${rs.length?`Latest verified cycle: ${esc(latestCycle(sources))}`:'Insufficient verified data. Region supported for future entries.'}</small>${btn('region',`Explore ${region} ↗`,'text-btn',`data-region="${region}"`)}</article>`;}).join('')}</div></details><details class="about-section"><summary>How to read this catalogue</summary><div class="editorial"><h3>Sources keep their own dates</h3><p>Your planned entry year changes the deadline context. It does not turn an older fee schedule or grant call into a new one.</p><h3>Unknown is a useful answer</h3><p>Unknown tests, diploma equivalence, costs and progression conditions need a check with the institution. They are never confirmed exemptions.</p><h3>Funding means different things</h3><p>A full scholarship includes tuition and a maintenance or housing package. Tuition-only, partial and conditional aid have separate labels.</p></div></details><details class="about-section"><summary>Data & privacy</summary><p>Fit Finder answers and admission plans stay in this browser. Interface language, current grade, planned entry year, bookmarks and comparison choices are saved locally.</p><p>No names, marks, birthdates or contacts are collected. Clearing browser storage removes local choices. Official source links open the institution’s website.</p>${btn('clearStorage','Clear my local preferences and bookmarks','text-btn')}</details><details class="about-section"><summary>Review and corrections</summary><p>A teacher or counsellor should own annual data review. Open a route to copy a correction. The school has not supplied an authorised submission address.</p>${btn('copyCoverage','Copy catalogue review note','secondary')}<details class="all-sources"><summary>Questions awaiting verification</summary>${routes.filter(r=>r.questions?.length).map(r=>`<p><strong>${esc(r.i.name)} · ${esc(programmeName(r.p,lang))}</strong><br>${esc(r.questions.join(' '))}</p>`).join('')}</details></details><details class="about-section"><summary>All official source records (${d.sources.length})</summary>${sourceList(d.sources.map(s=>s.id))}</details>${photoCredits()}${referenceCredits()}</div>`;}
let trayShown=false;
// The tray belongs to the pages where routes are picked: the catalogue and saved options.
const trayPages=['explore','shortlist'];
function trayHidden(){$('#tray').innerHTML='';trayShown=false;document.body.classList.remove('has-tray');document.documentElement.style.removeProperty('--tray-space');}
function tray(){const rs=compare.map(id=>routes.find(r=>r.id===id));if(!trayPages.includes(page)||!rs.length)return trayHidden();const entering=!trayShown;trayShown=true;$('#tray').innerHTML=`<div class="compare-tray${entering?' entering':''}"><span><b>${rs.length} / 3</b> ${t('compare')}<small>${rs.map(r=>esc(programmeName(r.p,lang))).join(' · ')}</small></span><div>${btn('clearCompare',t('clear'),'text-btn')}${btn('page',`${t('compare')} →`,'primary','data-page="compare"')}</div></div>`;document.body.classList.add('has-tray');const measure=()=>{const height=$('.compare-tray')?.offsetHeight;if(height)document.documentElement.style.setProperty('--tray-space',`${height}px`);};if(typeof requestAnimationFrame==='function')requestAnimationFrame(measure);else measure();}
function render({focus=false}={}){header();$('#main').innerHTML=page==='explore'?explorer():page==='fit'?fitPage(fit,{routes,routeCard,btn,lang,grade,escape:esc}):page==='plan'?planView(plan,{routes,lang,e:esc,today:localToday(),sourceList,testsHtml,awardsHtml,dateText:longDate}):page==='shortlist'?shortlistPage():page==='compare'?comparePage():page==='calendar'?calendarPage():page==='admin'?(accounts?.isAdmin()?accounts.adminPage():explorer()):coveragePage();$('#main').insertAdjacentHTML('beforeend',`<footer class="simple-footer site-footer"><div class="footer-brand"><span class="brandmark" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M6 16h8c4 0 5-7 12-7M14 16c4 0 5 7 12 7"/><circle cx="26" cy="9" r="2.6"/></svg></span><span><strong data-no-i18n>Divergents Leadership School</strong><small>College and university explorer</small></span></div><div class="footer-links">${btn('page',t('calendar'),'text-btn','data-page="calendar"')}${btn('page','About','text-btn','data-page="coverage"')}<a class="text-btn" href="https://github.com/abdurrr2011/divergents-explorer" target="_blank" rel="noopener noreferrer">Project source code</a></div></footer>`);if(page==='explore')renderResults();tray();localize();markLoaded();enhanceSelects(document);placeNavIndicator($('#header'));if(page==='explore')placePathwayIndicator($('#main'));if(page!=='explore')animateCards($('#main'));accounts?.afterRender(page);animatePageTransition($('#main'));if(focus){window.scrollTo({top:0});$('#main').focus({preventScroll:true});}}
function go(p){
  locationOpen=false;
  page=p;
  if(window.location && window.history){
    if(['fit','plan'].includes(p) && window.location.hash!=='#'+p)window.history.pushState(null,'','#'+p);
    else if(!['fit','plan'].includes(p) && ['#fit','#plan'].includes(window.location.hash))window.history.pushState(null,'',window.location.pathname+window.location.search);
  }
  render({focus:true});
}
window.addEventListener('popstate',()=>{
  if(['#fit','#plan'].includes(window.location?.hash) || ['fit','plan'].includes(page)){
    page=window.location?.hash==='#plan'?'plan':window.location?.hash==='#fit'?'fit':'explore';
    render({focus:true});
  }
});
function savePlan(){safeSave(storage,planKey,plan);}
function showPlanStep(step){
  if(step===2)plan.schoolDate=localToday();
  plan.step=step;
  savePlan();
  render({focus:true});
  $('#plan-question')?.focus();
}
document.addEventListener('change',event=>{
  const field=event.target;
  if(!field.closest('#plan-form') || !['grade','intake','english','exams','documents','funding','activities'].includes(field.name))return;
  plan[field.name]=field.value;
  if(field.name==='grade') plan.intake='';
  savePlan();
  if(field.name==='grade'){render();$('#plan-form select[name="grade"]')?.focus();}
  else $('#plan-form button[type="submit"]').disabled=!planStepReady(plan,routes.find(r=>r.id===plan.routeId),localToday());
});
document.addEventListener('submit',event=>{
  if(event.target.id!=='plan-form')return;
  event.preventDefault();
  if(!planStepReady(plan,routes.find(r=>r.id===plan.routeId),localToday()))return;
  showPlanStep(plan.step===2 && plan.funding ? planSteps.length+1 : plan.step+1);
});
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action]');
  if(!button)return;
  switch(button.dataset.action){
    case 'plan-route':{
      const next=planFromFit(grade,button.dataset.id,fit.answers);
      if(plan.routeId===next.routeId){
        plan={...plan,step:next.step,funding:next.funding||plan.funding,budget:next.budget};
      }else plan=next;
      savePlan();
      go('plan');
      break;
    }
    case 'plan-edit':showPlanStep(1);break;
    case 'plan-back':
      if(plan.step===1)go('fit');
      else showPlanStep(plan.step-1);
      break;
    case 'plan-calendar':{
      const route=routes.find(r=>r.id===plan.routeId);
      if(!route)return;
      const {deadlines}=buildAdmissionPlan(route,plan,localToday());
      if(!deadlines.length)return;
      const stamp=new Date().toISOString().replace(/[-:]|\.\d{3}/g,'');
      const content=planCalendar(deadlines,{stamp,label:d=>`${tr(d.label)} · ${programmeName(route.p,lang)}`,
        description:deadline=>[tr(route.i.name),tr(deadline.nextAction),deadline.time,deadline.timezone,
          ...(deadline.sourceIds||[]).map(id=>d.sources.find(s=>s.id===id)?.url)].filter(Boolean).join('\n')});
      const url=URL.createObjectURL(new Blob([content],{type:'text/calendar;charset=utf-8'}));
      const link=document.createElement('a');link.href=url;link.download='divergents-admission.ics';
      document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
      break;
    }
  }
});
function showFitStep(step){
  const forward=step>=fit.step;
  fit.step=step;
  saveFit();
  render();
  $('#fit-form')?.classList.add(forward?'step-forward':'step-back');
  window.scrollTo({top:0});
  ($('#fit-question') || $('#main')).focus({preventScroll:true});
}
function updateFitContinue(){
  const submit=$('#fit-form button[type="submit"]');
  if(submit)submit.disabled=!fitStepAnswered(fit);
}
document.addEventListener('submit',event=>{
  if(event.target.id!=='fit-form')return;
  event.preventDefault();
  if(!fitStepAnswered(fit) || event.target.checkValidity?.()===false)return;
  showFitStep(fit.step+1);
});
document.addEventListener('input',event=>{
  if(event.target.name!=='budget' || !event.target.closest('#fit-form'))return;
  fit.answers.budget=event.target.value;
  saveFit();
  updateFitContinue();
});
document.addEventListener('change',event=>{
  const input=event.target;
  if(!input.closest('#fit-form'))return;
  if(input.name==='regions'){
    const regions=new Set(fit.answers.regions);
    if(input.checked ?? input.hasAttribute('checked'))regions.add(input.value);
    else regions.delete(input.value);
    fit.answers.regions=[...regions];
  }else if(input.name==='currency'){
    changeBudgetCurrency(fit.answers,input.value);
    render();
    $('select[name="currency"]')?.focus();
  }else if(Object.hasOwn(fit.answers,input.name))fit.answers[input.name]=input.value;
  saveFit();
  updateFitContinue();
});
document.addEventListener('click',event=>{
  const card=event.target.closest('[data-action]');
  if(!card || !['fit-budget','fit-priority'].includes(card.dataset.action) ||
    !card.closest('#fit-form') || card.getAttribute('aria-disabled')==='true')return;
  const id=card.dataset.id;
  if(card.dataset.action==='fit-budget'){
    if(id!==fit.answers.budgetChoice)fit.answers.budget=id && id!=='custom' ? String(budgetPreset(Number(id),fit.answers.currency)) : '';
    fit.answers.budgetChoice=id;
  }else {
    if(id==='none'){
      fit.answers.skipPriorities=!fit.answers.skipPriorities;
      fit.answers.priorities=[];
    }else{
      fit.answers.priorities=togglePriority(fit.answers.priorities,id);
      fit.answers.skipPriorities=false;
    }
  }
  saveFit();
  render();
  const target=id==='custom' ? $('input[name="budget"]') :
    $(`#fit-form [data-action="${card.dataset.action}"][data-id="${id}"]`);
  target?.focus({preventScroll:true});
  flash(target);
});
function syncShortlistBadge(){
  const btnEl=$('nav [data-page="shortlist"]');
  if(!btnEl)return;
  let badge=btnEl.querySelector('.count');
  if(saved.length){
    if(!badge){badge=document.createElement('span');badge.className='count';btnEl.append(' ',badge);}
    badge.textContent=String(saved.length);
  }else if(badge){
    badge.remove();
  }
  placeNavIndicator($('#header'));
}
function syncSaveButtons(id){
  const isSaved=saved.includes(id);
  const r=routes.find(x=>x.id===id);
  for(const button of document.querySelectorAll(`[data-action="save"][data-id="${id}"]`)){
    button.setAttribute('aria-pressed',String(isSaved));
    if(button.classList.contains('bookmark')&&r){
      button.setAttribute('aria-label',`${isSaved?t('remove'):t('save')} ${programmeName(r.p,lang)} ${r.name}`);
    }else{
      button.textContent=isSaved?t('saved'):t('save');
      localize(button);
    }
  }
  syncShortlistBadge();
}
function syncCompareButtons(id){
  const inCompare=compare.includes(id);
  for(const button of document.querySelectorAll(`[data-action="compare"][data-id="${id}"]`)){
    button.setAttribute('aria-pressed',String(inCompare));
    if(button.classList.contains('compare-toggle')){
      const svg=button.querySelector('svg');
      if(svg)svg.innerHTML=inCompare?'<path d="m5 12.5 4.5 4.5L19 7.5"/>':'<path d="M12 5v14M5 12h14"/>';
    }else{
      button.textContent=`${inCompare?'✓ ':''}${t('compare')}`;
      localize(button);
    }
  }
  tray();
  localize($('#tray'));
}
async function copy(text){try{await navigator.clipboard.writeText(text);toast('Copied. Share it with the designated school reviewer.');}catch{const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');$('#detail').open?$('#detail').append(ta):document.body.append(ta);ta.select();const ok=document.execCommand('copy');ta.remove();toast(ok?'Copied.':'Copy is unavailable in this browser. Select the note from the source details.');}}
document.addEventListener('click',e=>{const el=e.target.closest('[data-action]');if(!el)return;const action=el.dataset.action,id=el.dataset.id;e.preventDefault();if(['save','compare','clearCompare','clearStorage'].includes(action)&&accounts&&!accounts.canChangeLists()){toast('Could not sync your saved options.');return;}if(action==='theme-toggle'){theme=document.documentElement.dataset.theme==='dark'?'light':'dark';safeSave(storage,themeKey,theme);applyTheme();}else if(action==='page'||action==='home'){go(el.dataset.page||'explore');}else if(action==='fit-next'){showFitStep(0);}else if(action==='fit-back'){showFitStep(fit.step-1);}else if(action==='fit-edit'){showFitStep(0);}else if(action==='fit-reset'){fit=newFit();showFitStep(-1);}else if(action==='entry'){visibleLimit=6;f.stage=el.dataset.stage;render();$('#catalogue').scrollIntoView({block:'start'});}else if(action==='fork'){visibleLimit=6;f.stage=f.stage===el.dataset.stage?'':el.dataset.stage;const y=scrollY;render();window.scrollTo(0,y);}else if(action==='reset'){locationOpen=false;visibleLimit=6;f={fields:[],year,costUnknown:true,testUnknown:false};render();$('#catalogue')?.scrollIntoView({block:'start'});}else if(action==='location-region'){visibleLimit=6;f.region=el.dataset.region;f.country='';locationOpen=true;render();if(f.region)$('#country')?.focus();else $('#location-picker summary')?.focus();}else if(action==='location-done'){locationOpen=false;$('#location-picker').removeAttribute('open');$('#location-picker summary').focus();}else if(action==='unt'){f={fields:[],year,costUnknown:true,testUnknown:false,stage:'11',region:'Kazakhstan',test:'UNT',testRole:'required'};go('explore');$('#catalogue').scrollIntoView();}else if(action==='after11'){f.stage='11';render();$('#catalogue').scrollIntoView();}else if(action==='region'){visibleLimit=6;f={fields:[],year,costUnknown:true,testUnknown:false,region:el.dataset.region};go('explore');$('#catalogue').scrollIntoView();}else if(action==='save'){saved=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id];storeList();if(page==='shortlist'){const open=$('#detail').open;const y=scrollY;render();window.scrollTo(0,y);if(open)openDetail(id);}else{syncSaveButtons(id);flash(el);}}else if(action==='compare'){if(!compare.includes(id)&&compare.length===3){toast(t('limit'));return;}compare=addComparison(compare,id);storeList();if(page==='compare'){const open=$('#detail').open;const y=scrollY;render();window.scrollTo(0,y);if(open)openDetail(id);}else{syncCompareButtons(id);flash(el);}}else if(action==='clearCompare'){const prev=[...compare];compare=[];storeList();if(page==='compare')render();else{for(const cid of prev)syncCompareButtons(cid);if(!prev.length){tray();localize($('#tray'));}}}else if(action==='more'){const next=institutionGroups(filterRoutes(routes,{...f,year}))[visibleLimit]?.routes[0];visibleLimit+=6;renderResults();if(next)$(`#results [data-action="detail"][data-id="${next.id}"]`)?.focus();}else if(action==='quick-field'){const field=el.dataset.field;f.fields=f.fields[0]===field?[]:[field];delete f.subject;visibleLimit=6;const subj=$('#subject');if(subj){subj.value=f.fields[0]||'';enhanceSelects($('.filters'));}for(const b of document.querySelectorAll('.quick-picks [data-action="quick-field"]'))b.setAttribute('aria-pressed',String(b.dataset.field===f.fields[0]));renderResults({reset:true});}else if(action==='quick-region'){const on=f.region==='Kazakhstan'&&!f.country;f.region=on?'':'Kazakhstan';f.country='';visibleLimit=6;const y=scrollY;render();window.scrollTo(0,y);}else if(action==='quick-unt'){if(f.test==='UNT'){delete f.test;delete f.testRole;}else{f.test='UNT';f.testRole='required';}visibleLimit=6;el.setAttribute('aria-pressed',String(f.test==='UNT'));renderResults({reset:true});}else if(action==='detail'){openDetail(id);}else if(action==='close'){$('#detail').close();selected=null;}else if(action==='correction'){const r=routes.find(r=>r.id===id);copy(`${tr('Divergents source review')}\n${tr('Route:')} ${r.id} · ${tr(r.i.name)} · ${tr(r.p.name)}\n${tr('Route cycle:')} ${tr(r.cycle)}; ${tr('planned entry:')} ${year}\n${tr('Question:')} ${$('#correction').value||tr('[add correction]')}\n${tr('Sources:')}\n${[...new Set([...r.p.sourceIds,...r.sourceIds])].map(id=>d.sources.find(s=>s.id===id)?.url).join('\n')}`);}else if(action==='copyCoverage'){copy(tr(`Divergents catalogue review · ${latestCheck()}\n${routes.length} routes; ${d.programmes.length} programmes.\nPlease review outstanding questions, current cycles and official source links before school rollout.`));}else if(action==='clearStorage'){fit=newFit();safeSave(storage,fitKey,null);theme=null;safeSave(storage,themeKey,null);applyTheme();plan=initialPlan();safeSave(storage,planKey,null);grade='';saved=[];compare=[];year=2027;f={fields:[],year,costUnknown:true};storeList();persist();render();toast('Local choices cleared.');}});
document.addEventListener('input',e=>{if(e.target.id==='search'){f.q=e.target.value;renderResults({reset:true});suggest();}else if(e.target.dataset.filter&&e.target.type!=='checkbox'&&e.target.tagName!=='SELECT'){f[e.target.dataset.filter]=e.target.value;renderResults();}});
document.addEventListener('change',e=>{if(e.target.id==='current-grade'){
  grade=currentGrade(e.target.value);
  persist();
  render();
  $('#current-grade')?.focus({preventScroll:true});
}else if(e.target.id==='detail-route'){openDetail(e.target.value);$('#detail-route')?.focus();}else if(e.target.id==='lang'){lang=e.target.value;persist();$('#toast').textContent='';render();}else if(e.target.id==='year'){year=+e.target.value||2027;f.year=year;persist();render();}else if(e.target.id==='onlySaved'){onlySaved=e.target.checked;render();}else if(e.target.dataset.field){const field=e.target.dataset.field;f.fields=e.target.checked?[...new Set([...f.fields,field])]:f.fields.filter(x=>x!==field);const y=scrollY;render();window.scrollTo(0,y);}else if(e.target.dataset.filter){const key=e.target.dataset.filter;f[key]=e.target.type==='checkbox'?e.target.checked:e.target.value;if(key==='region')f.country='';if(['region','currency'].includes(key)){visibleLimit=6;const y=scrollY;render();window.scrollTo(0,y);if(key==='region')$('#region')?.focus();}else if(key==='country'){visibleLimit=6;locationOpen=false;render();$('#location-picker summary')?.focus();}else if(key==='stage')render();else if(key==='subject'){delete f.subject;f.fields=e.target.value?[e.target.value]:[];renderResults({reset:true});}else renderResults({reset:true});}});
document.addEventListener('click',e=>{const picker=$('#location-picker');if(picker?.hasAttribute('open')&&!e.target.closest('.location-filter')){locationOpen=false;picker.removeAttribute('open');}});
document.addEventListener('toggle',e=>{if(e.target.id==='location-picker'&&e.target.isConnected)locationOpen=e.target.hasAttribute('open');},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#location-picker')?.hasAttribute('open')){locationOpen=false;$('#location-picker').removeAttribute('open');$('#location-picker summary').focus();}});
$('#detail').addEventListener('click',e=>{if(e.target===$('#detail'))$('#detail').close();});
document.addEventListener('load',e=>{if(e.target.tagName==='IMG'&&e.target.dataset.campusPhoto)e.target.closest('.campus-photo')?.classList.add('loaded');},true);
document.addEventListener('error',e=>{if(e.target.tagName==='IMG'&&e.target.dataset.campusPhoto){const figure=e.target.closest('.campus-photo');e.target.hidden=true;figure?.classList.add('photo-unavailable');const fallback=figure?.querySelector('.photo-fallback');if(fallback)fallback.hidden=false;}},true);
const accounts=createAccounts({backend,$,esc,btn,t,tr,toast,localize,getLists:()=>({saved,compare}),setLists:(s,c)=>{saved=s;compare=c;},routeExists:id=>routes.some(r=>r.id===id),page:()=>page,go,render,routes:()=>routes,programmeName:p=>programmeName(p,lang),lang:()=>lang,translate:translateText,rawRecords:id=>{const route=d.routes.find(r=>r.id===id);const programme=d.programmes.find(x=>x.id===route?.programmeId);return {route,programme,institution:d.institutions.find(x=>x.id===programme?.institutionId)};},sourceUrl:id=>d.sources.find(x=>x.id===id)?.url,sourceIdForUrl:url=>d.sources.find(x=>x.url===url)?.id});
/* Search suggestions: matching institutions while typing. */
let suggestIndex=-1,suggestList=[];
const fold=v=>String(v||'').toLocaleLowerCase().normalize('NFKC');
function suggestItems(q){q=(q||'').trim();if(q.length<2)return[];const needle=fold(q);const groups=institutionGroups(filterRoutes(routes,{fields:[],year,costUnknown:true,testUnknown:false,q}));const nameHit=g=>[g.i.name,tr(g.i.name),...(g.i.aliases||[])].some(n=>fold(n).includes(needle));const ranked=groups.map((g,k)=>({g,k,hit:nameHit(g)}));const hits=ranked.filter(x=>x.hit);return (hits.length?hits:ranked).slice(0,6).map(x=>x.g);}
function closeSuggest(){const input=$('#search'),box=$('#searchSuggest');suggestIndex=-1;suggestList=[];if(box){box.hidden=true;box.innerHTML='';}if(input){input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');}}
function suggest(){const input=$('#search'),box=$('#searchSuggest');if(!input||!box)return;suggestList=document.activeElement===input?suggestItems(input.value):[];suggestIndex=-1;if(!suggestList.length)return closeSuggest();box.innerHTML=suggestList.map((g,k)=>{const photo=campusPhotos[g.i.id];const thumb=photo?`<img src="./${photo.src}" alt="" width="44" height="44" loading="lazy" decoding="async">`:`<span class="suggest-ph" aria-hidden="true"></span>`;return `<div role="option" id="sg-${k}" class="suggest-item" data-suggest="${esc(g.i.id)}" aria-selected="false">${thumb}<span class="suggest-text"><strong>${esc(g.i.name)}</strong><small>${esc(g.i.city)} · ${esc(g.i.country)}</small></span></div>`;}).join('');localize(box);box.hidden=false;input.setAttribute('aria-expanded','true');input.removeAttribute('aria-activedescendant');}
function moveSuggest(step){if(!suggestList.length)return;suggestIndex=(suggestIndex+step+suggestList.length)%suggestList.length;const input=$('#search');document.querySelectorAll('#searchSuggest .suggest-item').forEach((el,k)=>el.setAttribute('aria-selected',String(k===suggestIndex)));input.setAttribute('aria-activedescendant',`sg-${suggestIndex}`);document.getElementById(`sg-${suggestIndex}`)?.scrollIntoView?.({block:'nearest'});}
function pickSuggestion(id){const g=suggestList.find(x=>x.i.id===id);if(!g)return;const name=tr(g.i.name);const input=$('#search');f.q=name;if(input)input.value=name;closeSuggest();renderResults({reset:true});}
document.addEventListener('focusin',e=>{if(e.target.id==='search')suggest();});
document.addEventListener('focusout',e=>{if(e.target.id==='search')setTimeout(()=>{if(document.activeElement?.id!=='search')closeSuggest();},0);});
document.addEventListener('mousedown',e=>{const item=e.target.closest('.suggest-item');if(!item)return;e.preventDefault();pickSuggestion(item.dataset.suggest);});
document.addEventListener('keydown',e=>{if(e.target.id!=='search'||!suggestList.length)return;if(e.key==='ArrowDown'){e.preventDefault();moveSuggest(1);}else if(e.key==='ArrowUp'){e.preventDefault();moveSuggest(-1);}else if(e.key==='Enter'&&suggestIndex>=0){e.preventDefault();pickSuggestion(suggestList[suggestIndex].i.id);}else if(e.key==='Escape'){e.preventDefault();closeSuggest();}});

initSwiftUI();
render();
accounts?.start();
