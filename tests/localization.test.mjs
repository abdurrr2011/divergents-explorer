import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseHTML} from 'linkedom';
import {loadCatalogue} from '../scripts/catalogue.mjs';
import {campusPhotos,photoRecords} from '../src/campus-photos.mjs';
import {currencyCodes} from '../src/currency.mjs';
import {interests,interestTopics,interestDescription,catalogueSummary} from '../src/interests.mjs';
import {translateText,localizeDOM,hasTranslation,searchAliases,allCataloguePhrases} from '../src/localize.mjs';
import {enrich,filterRoutes,money} from '../src/logic.mjs';
const catalogue=await loadCatalogue();
const skip=new Set(['id','institutionId','programmeId','sourceIds','routeIds','awardId','prerequisiteRouteIds','url','checked','descriptionLanguage','status','entryAfter','amount','currency','period']);
function humanStrings(value,key='',result=new Set()){if(skip.has(key))return result;if(Array.isArray(value)){for(const item of value)humanStrings(item,key,result);}else if(value&&typeof value==='object'){for(const [k,v]of Object.entries(value))humanStrings(v,k,result);}else if(typeof value==='string'&&/\p{L}/u.test(value))result.add(value);return result;}

test('every human-readable catalogue value has Russian and Kazakh editorial translations',()=>{for(const text of humanStrings(catalogue))for(const lang of ['ru','kk'])assert.ok(hasTranslation(text,lang),`${lang}: ${text}`);assert.ok(allCataloguePhrases.length>=humanStrings(catalogue).size);});
test('critical admissions thresholds and uncertainty remain visible in both translations',()=>{const nu=enrich(catalogue).find(r=>r.id==='nu-cs-nuet');for(const lang of ['ru','kk']){const threshold=translateText(nu.tests.NUET.detail,lang);assert.match(threshold,/120/);assert.match(threshold,/50/);assert.match(threshold,/\p{Script=Cyrillic}/u);assert.notEqual(translateText(nu.eligibility,lang),nu.eligibility);assert.notEqual(translateText(nu.tests.ENGLISH.detail,lang),nu.tests.ENGLISH.detail);assert.ok(translateText(nu.tuition.note,lang).includes('2026/27'));assert.ok(translateText(nu.tuition.note,lang).includes('2027/28'));}});
test('localization preserves canonical option values, route IDs, URLs and user input; repeated passes and switching are reversible',()=>{const {document}=parseHTML('<body><select><option value="Technology">Technology</option></select><button data-id="nu-cs-nuet" aria-label="Save Computer Science">Computer Science</button><a href="https://example.edu/English">Official sources</a><textarea placeholder="Correction or question">English user note USD 15</textarea></body>');const body=document.querySelector('body');const original=body.innerHTML;localizeDOM(body,'ru');const russian=body.innerHTML;assert.equal(document.querySelector('option').value,'Technology');assert.equal(document.querySelector('button').dataset.id,'nu-cs-nuet');assert.equal(document.querySelector('a').href,'https://example.edu/English');assert.equal(document.querySelector('textarea').value,'English user note USD 15');assert.equal(document.querySelector('textarea').getAttribute('placeholder'),'Исправление или вопрос');localizeDOM(body,'ru');assert.equal(body.innerHTML,russian);localizeDOM(body,'kk');assert.equal(document.querySelector('option').textContent,'Технологиялар');localizeDOM(body,'en');assert.equal(body.innerHTML,original);});
test('translated search finds programmes and destinations while filters keep canonical values',()=>{const rs=enrich(catalogue);for(const r of rs)r.searchAliases=searchAliases(r);assert.ok(filterRoutes(rs,{q:'компьютерные науки',region:'Kazakhstan'}).some(r=>r.id==='nu-cs-nuet'));assert.ok(filterRoutes(rs,{q:'компьютерлік ғылымдар',region:'Kazakhstan'}).some(r=>r.id==='nu-cs-nuet'));assert.ok(filterRoutes(rs,{q:'Финляндия'}).every(r=>r.i.country==='Finland'));assert.ok(filterRoutes(rs,{q:'Оңтүстік Корея'}).some(r=>r.i.country==='South Korea'));assert.ok(filterRoutes(rs,{fields:['Technology']}).length>0);assert.ok(filterRoutes(rs,{q:'работа с данными'}).some(r=>r.p.id==='prog-aalto-data-science'));assert.ok(filterRoutes(rs,{q:'гены и днк'}).some(r=>r.p.id==='ex-prog-bologna-genomics'));assert.ok(filterRoutes(rs,{q:'геномика'}).some(r=>r.p.id==='ex-prog-bologna-genomics'));assert.ok(filterRoutes(rs,{q:'деректермен жұмыс'}).some(r=>r.p.id==='prog-aalto-data-science'));});
test('dynamic years, counts and tuition periods are translated with native number formatting',()=>{assert.match(translateText('2029 cycle dates await confirmation.','ru'),/2029.*подтверждения/);assert.match(translateText('Routes awaiting 2029 deadline confirmation (40)','kk'),/2029.*40/);assert.match(translateText('40 route(s) have no confirmed deadlines in the selected 2029 cycle.','ru'),/40.*2029/);assert.match(money({amount:12000,currency:'EUR',period:'year'},'ru'),/евро \/ год$/);assert.match(money({amount:486,currency:'USD',period:'credit'},'kk'),/АҚШ доллары \/ кредит$/);});

// DOM rendering checks, not browser automation. No preview server or browser is started.
let run=0;
async function mount(language,legacyGrade,initialStored={}){
 const {window}=parseHTML(await readFile('src/index.html','utf8'));
 Object.assign(globalThis,{window,document:window.document,scrollY:0});
 window.HTMLElement.prototype.focus=function(){};window.HTMLElement.prototype.scrollIntoView=function(){};window.HTMLElement.prototype.showModal=function(){this.open=true;};window.HTMLElement.prototype.close=function(){this.open=false;};window.scrollTo=()=>{};
 const stored=new Map([['divergents.preferences',JSON.stringify({lang:language,year:2027,grade:legacyGrade})],...Object.entries(initialStored)]);
 window.localStorage={getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,value)};
 const clipboard=[];Object.defineProperty(globalThis,'navigator',{value:{clipboard:{writeText:async value=>clipboard.push(value)}},configurable:true});
 globalThis.fetch=async()=>({ok:true,json:async()=>structuredClone(catalogue)});
 globalThis.setTimeout=()=>0;
 await import(`../src/app.mjs?localization-test=${++run}`);
 const query=selector=>window.document.querySelector(selector);
 const click=selector=>{while(!query(selector)&&selector.includes('[data-id=')&&query('[data-action="more"]'))query('[data-action="more"]').dispatchEvent(new window.Event('click',{bubbles:true}));const el=query(selector);assert.ok(el,`Missing clickable ${selector}`);el.dispatchEvent(new window.Event('click',{bubbles:true}));};
 const change=(selector,value)=>{const el=query(selector);assert.ok(el,`Missing input ${selector}`);Object.defineProperty(el,'value',{value,writable:true,configurable:true});el.dispatchEvent(new window.Event('change',{bubbles:true}));};
 const input=(selector,value)=>{const el=query(selector);el.value=value;el.dispatchEvent(new window.Event('input',{bubbles:true}));};
 return{window,query,click,change,input,clipboard,stored};
}
const technicalWords=new Set(['d','DIVERGENTS','Divergents','EN','UNT','NUET','SAT','ACT','IELTS','TOEFL','AET','SMC','USIC','KAIST','HKUST','DSCT','FADU','UBA','UCT','CBC','DNI','SIELE','Digital','Academic','UKVI','GPA','ECTS','C','P','CSP','OSHC','SSAF','SADC','NCOC','KPO','KAZENERGY','NU','PDF','VTAC','IT','AITU','AS','T','AA','BA','BSocSc','BSc','IB','HL','NIS','NSC','I','TRF','iBT','ITP','BBB','ABB','CS','US','AI','F','AS','AA','EXPO','GETC','Cal','Java','Europe','Helsinki','Asia','Seoul','Almaty','Duolingo','A','B','UniMelb','NUFYP','CAS','ISO','UNESCO','UIS','ISCED','CC','BY','SA','IGO','TUM','ASU','UNBC','SDU','APU','NTU','BMGT','AP','UK','ESL','EAL','METU','VPD','uni','assist','TOLC','DD','MNU','UNNC','BC']);
function visibleStrings(document){const strings=[];document.body.normalize();function visit(node){if(node.nodeType===3&&node.textContent.trim())strings.push(node.textContent.trim());else if(node.nodeType===1&&!node.hasAttribute('data-no-i18n')&&!['SCRIPT','STYLE','TEXTAREA'].includes(node.tagName)){for(const attr of ['aria-label','title','placeholder','alt'])if(node.hasAttribute(attr))strings.push(node.getAttribute(attr));for(const child of node.childNodes)visit(child);}}visit(document.body);strings.push(document.title,document.querySelector('meta[name=description]').content);for(const el of document.querySelectorAll('textarea[placeholder]'))strings.push(el.getAttribute('placeholder'));return strings;}
function assertLocalized(document,context){for(const string of visibleStrings(document)){const stripped=string.replace(/SIELE Global|Global Learners|AITU Excellence Test|IELTS for UKVI|A-level|Cal-GETC/g,'').replace(/\b\d[A-Z]\d+\b/g,'');const unmatched=[...stripped.matchAll(/[A-Za-z]+/g)].map(x=>x[0]).filter(word=>!technicalWords.has(word));assert.deepEqual(unmatched,[],`${context}: untranslated text: ${string}`);assert.doesNotMatch(string,new RegExp(`(?<![\\p{L}_])(?:${currencyCodes.join('|')})(?![\\p{L}_])`,'u'),`${context}: currency code left visible`);}}
for(const lang of ['ru','kk'])test(`${lang}: all entry pathways, pages, all route details, saved comparison, empty states, deadlines, attributes and copied feedback render translated`,async()=>{
 const app=await mount(lang),{click,query,change,input}=app;
 assertLocalized(app.window.document,`${lang} initial`);
 for(const stage of ['9','11','']){click(`[data-action="entry"][data-stage="${stage}"]`);assertLocalized(app.window.document,`${lang} entry ${stage}`);}
 for(const page of['shortlist','compare','calendar','coverage','explore']){click(`[data-page="${page}"]`);assertLocalized(app.window.document,`${lang} ${page}`);}
 click('[data-action="reset"]');
 for(const r of catalogue.routes){click(`[data-action="detail"][data-id="${r.id}"]`);assert.equal(query('#detail').open,true);assertLocalized(app.window.document,`${lang} detail ${r.id}`);click('[data-action="close"]');}
 const ids=['nu-cs-nuet','route-berea-cs','route-aalto-data-science'];
 for(const id of ids){click(`[data-action="save"][data-id="${id}"]`);click(`[data-action="compare"][data-id="${id}"]`);}
 click('[data-page="shortlist"]');assertLocalized(app.window.document,`${lang} saved`);assert.equal(query('#main').querySelectorAll('.route-card').length,3);
 click('[data-page="compare"]');assertLocalized(app.window.document,`${lang} filled comparison`);assert.equal(app.window.document.querySelectorAll('.comparison-card').length,3);assert.equal(query('table'),null);
 click('[data-page="calendar"]');change('#year','2029');assertLocalized(app.window.document,`${lang} future cycle`);assert.match(query('#main').textContent,/2029/);
 click('[data-page="explore"]');click('[data-action="reset"]');input('#search','UNMATCHED-SEARCH-123');assertLocalized(app.window.document,`${lang} empty search`);assert.ok(query('.empty'));
 input('#search',lang==='ru'?'компьютерные науки':'компьютерлік ғылымдар');assert.ok(query('#results .inst-card'));assertLocalized(app.window.document,`${lang} native search`);
 click('[data-action="reset"]');click('[data-action="detail"][data-id="nu-cs-nuet"]');query('#correction').value='Мой вопрос / Менің сұрағым';click('[data-action="correction"]');await Promise.resolve();assert.ok(app.clipboard[0].includes('Мой вопрос / Менің сұрағым'));assert.ok(!app.clipboard[0].includes('Divergents source review'));assertLocalized(app.window.document,`${lang} copied feedback`);click('[data-action="close"]');
 change('#lang',lang==='ru'?'kk':'ru');assertLocalized(app.window.document,`${lang} switch to other locale`);assert.equal(JSON.parse(app.stored.get('divergents.shortlist')).length,3);
 change('#lang','en');assert.equal(query('h1').textContent,'Where would you like to study?');assert.equal(query('.skip').textContent,'Skip to content');assert.ok(query('[data-action="save"][data-id="nu-cs-nuet"]'));
});

for(const grade of ['7','8','9','10','11'])test(`Grade ${grade} guidance never overrides the selected entry pathway`,async()=>{
  const app=await mount('ru',grade);
  assert.equal(app.query('#current-grade option[selected]').value,'');
  const neutral=app.query('#grade-guidance').textContent;
  app.click('[data-action="entry"][data-stage="11"]');
  app.change('#current-grade',grade);
  assert.notEqual(app.query('#grade-guidance').textContent,neutral);
  assert.equal(JSON.parse(app.stored.get('divergents.preferences')).currentGrade,grade);
  assert.equal(app.query('[data-action="entry"][data-stage="11"]').getAttribute('aria-pressed'),'true');
  app.click('[data-action="entry"][data-stage="9"]');
  assert.equal(app.query('#current-grade option[selected]').value,grade);
  assert.ok([...app.query('#results').querySelectorAll('.tag')].every(tag=>tag.textContent.includes('9')));
  app.click('[data-action="reset"]');
  assert.equal(app.query('#current-grade option[selected]').value,grade);
  assert.equal(app.query('[data-action="entry"][data-stage=""]').getAttribute('aria-pressed'),'true');
  const reloaded=await mount('kk',undefined,Object.fromEntries(app.stored));
  assert.equal(reloaded.query('#current-grade option[selected]').value,grade);
  assertLocalized(reloaded.window.document,`kk restored Grade ${grade}`);
});

for(const locale of ['en','ru','kk'])test(`${locale}: minimal catalogue exposes only search, country and subject, with short cards and five detail groups`,async()=>{const app=await mount(locale);const controls=[...app.query('#main').querySelectorAll('[data-filter]')];assert.deepEqual(controls.map(x=>x.dataset.filter),['subject']);assert.ok(app.query('#location-picker summary'));assert.equal(app.query('.filters').children.length,3);assert.equal(app.query('#main').querySelectorAll('input').length,1);assert.equal(app.query('#advanced'),null);assert.equal(app.query('#interests'),null);assert.equal(app.query('.route-card .description'),null);assert.equal(app.query('.route-card .cost-scope'),null);assert.equal(app.query('.route-card .card-meta'),null);assert.equal(app.query('.active-filters').textContent,'');app.click('[data-action="detail"][data-id="nu-cs-nuet"]');assert.equal(app.query('#detail').querySelectorAll('.detail-section').length,5);assert.ok(app.query('#detail').textContent.includes('120'));assert.ok(app.query('#detail').querySelector('a[href^="https://nu.edu.kz/"]'));});

for(const lang of ['en','ru','kk'])test(`${lang}: every country/territory and subject is selectable, with honest uncovered states and stable language switching`,async()=>{const app=await mount(lang);const country=app.query('#country'),subject=app.query('#subject');assert.equal(country,null);assert.equal(subject.querySelectorAll('option').length,1+interests.length+interestTopics.length);assert.ok(subject.querySelectorAll('optgroup').length>0);assert.equal(app.query('#subject-help').hidden,true);app.click('[data-action="location-region"][data-region="Europe"]');app.change('#country','IS');assert.equal(app.query('#results .inst-card'),null);assert.equal(app.query('.empty h3').textContent,translateText('No verified programmes for this destination yet',lang));app.change('#lang',lang==='kk'?'ru':'kk');assert.equal(app.query('#country option[selected]').value,'IS');app.click('[data-action="reset"]');app.change('#subject','transport');assert.ok(app.query('#results .inst-card'));assert.ok(app.query('#results').textContent.includes(translateText('Logistics',lang==='kk'?'ru':'kk')));app.click('[data-action="reset"]');app.click('[data-action="location-region"][data-region="Asia"]');app.change('#country','KZ');app.change('#subject','it');assert.ok(app.query('#results .inst-card'));app.click('[data-action="entry"][data-stage="9"]');assert.ok(app.query('#results .inst-card'));app.click('[data-action="reset"]');app.click('[data-action="location-region"][data-region="North America"]');app.change('#country','US');app.click('[data-action="entry"][data-stage="9"]');assert.equal(app.query('.empty h3').textContent,translateText('No matching routes',lang==='kk'?'ru':'kk'));});

for(const lang of ['en','ru','kk'])test(`${lang}: broad interests and focused topics explain what students study and preserve focus-friendly filtering`,async()=>{const app=await mount(lang);assert.equal(interests.length,12);for(const item of [...interests,...interestTopics]){app.change('#subject',item.id);assert.equal(app.query('#subject-help').hidden,false);assert.equal(app.query('#subject-help').textContent,interestDescription(item.id,lang));assert.ok(app.query(`#subject option[value="${item.id}"]`).textContent===item.labels[lang]);}app.click('[data-action="reset"]');assert.equal(app.query('#subject-help').hidden,true);assert.equal(app.query('#resultCount').textContent,catalogueSummary(enrich(catalogue),lang));});

for(const lang of ['en','ru','kk'])test(`${lang}: six cards start the catalogue; more reveals routes, search covers hidden routes and filters reset the batch`,async()=>{const app=await mount(lang);assert.equal(app.query('#results').children.length,6);app.click('[data-action="more"]');assert.equal(app.query('#results').children.length,12);const last=catalogue.routes.at(-1);app.input('#search',last.name);assert.ok(app.query(`[data-action="detail"][data-id="${last.id}"]`));assert.ok(app.query('#results').children.length<=6);app.click('[data-action="reset"]');assert.equal(app.query('#results').children.length,6);while(app.query('[data-action="more"]'))app.click('[data-action="more"]');assert.equal(app.query('#results').children.length,catalogue.institutions.length);assert.equal(app.query('#results').querySelectorAll('[data-action="detail"]').length,catalogue.routes.length);assert.equal(app.query('#pagination').children.length,0);});
for(const lang of ['en','ru','kk'])test(`${lang}: detail starts concise with five closed sections and switches distinct NU routes`,async()=>{const app=await mount(lang);app.click('[data-action="detail"][data-id="nu-cs-nuet"]');const detail=app.query('#detail');assert.equal(detail.querySelectorAll('details.detail-section').length,5);assert.equal(detail.querySelectorAll('details.detail-section[open]').length,0);assert.ok(detail.querySelector('.detail-intro').textContent);assert.equal(detail.querySelector('.card-meta'),null);assert.ok(detail.querySelector('.next-detail').closest('.detail-section'));assert.equal(app.query('#detail-route option[selected]').value,'nu-cs-nuet');app.change('#detail-route','nu-cs-gpa');assert.equal(app.query('#detail-route option[selected]').value,'nu-cs-gpa');assert.ok(app.query('#detail').textContent.includes('4.0/5.0'));app.change('#detail-route','nu-cs-sat');assert.equal(app.query('#detail-route option[selected]').value,'nu-cs-sat');app.click('#detail [data-action="compare"]');assert.deepEqual(JSON.parse(app.stored.get('divergents.compare')),['nu-cs-sat']);});
for(const lang of ['en','ru','kk'])test(`${lang}: historical deadlines and editorial detail start collapsed`,async()=>{const app=await mount(lang);app.click('[data-page="calendar"]');assert.ok(app.query('.historical-dates'));assert.equal(app.query('.historical-dates').hasAttribute('open'),false);for(const deadline of app.window.document.querySelectorAll('.deadline'))assert.ok(deadline.querySelector('.deadline-evidence'));app.click('[data-page="coverage"]');for(const section of app.window.document.querySelectorAll('.about-section'))assert.equal(section.hasAttribute('open'),false);});

for(const lang of ['en','ru','kk'])test(`${lang}: comparison resumes exact routes, shows four compact facts and supports year, details, removal and empty state`,async()=>{const ids=['nu-cs-nuet','route-berea-cs','route-aalto-data-science'];const app=await mount(lang,undefined,{'divergents.compare':JSON.stringify(ids)});app.click('[data-page="compare"]');assert.equal(app.query('table'),null);assert.equal(app.query('.compare-tray'),null);assert.deepEqual([...app.window.document.querySelectorAll('.comparison-card')].map(card=>card.dataset.comparisonId),ids);for(const card of app.window.document.querySelectorAll('.comparison-card')){assert.deepEqual([...card.querySelectorAll('[data-fact]')].map(row=>row.dataset.fact),['cost','funding','tests','deadline']);assert.equal(card.querySelector('.sources'),null);assert.equal(card.querySelector('.tests'),null);assert.ok(card.querySelector('[data-action="detail"]'));}const funding=id=>app.query(`[data-comparison-id="${id}"] [data-fact="funding"]`).textContent;assert.ok(funding('route-berea-cs').includes(translateText('Full scholarship · tuition + living support',lang)));assert.ok(funding('route-aalto-data-science').includes(translateText('Full tuition only',lang)));assert.ok(!funding('route-aalto-data-science').includes(translateText('Full scholarship · tuition + living support',lang)));app.change('#year','2029');for(const card of app.window.document.querySelectorAll('.comparison-card'))assert.equal(card.querySelector('[data-fact="deadline"] dd').textContent,translateText('No upcoming confirmed date',lang));app.click('[data-comparison-id="nu-cs-nuet"] [data-action="detail"]');assert.equal(app.query('#detail').open,true);assert.ok(app.query('#detail').textContent.includes('120'));assert.ok(app.query('#detail').textContent.includes('50'));assert.ok(app.query('#detail').querySelector('a[href^="https://nu.edu.kz/"]'));app.click('[data-action="close"]');app.click('[data-comparison-id="route-berea-cs"] [data-action="compare"]');assert.deepEqual(JSON.parse(app.stored.get('divergents.compare')),['nu-cs-nuet','route-aalto-data-science']);app.click('[data-action="clearCompare"]');assert.equal(app.query('.comparison-card'),null);assert.ok(app.query('.empty'));assert.deepEqual(JSON.parse(app.stored.get('divergents.compare')),[]);if(lang!=='en')assertLocalized(app.window.document,`${lang} simplified compare empty`);});

for(const lang of ['en','ru','kk'])test(`${lang}: catalogue uses cleared photos or placeholders; a failed image keeps browsing usable`,async()=>{const app=await mount(lang);while(app.query('[data-action="more"]'))app.click('[data-action="more"]');for(const card of app.window.document.querySelectorAll('#results .inst-card')){const image=card.querySelector('img[data-campus-photo]');if(!image){assert.ok(card.querySelector('.campus-photo--none'));continue;}const photo=campusPhotos[image.dataset.campusPhoto];assert.equal(image.getAttribute('src'),`./${photo.src}`);assert.equal(image.getAttribute('alt'),photo.alt[lang]);assert.equal(image.getAttribute('loading'),'lazy');assert.equal(image.getAttribute('width'),String(photo.width));assert.equal(image.getAttribute('height'),String(photo.height));assert.ok(card.querySelector('.photo-credit a[href^="https://"]'));}for(const institution of catalogue.institutions){const route=catalogue.routes.find(r=>catalogue.programmes.find(p=>p.id===r.programmeId).institutionId===institution.id);app.click(`[data-action="detail"][data-id="${route.id}"]`);const detailImage=app.query('#detail img[data-campus-photo]');if(campusPhotos[institution.id]){assert.equal(detailImage.dataset.campusPhoto,institution.id);assert.equal(detailImage.getAttribute('alt'),campusPhotos[institution.id].alt[lang]);}else assert.equal(detailImage,null);app.click('[data-action="close"]');}app.click('[data-action="compare"][data-id="nu-cs-nuet"]');app.click('[data-action="compare"][data-id="route-berea-cs"]');app.click('[data-page="compare"]');assert.ok(app.query('[data-comparison-id="nu-cs-nuet"] .campus-photo--none'));assert.equal(app.query('[data-comparison-id="route-berea-cs"] img[data-campus-photo]').dataset.campusPhoto,'inst-berea');app.click('[data-page="coverage"]');assert.equal(app.query('.photo-credits').hasAttribute('open'),false);assert.equal(app.query('.photo-credits').querySelectorAll('li').length,photoRecords.length);app.click('[data-page="explore"]');const image=app.query('#results .inst-card img[data-campus-photo]');const card=image.closest('.inst-card');image.dispatchEvent(new app.window.Event('error',{bubbles:true}));assert.equal(image.hidden,true);assert.equal(card.querySelector('.photo-fallback').hidden,false);const id=card.querySelector('[data-action="detail"]').dataset.id;app.click(`[data-action="detail"][data-id="${id}"]`);assert.equal(app.query('#detail').open,true);});

for(const lang of ['en','ru','kk'])test(`${lang}: regions reveal only their countries, clear stale selections and retain choices through language changes`,async()=>{const app=await mount(lang);assert.equal(app.query('#country'),null);app.click('[data-action="location-region"][data-region="Europe"]');assert.ok(app.query('#country option[value="DE"]'));assert.ok(app.query('#country option[value="FR"]'));assert.equal(app.query('#country option[value="JP"]'),null);app.change('#country','DE');assert.ok(app.query('#results .inst-card'));app.click('[data-action="location-region"][data-region="Asia"]');assert.equal(app.query('#country option[selected]'),null);assert.ok(app.query('#country option[value="JP"]'));assert.ok(app.query('#country option[value="KZ"]'));assert.equal(app.query('#country option[value="DE"]'),null);app.change('#country','JP');app.change('#lang',lang==='ru'?'kk':'ru');assert.equal(app.query('#location-value').textContent,translateText('Japan',lang==='ru'?'kk':'ru'));assert.equal(app.query('#country option[selected]').value,'JP');app.click('[data-action="reset"]');assert.equal(app.query('#country'),null);assert.equal(app.query('#location-value').textContent,translateText('All regions',lang==='ru'?'kk':'ru'));assert.equal(app.query('#results').children.length,6);});

for(const lang of ['en','ru','kk'])test(`${lang}: country popup has main regions and narrows countries within the same control`,async()=>{const app=await mount(lang);assert.equal(app.query('#region'),null);assert.equal(app.query('#location-picker').hasAttribute('open'),false);const regionButtons=[...app.query('.region-choices').children];assert.equal(regionButtons.length,8);app.click('[data-action="location-region"][data-region="Europe"]');assert.equal(app.query('#location-picker').hasAttribute('open'),true);assert.ok(app.query('#country option[value="FI"]'));assert.equal(app.query('#country option[value="SG"]'),null);app.change('#country','FI');assert.equal(app.query('#location-picker').hasAttribute('open'),false);assert.equal(app.query('#location-value').textContent,translateText('Finland',lang));app.change('#subject','topic-data');assert.ok(app.query('#results .inst-card'));app.click('[data-action="location-region"][data-region="Asia"]');assert.equal(app.query('#country option[selected]'),null);assert.equal(app.query('#location-value').textContent,translateText('Asia',lang));assert.ok(app.query('#results .inst-card'));app.click('[data-action="location-done"]');assert.equal(app.query('#location-picker').hasAttribute('open'),false);app.click('[data-action="reset"]');assert.equal(app.query('#location-value').textContent,translateText('All regions',lang));assert.equal(app.query('#country'),null);assert.equal(app.query('#subject option[selected]'),null);});

for(const lang of ['en','ru','kk'])test(`${lang}: a subject without Grade 9 entry offers the real Grade 11 path without losing the subject`,async()=>{const app=await mount(lang);app.change('#subject','topic-data');app.click('[data-action="entry"][data-stage="9"]');assert.equal(app.query('#results .inst-card'),null);assert.ok(app.query('[data-action="after11"]'));if(lang!=='en')assertLocalized(app.window.document,`${lang} Grade 9 Data Science empty state`);app.click('[data-action="after11"]');assert.ok(app.query('#results .inst-card'));assert.equal(app.query('#subject option[selected]').value,'topic-data');assert.equal(app.query('[data-action="entry"][data-stage="11"]').getAttribute('aria-pressed'),'true');app.click('[data-action="location-region"][data-region="Europe"]');const event=new app.window.Event('keydown',{bubbles:true});Object.defineProperty(event,'key',{value:'Escape'});app.query('#country').dispatchEvent(event);assert.equal(app.query('#location-picker').hasAttribute('open'),false);});

for(const lang of ['en','ru','kk'])test(`${lang}: Fit Finder completes the questionnaire, gives distinct matches and saves answers and results in this browser`,async()=>{
  const app=await mount(lang);
  const originalStorage=[...app.stored];
  const submit='#fit-form button[type="submit"]';
  const blocked=()=>{
    assert.ok(app.query(submit).disabled || app.query(submit).hasAttribute('disabled'));
    const step=app.query('.fit-step').textContent;
    app.query('#fit-form').dispatchEvent(new app.window.Event('submit',{bubbles:true,cancelable:true}));
    assert.equal(app.query('.fit-step').textContent,step);
  };
  const advance=()=>{
    assert.equal(app.query(submit).hasAttribute('disabled'),false);
    if(lang!=='en')assertLocalized(app.window.document,`${lang} Fit Finder question`);
    app.query('#fit-form').dispatchEvent(new app.window.Event('submit',{bubbles:true,cancelable:true}));
  };
  app.click('nav [data-page="fit"]');
  app.click('[data-action="fit-next"]');
  blocked();
  app.change('select[name="subject"]','topic-data');
  advance();
  blocked();
  const region='input[name="regions"][value="North America"]';
  app.query(region).checked=true;
  app.change(region,'North America');
  app.change('select[name="language"]','English');
  advance();
  blocked();
  assert.equal(app.query('select[name="funding"]').options.length,6);
  const preset='[data-action="fit-budget"][data-id="15000"]';
  const kzt=app.query(preset).textContent;
  app.click(preset);
  app.change('select[name="currency"]','USD');
  assert.notEqual(app.query(preset).textContent,kzt);
  assert.equal(app.query(preset).getAttribute('aria-pressed'),'true');
  app.click('[data-action="fit-budget"][data-id="custom"]');
  blocked();
  app.input('input[name="budget"]','1000');
  assert.equal(app.query(submit).hasAttribute('disabled'),false);
  app.input('input[name="budget"]','');
  blocked();
  app.click('[data-action="fit-budget"][data-id=""]');
  assert.equal(app.query(submit).hasAttribute('disabled'),false);
  app.click('[data-action="fit-budget"][data-id="custom"]');
  app.input('input[name="budget"]','1');
  app.change('select[name="funding"]','full');
  advance();
  blocked();
  app.click('[data-action="fit-priority"][data-id="projects"]');
  app.click('[data-action="fit-priority"][data-id="research"]');
  assert.equal(app.query('[data-id="research"] .fit-rank').textContent,'2');
  app.click('[data-action="fit-priority"][data-id="projects"]');
  assert.equal(app.query('[data-id="research"] .fit-rank').textContent,'1');
  advance();
  assert.equal(app.query('select[name="stage"] option[selected]').value,'');
  app.change('#current-grade','7');
  assert.equal(app.query('select[name="stage"] option[selected]').value,'');
  const expectedStorage=new Map(originalStorage);
  const preferences=JSON.parse(expectedStorage.get('divergents.preferences'));
  expectedStorage.set('divergents.preferences',JSON.stringify({...preferences,currentGrade:'7'}));
  blocked();
  app.change('select[name="stage"]','11');
  app.change('select[name="pathway"]','direct');
  advance();
  const savedFit=JSON.parse(app.stored.get('divergents.fitFinder'));
  assert.equal(savedFit.step,5);
  assert.equal(savedFit.answers.subject,'topic-data');
  expectedStorage.set('divergents.fitFinder',JSON.stringify(savedFit));
  assert.deepEqual([...app.stored],[...expectedStorage]);
  const cards=[...app.query('.fit-results').querySelectorAll('.route-card')];
  assert.equal(cards.length,9);
  assert.equal(app.query('.fit-count strong').textContent,'2');
  assert.deepEqual([...app.query('.fit-affordability').querySelectorAll('li strong')].map(el=>el.textContent),['0','1','1']);
  assert.ok(app.query('.fit-affordability').textContent.includes(translateText('None of these matches lists the award coverage you asked for.',lang)));
  const more=app.query('.fit-alternatives');
  assert.equal(more.querySelector('h2').textContent,translateText('More options to consider',lang));
  assert.equal(more.querySelectorAll('.route-card').length,7);
  assert.ok(more.textContent.includes(translateText('Your subject in another region.',lang)));
  assert.equal(new Set(cards.map(card=>card.querySelector('.institution').textContent)).size,cards.length);
  if(lang!=='en')assertLocalized(app.window.document,`${lang} Fit Finder results`);
  const id=cards[0].querySelector('[data-action="detail"]').dataset.id;
  app.click(`[data-action="detail"][data-id="${id}"]`);
  assert.ok(app.query('#detail a[href^="https://"]'));
  app.click('[data-action="close"]');
  app.click(`[data-action="save"][data-id="${id}"]`);
  assert.equal(JSON.parse(app.stored.get('divergents.shortlist'))[0],id);
  app.click('[data-action="fit-edit"]');
  assert.ok(app.query('select[name="subject"] option[value="topic-data"][selected]'));
  app.click('[data-action="fit-back"]');
  assert.ok(app.query('[data-action="fit-next"]'));
  const restored=await mount(lang,undefined,{'divergents.fitFinder':JSON.stringify(savedFit)});
  restored.click('nav [data-page="fit"]');
  assert.equal(restored.query('.fit-count strong').textContent,'2');
  restored.click('[data-action="fit-reset"]');
  assert.equal(JSON.parse(restored.stored.get('divergents.fitFinder')).answers.subject,null);
});

for(const lang of ['en','ru','kk'])test(`${lang}: admission plan starts with Fit Finder and reuses the selected programme, grade and funding`,async()=>{
  const app=await mount(lang);
  const submit=id=>app.query(id).dispatchEvent(new app.window.Event('submit',{bubbles:true,cancelable:true}));
  const next=()=>submit('#plan-form');
  const fitNext=()=>submit('#fit-form');
  app.click('[data-page="plan"]');
  assert.equal(app.query('#plan-form'),null);
  assert.equal(app.query('[name="routeId"]'),null);
  if(lang!=='en')assertLocalized(app.window.document,`${lang} admission plan introduction`);
  app.click('.plan-page [data-page="fit"]');
  app.click('[data-action="fit-next"]');
  app.change('[name="subject"]','topic-data');fitNext();
  const region='input[name="regions"][value="North America"]';
  app.query(region).checked=true;
  app.change(region,'North America');
  app.change('[name="language"]','English');fitNext();
  app.click('[data-action="fit-budget"][data-id="15000"]');
  app.change('[name="funding"]','tuition');fitNext();
  app.click('[data-action="fit-priority"][data-id="none"]');fitNext();
  app.change('#current-grade','8');
  app.change('[name="stage"]','11');
  app.change('[name="pathway"]','direct');fitNext();
  const fitCard='.fit-alternatives [data-action="plan-route"]';
  const routeId=app.query(fitCard).dataset.id;
  app.click(fitCard);
  assert.equal(app.query('[name="grade"] option[selected]').value,'8');
  assert.equal(JSON.parse(app.stored.get('divergents.admissionPlan')).routeId,routeId);
  app.click('[data-action="plan-back"]');
  assert.equal(app.query(fitCard).dataset.id,routeId);
  app.click(fitCard);
  next();
  assert.equal(app.query('#plan-form button[type="submit"]').disabled,true);
  if(lang!=='en')assertLocalized(app.window.document,`${lang} admission plan timeline question`);
  app.change('[name="intake"]',app.query('[name="intake"] option:nth-child(2)').value);next();
  for(const field of ['english','exams','documents'])app.change(`[name="${field}"]`,'start');
  app.change('[name="activities"]','competitions');
  if(lang!=='en')assertLocalized(app.window.document,`${lang} activity choices`);
  next();
  assert.equal(app.query('.plan-timeline').children.length,4);
  const storedPlan=JSON.parse(app.stored.get('divergents.admissionPlan'));
  assert.equal(storedPlan.step,4);
  assert.equal(storedPlan.funding,'aid');
  assert.equal(storedPlan.budget.currency,'KZT');
  assert.equal(storedPlan.activities,'competitions');
  assert.ok(app.query('.plan-timeline').textContent.includes(translateText('Ask a teacher about a school or local Olympiad. Try a few past problems before deciding whether to join.',lang)));
  assert.ok(app.query('.plan-timeline').textContent.includes(translateText('Check scholarships, eligibility and separate application dates.',lang)));
  if(lang!=='en')assertLocalized(app.window.document,`${lang} admission plan`);
});

test('theme override survives reload and language changes and switches back',async()=>{
  let app=await mount('ru');
  const selector='.theme-toggle';
  assert.equal(app.window.document.documentElement.dataset.theme,'light');
  app.click(selector);
  assert.equal(app.window.document.documentElement.dataset.theme,'dark');
  assert.equal(app.query(selector).getAttribute('aria-pressed'),'true');
  app=await mount('ru',undefined,Object.fromEntries(app.stored));
  assert.equal(app.window.document.documentElement.dataset.theme,'dark');
  app.change('#lang','kk');
  assert.equal(app.query(selector).getAttribute('aria-label'),'Қараңғы тақырып');
  app.click(selector);
  assert.equal(app.window.document.documentElement.dataset.theme,'light');
  assert.equal(JSON.parse(app.stored.get('divergents.theme')),'light');
});

// Students are addressed informally: «ты» in Russian and «сен» in Kazakh.
test('Russian and Kazakh interface text addresses the student informally',async()=>{
 const {uiPhrases}=await import('../src/ui-i18n.mjs');const {fitPhrases}=await import('../src/fit-i18n.mjs');const {planPhrases}=await import('../src/plan-i18n.mjs');const {translations}=await import('../src/i18n.mjs');
 const rows=[...allCataloguePhrases,...uiPhrases,...fitPhrases,...planPhrases,...Object.keys(translations.en).map(key=>[translations.en[key],translations.ru[key],translations.kk[key]])];
 const formalImperative=/(?:^|[.!?:;]\s+|[—–]\s+|[(«"]\s*)[А-ЯЁ][а-яё]+(?:ите|йте|ьте|итесь|йтесь|ьтесь)(?![а-яё])/u;
 const formalPronoun=/(?<![А-Яа-яЁё])[Вв](?:ы|ас|ам|ами|аш[а-яё]*)(?![А-Яа-яЁё])/u;
 const kkLetters='А-Яа-яӘәҒғҚқҢңӨөҰұҮүҺһІі';
 const politeKazakh=new RegExp(`(?<![${kkLetters}])(?:[Сс]із(?:ге|ді|дің|ден|де|бен|дер)?|[${kkLetters}]+(?:ңыз|ңіз)(?:ды|ді|дың|дің|ға|ге|да|де|дан|ден|бен|дағы|дегі)?)(?![${kkLetters}])`,'u');
 const kkAllowed=new Set(['теңіз','Теңіз','аңыз','маңызды','Маңызды']);
 for(const [en,ru,kk] of rows){
  if(typeof ru==='string'){assert.doesNotMatch(ru,formalImperative,`ru formal imperative: ${ru}`);assert.doesNotMatch(ru,formalPronoun,`ru formal pronoun: ${ru}`);}
  if(typeof kk==='string'){const hit=kk.match(new RegExp(politeKazakh.source,'gu'))?.filter(word=>!kkAllowed.has(word));assert.deepEqual(hit??[],[],`kk polite form in: ${kk}`);}
 }
});

for(const lang of ['en','ru','kk'])test(`${lang}: deadlines open on the nearest upcoming date, grouped by month, with dates in words`,async()=>{
 const app=await mount(lang);app.click('[data-page="calendar"]');
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Aqtobe',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const dates=[...app.window.document.querySelectorAll('#main .deadline-month time')].map(el=>el.getAttribute('datetime'));
 assert.ok(dates.length,'upcoming dates are listed');
 assert.ok(dates.every(date=>date>=today),'no past date among upcoming dates');
 assert.deepEqual(dates,[...dates].sort(),'upcoming dates are in ascending order');
 for(const el of app.window.document.querySelectorAll('#main .deadline time'))assert.doesNotMatch(el.textContent,/\d{4}-\d{2}-\d{2}/,'dates are written in words');
 assert.equal(app.query('.historical-dates').hasAttribute('open'),false);
 assert.ok(app.query('.undated-dates'));assert.equal(app.query('.undated-dates').hasAttribute('open'),false);
 assert.doesNotMatch(app.query('#main').textContent,/timezone not published|часовой пояс не опубликован|уақыт белдеуі жарияланбаған/);
});
