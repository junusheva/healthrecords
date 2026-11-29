import {configureIntake} from './intake-ui.js';
import {configureCareUI} from './care-ui.js';
import {configureRecordUI} from './record-ui.js';
import {configureTasksUI} from './tasks-ui.js';
import {mergeTaskData,trackerTasks} from './tasks.js';
import {configureExpensesUI} from './expenses-ui.js';
import {mergeFinanceData} from './expenses.js';
import {activeRecords,archiveProjection,isTrashed} from './records.js';
import {mergeCareData} from './care.js';
import {createCloudArchive,mergeLegacyArchive} from './cloud.js';
import { TOPICS, topicById, normalizeRecord, parseTelegramJSON, mergeRecords, filterRecords, safeUrl, safeAssetPath, cleanTitle, normalize, parseExportDate, safeLocalImageData } from './core.js';
import { METRIC_SPECS, CHECKUP_SPECS, WHO_GUIDANCE, GUIDANCE_REVIEWED, measurementSeries, checkupHistory, daysSince, validateMeasurement, validateCheckup, canonicalMeasurement, mergeUserTracking, cadenceSetting, updateCadenceOverrides, mergeCadenceOverrides } from './tracking.js';
import { getLanguage, localized, configureLanguage, translateUI } from './i18n.js';

const paths = {
  wallet:'<rect x="3" y="6" width="18" height="15" rx="2"/><path d="M3 7V5a2 2 0 0 1 2-2h12v3M16 12h5v5h-5zM17 14.5h.01"/>',
  library:'<path d="M4 5h5v15H4zM11 5h4v15h-4zM17 4l4 1-3 15-4-1"/>',
  grid:'<rect x="4" y="4" width="6" height="6" rx="1.4"/><rect x="14" y="4" width="6" height="6" rx="1.4"/><rect x="4" y="14" width="6" height="6" rx="1.4"/><rect x="14" y="14" width="6" height="6" rx="1.4"/>',
  calendar:'<rect x="4" y="6" width="16" height="15" rx="2"/><path d="M8 3v6M16 3v6M4 11h16M8 15h3M8 18h6"/>',
  bookmark:'<path d="M6 4h12v17l-6-4-6 4z"/>',
  trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
  telegram:'<path d="m3 11 18-7-4 17-6-6-4 3v-5zM7 13 18 7M11 15l7-8"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 8.5a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1-1.5 2.5M12 16h.01"/>',
  leaf:'<path d="M20 3c-10 0-17 4-15 11 2 6 12 5 15-11ZM4 21c1-6 5-10 11-13"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  list:'<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  chevron:'<path d="m7 10 5 5 5-5"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  book:'<path d="M12 5v15M12 5C9 3 5 3 3 4v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-2-1-6-1-9 1Z"/>',
  folder:'<path d="M3 7V5h6l2 3h10v12H3V7Z"/>',
  flask:'<path d="M9 3h6M10 3v7L4 20h16l-6-10V3M7 15h10"/>',
  heart:'<path d="M20 5c-2-2-6-2-8 1-2-3-6-3-8-1-5 5 3 11 8 15 5-4 13-10 8-15Z"/>',
  pill:'<path d="m8 16 8-8M6 18a4.2 4.2 0 0 1 0-6L12 6a4.2 4.2 0 1 1 6 6l-6 6a4.2 4.2 0 0 1-6 0Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
  link:'<path d="m10 13 4-4M8 15l-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0M13 9l1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0" transform="translate(1 -1)"/>',
  file:'<path d="M14 3H5v18h14V8l-5-5ZM14 3v5h5M8 12h8M8 16h6"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.file}</svg>`;
const $ = selector => document.querySelector(selector);
const el = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};
function hydrateIcons(root = document) { root.querySelectorAll('[data-icon]').forEach(element => element.innerHTML = icon(element.dataset.icon)); }
hydrateIcons();

const viewTitles = { overview:'At a glance', tasks:'Tasks', finances:'Finances', metrics:'Health indicators', checkups:'Visits', vaccinations:'Vaccinations', hygiene:'Personal care', library:'All records', topics:'Care areas', timeline:'Timeline', documents:'Documents', treatments:'Treatment history', saved:'Saved for later',trash:'Trash' };
let state = { schemaVersion:1, channel:{name:'Telegram archive'}, records:[] };
let database;
let view = 'overview';
let activeTopic = 'all';
let layout = 'list';
let archiveMode='list';
let archiveScope='all';
const healthViews=new Set(['metrics','checkups','vaccinations','hygiene','treatments']);
let pageLimit = 60;
let activeRecordId;
let toastTimer;
let importBusy = false;
let lastDialogFocus;
let selectedMetric='ferritin';
let languageController;
let cloudCommitBusy=false;
const cloud=createCloudArchive({onStatus:status=>{
 const labels={loading:'Loading your records from Cloudflare…',ready:'Records loaded from Cloudflare',saving:'Saving to Cloudflare…',saved:'Saved in Cloudflare R2',error:'Changes have not been saved'};
 const node=document.getElementById('cloud-status');if(node)node.textContent=['ready','saved'].includes(status)?'':translateUI(labels[status]||'');
}});

function notify(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.hidden = true, 5500);
}
function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('health-records-library', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('library');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close another tab of this library and try again.'));
  });
}
function readState() {
  return new Promise((resolve, reject) => {
    const request = database.transaction('library').objectStore('library').get('state');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function commit(next) {
  if(cloudCommitBusy)throw new Error('Дождись завершения текущего сохранения и повтори действие.');
  cloudCommitBusy=true;
  try{const migrated=await cloud.migrateImages(next);await cloud.save(migrated);state=migrated;render();}
  finally{cloudCommitBusy=false;}
}
const localDate = date => new Date(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T12:00:00` : date);
const readableDate = date => date ? localDate(date).toLocaleDateString(getLanguage()==='ru'?'ru-RU':'en-GB', { day:'numeric', month:'short', year:'numeric' }) : 'Date unavailable';
const monthName = date => date ? localDate(date).toLocaleDateString(getLanguage()==='ru'?'ru-RU':'en-GB', {month:'long', year:'numeric'}) : 'Undated records';
const todayDate=()=>{const date=new Date();return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;};
const formatNumber=value=>new Intl.NumberFormat(getLanguage()==='ru'?'ru-RU':'en-GB',{maximumFractionDigits:3}).format(value);
const elapsedLabel=date=>{const days=daysSince(date,todayDate());return days===null?'Date unavailable':getLanguage()==='ru'?`${days} дн. назад`:`${days} days ago`;};
const countLabel = count => `${count.toLocaleString()} ${count === 1 ? 'record' : 'records'}`;
const countsByTopic = () => Object.fromEntries(TOPICS.map(topic => [topic.id, activeRecords(state).filter(record => record.topic === topic.id).length]));
const findRecord = reference => activeRecords(state).find(record => record.id === String(reference) || record.messageId === String(reference));
const recordDate = record => record.eventDate || record.date;
const localImageURLs=new Map();
function attachmentURL(attachment) {
 const data=safeLocalImageData(attachment.imageData);if(!data)return safeAssetPath(attachment.url);
 if(!localImageURLs.has(data)){const split=data.indexOf(',');const mime=data.slice(5,data.indexOf(';'));const bytes=Uint8Array.from(atob(data.slice(split+1)),c=>c.charCodeAt(0));localImageURLs.set(data,URL.createObjectURL(new Blob([bytes],{type:mime})));}
 return localImageURLs.get(data);
}
window.addEventListener('beforeunload',()=>{for(const url of localImageURLs.values())URL.revokeObjectURL(url);});
const allDocuments = () => activeRecords(state).flatMap(record => record.attachments.map((attachment,index) => ({record,attachment,index})));
function sourceButtons(references, className = 'source-buttons') {
  const container = el('div',className);
  [...new Set(references || [])].forEach(reference => {
    const record = findRecord(reference); if(!record) return;
    const button = el('button','source-button',record.origin==='manual'?'Source record':`#${record.messageId}`);
    button.type = 'button'; button.title = record.title; button.setAttribute('aria-label',(getLanguage()==='ru'?'Открыть источник: ':'Read source: ')+record.title);
    button.addEventListener('click',() => openRecord(record.id)); container.append(button);
  });
  return container;
}

const careUI=configureCareUI({getState:()=>state,commit,notify,todayDate,getLanguage,openDialog,sourceButtons});
const recordUI=configureRecordUI({getState:()=>state,commit,notify,openDialog,openRecord,getLanguage});
const expensesUI=configureExpensesUI({getState:()=>state,commit,notify,todayDate,getLanguage,openDialog});
const tasksUI=configureTasksUI({getState:()=>state,commit,notify,todayDate,getLanguage,openDialog,sourceButtons});
const healthAdd=el('button','button button-primary button-small');healthAdd.type='button';healthAdd.hidden=true;healthAdd.dataset.healthAdd='';$('.top-actions').append(healthAdd);
healthAdd.addEventListener('click',()=>{if(view==='metrics')openTrackingForm('measurement');else if(view==='checkups')openTrackingForm('checkup');else careUI.openEvent(view==='hygiene'?'hygiene':'vaccine');});
function render() {
  const records=activeRecords(state);
  $('#nav-total').textContent=records.length.toLocaleString();
  $('#nav-trash').textContent=state.records.filter(isTrashed).length.toLocaleString();
  const taskCount=trackerTasks(state,todayDate()).filter(task=>task.status==='todo'&&!task.needsReview).length;
  $('#nav-tasks').textContent=taskCount.toLocaleString();$('#nav-tasks').hidden=!taskCount;
  $('#source-status').textContent=state.records.length?`${countLabel(records.length)} imported`:'Waiting for an export';
  $('#backup-button').disabled=!state.records.length;
  $('.source-panel strong').textContent=state.channel.name||'Telegram archive';
  renderCollection();
}
function renderCollection() {
  expensesUI.setActive(view==='finances');tasksUI.setActive(view==='tasks');
  const contextual=healthViews.has(view)&&view!=='treatments';healthAdd.hidden=!contextual;
  if(contextual){$('.top-actions [data-new-record]').hidden=true;healthAdd.textContent=translateUI({metrics:'Add a result',checkups:'Add a visit',vaccinations:'Add vaccination',hygiene:'Add replacement'}[view]);}
  const section=healthViews.has(view)?'health':['library','topics','timeline','documents','saved','trash'].includes(view)?'library':view;
  $('.main-nav').querySelectorAll('[data-section]').forEach(link=>{const selected=link.dataset.section===section;link.classList.toggle('active',selected);if(selected)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');});
  const title=view==='overview'?'Home':view==='library'?'Record archive':viewTitles[view];
  $('#breadcrumb-current').textContent=translateUI(title);$('#collection-title').textContent=translateUI(title);
  const healthNavigation=$('#health-navigation');healthNavigation.hidden=!healthViews.has(view);healthNavigation.replaceChildren();
  if(!healthNavigation.hidden)for(const [route,label]of [['metrics','Health indicators'],['checkups','Visits'],['vaccinations','Vaccinations'],['hygiene','Personal care'],['treatments','Treatments']]){const link=el('a',view===route?'active':'',translateUI(label));link.href='#'+route;if(view===route)link.setAttribute('aria-current','page');healthNavigation.append(link);}
  $('#display-options').hidden=view!=='library';
  for(const mode of ['list','timeline','documents']){const button=$('#archive-'+mode);button.classList.toggle('selected',archiveMode===mode);button.setAttribute('aria-pressed',String(archiveMode===mode));}
  $('#collection-toolbar').hidden=!['library','treatments'].includes(view);
  $('#search').placeholder=translateUI(view==='treatments'?'Search medication names and history…':'Search records');
  const filters=$('#record-filter-panel');filters.hidden=view!=='library';
  if(view==='library'){
    const topicSelect=$('#topic-filter');topicSelect.replaceChildren();
    for(const topic of [{id:'all',name:'All topics'},...TOPICS.filter(topic=>countsByTopic()[topic.id])]){const option=el('option','',translateUI(topic.name));option.value=topic.id;topicSelect.append(option);}topicSelect.value=activeTopic;$('#record-scope').value=archiveScope;
    filters.querySelector('summary').removeAttribute('data-i18n');filters.querySelector('summary').textContent=translateUI('Filters')+(activeTopic!=='all'||archiveScope!=='all'?' · '+translateUI('Applied'):'');
    $('#sort').closest('label').hidden=archiveMode==='timeline';
  }
  const content = $('#collection-content');
  content.replaceChildren();
  $('#results-summary').textContent = '';
  if(view==='tasks'){tasksUI.render(content);return;}
  if(view==='finances'){expensesUI.render(content);return;}
  if(view==='trash'){recordUI.renderTrash(content);return;}
  if(view==='vaccinations'||view==='hygiene'){careUI.render(content,view==='vaccinations'?'vaccine':'hygiene');return;}
  if (!activeRecords(state).length) {if(state.records.some(isTrashed)){const empty=el('div','empty-state'),link=el('a','button button-secondary','Open Trash');link.href='#trash';empty.append(el('h3','','Your records are in Trash.'),el('p','','Restore a record to return it to your archive.'),link);content.append(empty);}else content.append(emptyLibrary());return;}
  if (view === 'metrics') {renderMetrics(content);return;}
  if (view === 'checkups') {renderCheckups(content);return;}
  if (view === 'overview') { renderOverview(content); return; }
  if(view==='library'&&archiveMode==='documents'){renderDocuments(content);return;}
  if (view === 'treatments') { renderTreatments(content); return; }
  const filtered = filterRecords(state.records, {query:$('#search').value, topic:activeTopic, savedOnly:archiveScope==='saved',sort:archiveMode==='timeline'?'newest':$('#sort').value});
  $('#results-summary').textContent = `${countLabel(filtered.length)}${activeTopic !== 'all' ? ` in ${topicById(activeTopic).name}` : ''}${$('#search').value.trim() ? ' found' : ''}`;
  if (!filtered.length) {
    const empty = el('div', 'empty-state');
    const image = el('div','empty-illustration'); image.innerHTML = `<span>${icon(view === 'saved' ? 'bookmark' : 'search')}</span>`;
    empty.append(image, el('h3', '', archiveScope==='saved'&&!$('#search').value&&activeTopic==='all' ? 'Keep the useful things close.' : 'No records match just yet.'), el('p', '', archiveScope==='saved'&&!$('#search').value&&activeTopic==='all' ? 'Use the bookmark on any record to find it here later.' : 'Try a different search, or clear your topic filter.'));
    const reset = el('button', 'button button-secondary', 'Browse all records'); reset.type = 'button';
    reset.addEventListener('click', () => { $('#search').value = ''; activeTopic = 'all'; location.hash = 'library'; if(view === 'library') renderCollection(); });
    empty.append(reset); content.append(empty); return;
  }
  const visible = filtered.slice(0, pageLimit);
  if (activeTopic !== 'all' && !$('#search').value.trim() && view === 'library') {
    const profile = archiveProjection(state).topicProfiles?.[activeTopic];
    if (profile?.length) {
      const panel=el('details','care-profile');panel.append(el('summary','',translateUI('Care area context')));
      profile.forEach(point => {const item=el('div','profile-point');item.append(el('p','',point.text),sourceButtons(point.sourceIds));panel.append(item);});
      content.append(panel);
    }
  }
  if(archiveMode==='timeline'){

    const groups = new Map();
    const chronological = [...visible].sort((a,b) => (Date.parse(recordDate(b))||0)-(Date.parse(recordDate(a))||0));
    chronological.forEach(record => { const month = monthName(recordDate(record)); if (!groups.has(month)) groups.set(month, []); groups.get(month).push(record); });
    for (const [month, records] of groups) {
      const group = el('section', 'timeline-group');
      const grid = el('div', 'record-grid list-layout');
      records.forEach(record => grid.append(recordCard(record)));
      group.append(el('h3', '', month), grid); content.append(group);
    }
  } else {
    const grid = el('div', `record-grid${layout === 'list' ? ' list-layout' : ''}`);
    visible.forEach(record => grid.append(recordCard(record)));
    content.append(grid);
  }
  if (filtered.length > pageLimit) {
    const more = el('button', 'button button-secondary', `Show more (${filtered.length - pageLimit} remaining)`);
    more.type = 'button'; more.style.marginTop = '22px';
    more.addEventListener('click', () => { pageLimit += 60; renderCollection(); }); content.append(more);
  }
}
function renderOverview(content){
  tasksUI.renderPreview(content);
  const latest=el('section','latest-panel'),heading=el('div','panel-heading'),link=el('a','text-link',translateUI('All records'));link.href='#library';heading.append(el('h3','',translateUI('Recent records')),link);latest.append(heading);
  const recent=[...activeRecords(state)].sort((a,b)=>String(recordDate(b)).localeCompare(String(recordDate(a)))).slice(0,3),list=el('div','latest-grid');
  for(const record of recent){const item=el('button','latest-record');item.type='button';item.append(el('strong','',record.title),el('span','latest-date',readableDate(recordDate(record))));item.addEventListener('click',()=>openRecord(record.id));list.append(item);}latest.append(list);content.append(latest);
}
function renderHealthContext(content){
  const archive=archiveProjection(state),details=el('details','health-context');details.append(el('summary','',translateUI('Archive summaries and laboratory panels')));
  const grid=el('div','overview-grid');
  (archive.overview || []).forEach(item=>{const topic=topicById(item.topic);const panel=el('article','overview-card');const symbol=el('span',`stat-icon ${topic.color}`);symbol.innerHTML=icon(topic.icon);panel.append(symbol,el('h3','',item.title),el('p','',item.text),sourceButtons(item.sourceIds));const button=el('button','text-link','Explore this care area');button.type='button';button.addEventListener('click',()=>chooseTopic(item.topic));panel.append(button);grid.append(panel);});
  details.append(grid);
  const labs=el('section','lab-section');
  labs.append(el('div','eyebrow','FROM THE ORIGINAL LABORATORY REPORTS'),el('h3','','Results, over time'),el('p','archive-note','Dates below are sample dates. Values, units, and reference intervals are preserved from each report. No treatment changes are inferred from them.'));
  (archive.labPanels || []).forEach(panel=>{
    const section=el('section','lab-panel');section.append(el('h4','',panel.title),el('p','',panel.description));
    const scroll=el('div','table-scroll');const table=el('table','results-table');const caption=el('caption','sr-only',panel.title+' laboratory history');table.append(caption);
    const header=el('tr');[(panel.rows[0]?.analyte?'Test':'Sample date'),'Result','Reference interval','Source'].forEach(label=>{const cell=el('th','',label);cell.scope='col';header.append(cell);});const head=el('thead');head.append(header);table.append(head);
    const body=el('tbody');panel.rows.forEach(row=>{const tr=el('tr');const date=el('td','',row.analyte || readableDate(row.date));const value=el('td','');value.append(el('strong','',row.value),el('span','result-unit',row.unit));const reference=el('td','reference-interval',row.reference);const source=el('td');source.append(sourceButtons([row.sourceId]));tr.append(date,value,reference,source);body.append(tr);});table.append(body);scroll.append(table);section.append(scroll);labs.append(section);
  });details.append(labs);content.append(details);
}
function openArchiveInfo(){
 const dialog=el('dialog','modal archive-info'),title=el('h2','',translateUI('About this library'));title.id='archive-info-title';dialog.setAttribute('aria-labelledby',title.id);dialog.append(title);
 const records=activeRecords(state),files=new Set(allDocuments().map(({attachment})=>attachment.url||attachment.name)).size;dialog.append(el('p','archive-note',getLanguage()==='ru'?`Записей: ${records.length}. Исходных вложений: ${files}.`:`Records: ${records.length}. Original attachments: ${files}.`));
 if(state.coverage?.firstPosted&&state.coverage?.lastPosted)dialog.append(el('p','archive-note',readableDate(state.coverage.firstPosted)+' — '+readableDate(state.coverage.lastPosted)));
 const reviewed=Number(state.coverage?.reviewedImages||0),pdfs=Number(state.coverage?.searchablePDFs||0);dialog.append(el('p','archive-note',getLanguage()==='ru'?`Все исходные сообщения и файлы сохранены. Разобрано изображений: ${reviewed}; PDF с поиском по тексту: ${pdfs}. Неразборчивая рукопись отмечена для проверки. Записи и оригиналы хранятся в закрытом R2.`:`Every source message and file is preserved. Images reviewed: ${reviewed}; searchable PDFs: ${pdfs}. Unclear handwriting is marked for review. Records and originals are stored in private R2.`));
 const actions=el('div','form-actions'),help=el('button','button button-secondary',translateUI('Import & help')),close=el('button','button button-primary',translateUI('Close'));help.type=close.type='button';help.addEventListener('click',()=>{dialog.close();openImport();});close.addEventListener('click',()=>dialog.close());actions.append(help,close);dialog.append(actions);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);openDialog(dialog);
}
function renderDocuments(content) {
  const matchingRecords=filterRecords(state.records,{query:$('#search').value,topic:activeTopic,savedOnly:archiveScope==='saved',sort:$('#sort').value});
  const documents=matchingRecords.flatMap(record=>record.attachments.map(attachment=>({record,attachment})));
  $('#results-summary').textContent=(getLanguage()==='ru'?'Документов: ':'Documents: ')+documents.length;
  if(!documents.length){content.append(el('div','empty-state','No documents match this search.'));return;}

  const grid=el('div','document-grid');
  documents.slice(0,pageLimit).forEach(({record,attachment})=>{
    const card=el('article','document-card');
    const button=el('button','document-open');button.type='button';
    const preview=el('div','document-preview');const thumbnail=safeAssetPath(attachment.thumbnail) || (attachment.type==='photo'?attachmentURL(attachment):null);
    if(thumbnail){const image=el('img');image.src=thumbnail;image.alt=`Preview: ${attachment.label || record.title}`;image.loading='lazy';preview.append(image);}else preview.innerHTML=icon('file');
    const extension=attachment.name.split('.').at(-1).toUpperCase();
    button.append(preview,el('span','document-type',`${extension} · ${attachment.text?'Text searchable':'Original document'}${attachment.protected?' · password protected':''}`),el('strong','',attachment.label || record.title),el('span','document-date',readableDate(recordDate(record))));
    button.addEventListener('click',()=>openRecord(record.id));card.append(button);grid.append(card);
  });content.append(grid);
  if(documents.length>pageLimit){const more=el('button','button button-secondary more-button','Show more documents');more.type='button';more.addEventListener('click',()=>{pageLimit+=60;renderCollection();});content.append(more);}
}
function renderTreatments(content) {
  const archive=archiveProjection(state);
  content.append(el('p','archive-note treatment-intro','This is a history of what the records mention. Entries distinguish taking a medicine, a clinician’s plan, and documented discontinuation. They do not establish a current medication list.'));
  const words=normalize($('#search').value).trim().split(/\s+/).filter(Boolean);
  const treatments=(archive.treatments || []).filter(item=>words.every(word=>normalize(`${item.name} ${item.latest} ${item.history}`).includes(word)));
  $('#results-summary').textContent=`${treatments.length} medication and supplement histories`;
  const list=el('div','treatment-list');
  treatments.forEach(item=>{const topic=topicById(item.topic);const panel=el('article','treatment-card');const heading=el('div','treatment-heading');const symbol=el('span',`stat-icon ${topic.color}`);symbol.innerHTML=icon('pill');heading.append(symbol,el('h3','',item.name));panel.append(heading,el('p','treatment-latest',item.latest),el('p','',item.history),sourceButtons(item.sourceIds));list.append(panel);});
  content.append(list);
  const additions=filterRecords(state.records,{query:$('#search').value}).filter(record=>record.clinical?.prescriptions?.length||(record.origin==='manual'&&(record.kind==='prescription'||record.topic==='treatment')));
  if(additions.length){content.append(el('h3','','Dated prescription records'));const grid=el('div','record-grid');additions.forEach(record=>grid.append(recordCard(record)));content.append(grid);}
}
function renderGuidance(id){
  const guidance=WHO_GUIDANCE[id]||WHO_GUIDANCE.general,box=el('details','guidance-box guidance-disclosure');
  box.append(el('summary','',translateUI('Guidance & source')),el('h4','',localized(guidance,'title')),el('p','',localized(guidance,'text')));
  const anchor=el('a','text-link',localized(guidance,'source'));anchor.href=guidance.url;anchor.target='_blank';anchor.rel='noopener noreferrer';box.append(anchor);
  if(guidance.contextOnly)box.append(el('p','context-note','Source context, not a test-specific interval'));return box;
}
function renderCadenceEditor(scope,id,guidanceId){
 const setting=cadenceSetting(state,scope,id,guidanceId,getLanguage()),details=el('details','cadence-disclosure');
 const value=setting.value||translateUI('Not set'),short=value.length>90?value.slice(0,87)+'…':value;
 details.append(el('summary','',translateUI('Check frequency')+': '+short));
 const form=el('form','cadence-editor'),label=el('label','','Check frequency'),input=el('textarea');input.rows=2;input.maxLength=200;input.value=setting.value;input.placeholder=setting.whoIntervalAvailable?'':translateUI('WHO does not specify a universal interval here.');input.setAttribute('aria-label',translateUI('Check frequency'));label.append(input);form.append(label);
 form.append(el('span','cadence-origin',setting.custom?'Your setting':setting.whoIntervalAvailable?'WHO default':'No fixed WHO interval found'));
 const actions=el('div','cadence-actions'),save=el('button','button button-secondary','Save frequency');save.type='submit';actions.append(save);
 if(setting.custom){const reset=el('button','text-button','Restore WHO default');reset.type='button';reset.addEventListener('click',async()=>{reset.disabled=true;try{await commit({...state,cadenceOverrides:updateCadenceOverrides(state.cadenceOverrides,scope,id,null)});notify('WHO default restored.');}catch(error){notify(error.message);reset.disabled=false;}});actions.append(reset);}
 form.append(actions);form.addEventListener('submit',async event=>{event.preventDefault();save.disabled=true;try{await commit({...state,cadenceOverrides:updateCadenceOverrides(state.cadenceOverrides,scope,id,input.value)});notify('Frequency saved.');}catch(error){notify(error.message);save.disabled=false;}});details.append(form);return details;
}
function renderMetrics(content) {
  const picker=el('label','metric-picker','Choose an indicator');const select=el('select');select.id='metric-select';
  METRIC_SPECS.forEach(spec=>{const option=el('option','',localized(spec,'name'));option.value=spec.id;select.append(option);});select.value=selectedMetric;select.addEventListener('change',()=>{selectedMetric=select.value;renderCollection();});picker.append(select);content.append(picker);
  const spec=METRIC_SPECS.find(item=>item.id===selectedMetric)||METRIC_SPECS[0];const series=measurementSeries(state,spec.id),last=series.at(-1);
  const columns=el('div','metric-detail-grid');const graph=el('section','metric-chart-panel');const heading=el('div','panel-heading');heading.append(el('h3','',localized(spec,'name')));if(last){const latest=el('div','metric-latest');latest.append(el('strong','',formatNumber(last.canonical.value)+' '+last.canonical.unit),el('span','',readableDate(last.date)));heading.append(latest);}graph.append(heading);
  if(series.length){graph.append(drawMetricChart(spec,series));if(series.length===1)graph.append(el('p','archive-note','Only one result is available. Add another result to see a trend.'));}
  else graph.append(el('p','archive-note','No measurements yet.'));
  const unitNote=el('p','chart-unit-note',`Chart units: ${spec.unit}. `);unitNote.append('Original units and reference intervals are preserved in the table.');graph.append(unitNote);
  if(spec.id==='ferritin')graph.append(el('p','chart-unit-note',getLanguage()==='ru'?'Для графика: 1 нг/мл = 1 мкг/л.':'For the chart: 1 ng/mL = 1 µg/L.'));
  if(spec.id==='tsh')graph.append(el('p','chart-unit-note',getLanguage()==='ru'?'Для графика: 1 мкМЕ/мл = 1 мМЕ/л.':'For the chart: 1 µIU/mL = 1 mIU/L.'));
  if(spec.id==='hemoglobin')graph.append(el('p','chart-unit-note',getLanguage()==='ru'?'При добавлении г/дл: 1 г/дл = 10 г/л.':'For added g/dL results: 1 g/dL = 10 g/L.'));
  columns.append(graph);const aside=el('div','metric-side');aside.append(renderCadenceEditor('metric',spec.id,spec.guidance),renderGuidance(spec.guidance));columns.append(aside);content.append(columns);
  const panel=el('details','lab-panel measurement-history');panel.append(el('summary','',translateUI('History of measurements')+' · '+series.length));const scroll=el('div','table-scroll');const table=el('table','results-table');const head=el('thead');const row=el('tr');['Sample date','Result','Reference interval','Source'].forEach(text=>{const th=el('th','',text);th.scope='col';row.append(th);});head.append(row);table.append(head);const body=el('tbody');
  [...series].reverse().forEach(item=>{
    const tr=el('tr');tr.append(el('td','',readableDate(item.date)));const value=el('td');value.append(el('strong','',formatNumber(item.value)),el('span','result-unit',item.unit));if(item.note)value.append(el('p','result-note',item.note));tr.append(value);const range=el('td');range.append(el('span','',item.refLow!=null&&item.refHigh!=null?`${formatNumber(item.refLow)}–${formatNumber(item.refHigh)}`:'Reference interval not provided'));
    if(item.refLow!=null&&item.refHigh!=null){const status=item.value<item.refLow?'Below this laboratory’s reference interval':item.value>item.refHigh?'Above this laboratory’s reference interval':'Within this laboratory’s reference interval';range.append(el('span',`reference-status${item.value<item.refLow||item.value>item.refHigh?' outside':''}`,status));}tr.append(range);
    const source=el('td');if(item.sourceId)source.append(sourceButtons([item.sourceId]));else{source.append(el('span','manual-label','Manual entry'));source.append(deleteTrackingButton('measurement',item.id));}tr.append(source);body.append(tr);
  });table.append(body);scroll.append(table);panel.append(scroll,el('p','archive-note','Reference intervals come from each laboratory. The chart connects observations and does not determine a treatment plan.'));content.append(panel);renderHealthContext(content);content.append(guidanceFooter());
}
function drawMetricChart(spec,series) {
  const ns='http://www.w3.org/2000/svg';const make=(tag,attributes={},text)=>{const node=document.createElementNS(ns,tag);for(const [name,value]of Object.entries(attributes))node.setAttribute(name,String(value));if(text!==undefined)node.textContent=text;return node;};
  const width=760,height=300,left=63,right=28,top=35,bottom=48;const plotW=width-left-right,plotH=height-top-bottom;
  const values=series.map(item=>item.canonical.value);const min=Math.min(...values),max=Math.max(...values),padding=Math.max((max-min)*.25,max*.08,.1);const low=Math.max(0,min-padding),high=max+padding;
  const y=value=>top+plotH-(value-low)/Math.max(high-low,.001)*plotH;const first=series[0].date,last=series.at(-1).date;const span=Math.max(1,daysSince(first,last));const x=date=>series.length===1?left+plotW/2:left+(daysSince(first,date)/span)*plotW;
  const svg=make('svg',{viewBox:`0 0 ${width} ${height}`,class:'metric-chart',role:'img','aria-label':localized(spec,'name')});svg.append(make('title',{},localized(spec,'name')));
  for(let i=0;i<=4;i++){const value=low+(high-low)*i/4,py=y(value);svg.append(make('line',{x1:left,x2:width-right,y1:py,y2:py,stroke:'#e7edf4','stroke-width':1}));svg.append(make('text',{x:left-12,y:py+4,'text-anchor':'end',class:'chart-label'},formatNumber(value)));}
  if(series.length>1)svg.append(make('polyline',{points:series.map(item=>`${x(item.date)},${y(item.canonical.value)}`).join(' '),fill:'none',stroke:'#4773cc','stroke-width':3,'stroke-linejoin':'round'}));
  series.forEach(item=>{
    const point=make('circle',{cx:x(item.date),cy:y(item.canonical.value),r:6,fill:'#fff',stroke:'#4773cc','stroke-width':3,tabindex:0,class:'chart-point',role:item.sourceId?'button':'img','aria-label':`${readableDate(item.date)}: ${formatNumber(item.canonical.value)} ${spec.unit}`});point.append(make('title',{},`${readableDate(item.date)} · ${formatNumber(item.value)} ${item.unit}`));
    if(item.sourceId){const open=()=>{const record=findRecord(item.sourceId);if(record)openRecord(record.id);};point.addEventListener('click',open);point.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();open();}});}svg.append(point);svg.append(make('text',{x:x(item.date),y:y(item.canonical.value)-16,'text-anchor':'middle',class:'chart-value'},formatNumber(item.canonical.value)));
  });
  const shortDate=date=>localDate(date).toLocaleDateString(getLanguage()==='ru'?'ru-RU':'en-GB',{month:'short',year:'numeric'});
  svg.append(make('text',{x:left,y:height-13,'text-anchor':'start',class:'chart-label'},shortDate(first)));if(series.length>1)svg.append(make('text',{x:width-right,y:height-13,'text-anchor':'end',class:'chart-label'},shortDate(last)));
  return svg;
}
function renderCheckups(content){
 const archive=archiveProjection(state);content.append(el('p','archive-note',translateUI('Latest dates recorded in your archive.')));
 const grid=el('div','checkup-grid');
 for(let spec of CHECKUP_SPECS){
  spec={...spec,...archive.checkupPlans?.[spec.id]};const history=checkupHistory(state,spec.id),last=history[0],card=el('article','checkup-card');
  const heading=el('div','checkup-heading');heading.append(el('h3','',localized(spec,'name')));const add=el('button','text-button',translateUI('Add a visit'));add.type='button';add.addEventListener('click',()=>openTrackingForm('checkup',spec.id));heading.append(add);card.append(heading);
  const dates=el('div','compact-dates');const previous=el('div');previous.append(el('span','guidance-label',translateUI('Last recorded date')),el('strong','',last?readableDate(last.date):translateUI('Not recorded')));if(last)previous.append(el('span','',elapsedLabel(last.date)));dates.append(previous);
  const next=el('div');next.append(el('span','guidance-label',translateUI('Next planned date')),el('strong','',last?.nextDate?readableDate(last.nextDate):translateUI('Not set')));dates.append(next);card.append(dates,renderCadenceEditor('checkup',spec.id,spec.guidance));
  if(spec.doctorPlan){const plan=el('details','recorded-plan');plan.append(el('summary','',translateUI('Recorded clinician’s plan')),el('p','',localized(spec,'doctorPlan')),sourceButtons(spec.planSourceIds));card.append(plan);}
  const details=el('details','checkup-history');details.append(el('summary','',translateUI('Recent history')+' · '+history.length));
  if(spec.detail)details.append(el('p','archive-note',localized(spec,'detail')));
  for(const item of history){const line=el('div','checkup-history-line');line.append(el('span','',readableDate(item.date)));if(item.sourceIds?.length)line.append(sourceButtons(item.sourceIds));if(item.manual)line.append(deleteTrackingButton('checkup',item.id));if(item.note)line.append(el('p','archive-note',item.note));details.append(line);}
  if(history.length||spec.detail)card.append(details);card.append(renderGuidance(spec.guidance));grid.append(card);
 }
 content.append(grid,guidanceFooter());
}
function guidanceFooter() {
  const footer=el('details','guidance-footer');footer.append(el('summary','',translateUI('About the recommendations'))); footer.append(el('span','','Guidance checked'),document.createTextNode(`: ${readableDate(GUIDANCE_REVIEWED)}. `),el('span','',getLanguage()==='ru'?'Общие рекомендации ВОЗ и планы из твоих записей показаны раздельно. Национальные требования к обследованиям здесь не оценивались.':'WHO population guidance and plans from your records are shown separately. National examination requirements have not been assessed here.'));return footer;
}
function deleteTrackingButton(type,id) {
  const button=el('button','delete-entry','Delete manual entry');button.type='button';button.addEventListener('click',async()=>{
    button.disabled=true;const key=type==='measurement'?'manualMeasurements':'manualCheckups';try{await commit({...state,[key]:(state[key]||[]).filter(item=>item.id!==id)});notify('Manual entry removed.');}catch(error){button.disabled=false;notify(error.message);}
  });return button;
}
function openTrackingForm(type,preselected) {
  const dialog=$('#entry-dialog');dialog.replaceChildren();const heading=el('div','modal-heading');const title=el('h2','',type==='measurement'?'Result entry':'Visit entry');title.id='entry-title';const close=el('button','icon-button');close.type='button';close.setAttribute('aria-label','Close');close.innerHTML=icon('close');close.addEventListener('click',()=>dialog.close());heading.append(title,close);dialog.append(heading);
  const form=el('form','tracking-form');
  const field=(labelText,name,element)=>{const label=el('label','',labelText);element.name=name;element.id='tracking-'+name;label.append(element);form.append(label);return element;};
  const picker=el('select');const specs=type==='measurement'?METRIC_SPECS:CHECKUP_SPECS;specs.forEach(spec=>{const option=el('option','',spec.name);option.value=spec.id;picker.append(option);});picker.value=preselected || (type==='measurement'?selectedMetric:CHECKUP_SPECS[0].id);field(type==='measurement'?'Indicator':'Visit or examination',type==='measurement'?'metric':'checkup',picker);
  const date=el('input');date.type='date';date.required=true;date.max=todayDate();date.value=todayDate();field(type==='measurement'?'Sample date':'Date','date',date);
  if(type==='measurement'){
    const value=el('input');value.inputMode='decimal';value.required=true;value.autocomplete='off';field('Value','value',value);
    const unit=el('select');const fillUnits=()=>{unit.replaceChildren();const spec=METRIC_SPECS.find(item=>item.id===picker.value);spec.units.forEach(text=>{const option=el('option','',text);option.value=text;unit.append(option);});unit.value=spec.unit;};fillUnits();picker.addEventListener('change',fillUnits);field('Unit','unit',unit);
    for(const [label,name]of [['Lower reference value','refLow'],['Upper reference value','refHigh']]){const input=el('input');input.inputMode='decimal';input.placeholder='Optional';field(label,name,input);}
  }else{const next=el('input');next.type='date';field('Next date from your clinician’s plan','nextDate',next);}
  const note=el('textarea');note.rows=3;note.maxLength=2000;field('Comment or laboratory','note',note);
  const status=el('p','entry-status');status.setAttribute('role','status');form.append(status);
  const actions=el('div','form-actions');const cancel=el('button','button button-secondary','Cancel');cancel.type='button';cancel.addEventListener('click',()=>dialog.close());const save=el('button','button button-primary',type==='measurement'?'Save result':'Save visit');save.type='submit';actions.append(cancel,save);form.append(actions);
  form.addEventListener('submit',async event=>{
    event.preventDefault();save.disabled=true;status.textContent='';
    try{const values=Object.fromEntries(new FormData(form));const entry=type==='measurement'?validateMeasurement(values,todayDate()):validateCheckup(values,todayDate());entry.id='manual:'+crypto.randomUUID();const key=type==='measurement'?'manualMeasurements':'manualCheckups';await commit({...state,[key]:[...(state[key]||[]),entry]});dialog.close();notify(type==='measurement'?'Result saved.':'Visit saved.');}
    catch(error){status.textContent=error.message;}
    finally{save.disabled=false;}
  });dialog.append(form);openDialog(dialog);
}
function emptyLibrary() {
  const empty = el('div', 'empty-state');
  const illustration = el('div', 'empty-illustration'); illustration.innerHTML = `<span>${icon('book')}</span>`;
  const button = el('button', 'button button-primary'); button.type = 'button'; button.innerHTML = icon('plus'); button.append('Import your first records'); button.addEventListener('click', openImport);
  empty.append(illustration, el('h3', '', 'A fresh page for everything you’ve collected.'), el('p', '', 'Your channel’s posts will appear here once you import an export. No notes have been imported yet.'), button);
  const steps = el('div', 'empty-steps');
  [
    ['telegram','Bring it together','Import the posts from your Telegram channel.'],
    ['grid','Find your way','Search your words and browse suggested topics.'],
    ['link','Keep the context','Read the full message and return to its source.'],
  ].forEach(([symbol,title,description]) => {
    const step = el('div','empty-step'); const image = el('span'); image.innerHTML = icon(symbol);
    const copy = el('div'); copy.append(el('strong','',title),el('p','',description)); step.append(image,copy); steps.append(step);
  });
  empty.append(steps);
  const note = el('div','pending-note'); note.innerHTML = icon('lock'); note.append('Original channel content has not been accessed.'); empty.append(note);
  return empty;
}
function recordCard(record) {
  const topic = topicById(record.topic);
  const card = el('article', 'record-card');
  const top = el('div', 'card-top');
  const badge = el('span', `topic-badge ${topic.color}`); badge.innerHTML = icon(topic.icon); badge.append(topic.name);
  const save = el('button', `icon-button card-save${record.saved ? ' saved' : ''}`); save.type = 'button'; save.innerHTML = icon('bookmark');
  save.setAttribute('aria-label', `${record.saved ? 'Unsave' : 'Save'}: ${record.title}`); save.setAttribute('aria-pressed', String(record.saved));
  save.addEventListener('click', async () => { save.disabled = true; try { await toggleSaved(record.id); } catch (error) { save.disabled = false; notify(error.message); } });
  top.append(badge, save);
  const open = el('button', 'record-open', record.title); open.type = 'button'; open.addEventListener('click', () => openRecord(record.id));
  const excerpt=(record.summary||record.text||'').replace(/^\[[^\]]+\]\s*[^:\n]+:\s*/u,'').replace(/[#*_`]/g,'').replace(/\s+/g,' ').trim();
  const footer = el('div', 'card-footer');
  const date = el('span', '', readableDate(recordDate(record)));
  footer.append(date);
  if(record.attachments.length){const attachmentCount=el('span','');attachmentCount.innerHTML=icon('file');attachmentCount.append(String(record.attachments.length));footer.append(attachmentCount);}
  card.append(top, open, el('p', 'record-excerpt', excerpt), footer);
  return card;
}
function chooseTopic(topic) {
  activeTopic=topic;archiveMode='list';archiveScope='all';pageLimit=60;
  if (location.hash !== '#library') location.hash = 'library';
  else { view = 'library'; renderCollection(); }
  closeMenu();
  $('#collection-title').scrollIntoView({block:'start',behavior:'smooth'});
}
function openDialog(dialog) {
  if(dialog.open)return;
  lastDialogFocus = document.activeElement;
  dialog.showModal();
}
function openImport() { $('#import-progress').textContent = ''; $('#import-progress').classList.remove('error'); openDialog($('#import-dialog')); }
function renderTextWithLinks(target, text) {
  target.replaceChildren();
  const expression = /https?:\/\/[^\s<>]+/g;
  let lastIndex = 0;
  for (const match of text.matchAll(expression)) {
    const rawUrl = match[0].replace(/[.,;!?)]*$/, '');
    target.append(document.createTextNode(text.slice(lastIndex, match.index)));
    const href = safeUrl(rawUrl);
    if (href) { const anchor = el('a','',rawUrl); anchor.href = href; anchor.target = '_blank'; anchor.rel = 'noopener noreferrer'; target.append(anchor); }
    else target.append(document.createTextNode(rawUrl));
    lastIndex = match.index + rawUrl.length;
  }
  target.append(document.createTextNode(text.slice(lastIndex)));
}
function openRecord(id) {
  const record = state.records.find(item => item.id === id); if (!record) return;
  activeRecordId = id;
  $('#record-title').textContent = record.title;
  $('#record-meta').replaceChildren();
  const topic = topicById(record.topic);
  const badge = el('span', `topic-badge ${topic.color}`, topic.name);
  $('#record-meta').append(badge, el('span','',readableDate(recordDate(record))));
  if(record.eventDate && record.date?.slice(0,10)!==record.eventDate)$('#record-meta').append(el('span','posted-label',`Posted ${readableDate(record.date)}`));
  renderTextWithLinks($('#record-body'), record.text || 'This message contains an attachment.');
  if(Object.keys(record.clinical||{}).length){
   const clinical=el('section','clinical-facts');clinical.append(el('h3','',translateUI('Extracted medical information')));
   const metadata=[record.clinical.clinic,record.clinical.clinician,record.clinical.specialty].filter(Boolean);if(metadata.length)clinical.append(el('p','clinical-meta',metadata.join(' · ')));
   for(const [key,label]of [['findings','Symptoms and findings'],['assessments','Diagnosis in the source'],['prescriptions','Historical prescriptions'],['procedures','Completed procedures'],['recommendations','Clinician’s recommendations'],['uncertain','Needs checking']])if(record.clinical[key]?.length){
    const group=el('div','clinical-group'+(key==='uncertain'?' clinical-uncertain':''));group.append(el('h4','',translateUI(label)));const list=el('ul');record.clinical[key].forEach(text=>{const item=el('li','',text);item.dataset.noTranslate='';list.append(item);});group.append(list);clinical.append(group);
   }
   $('#record-body').append(clinical);
  }
  if(record.notes){const notes=el('section','record-notes');notes.append(el('h3','',translateUI('Your notes')));const text=el('div');renderTextWithLinks(text,record.notes);notes.append(text);$('#record-body').append(notes);}
  const attachments = $('#record-attachments'); attachments.replaceChildren();
  if(record.annotation)attachments.append(el('p','source-annotation',record.annotation));
  record.attachments.forEach(attachment => {
    const item=el('section','attachment-view');
    item.append(el('h3','',attachment.label || attachment.name));
    const url=attachmentURL(attachment), thumbnail=safeAssetPath(attachment.thumbnail);
    if(url){
      const anchor=el('a','attachment-original');anchor.href=url;anchor.target='_blank';anchor.rel='noopener noreferrer';
      if(attachment.type==='photo' || thumbnail){const image=el('img');image.src=attachment.type==='photo'?url:thumbnail;image.alt=attachment.label || attachment.name;image.loading='lazy';anchor.append(image);}
      const label=el('span','attachment-open-label',attachment.protected?'Open password-protected original':'Open original document');anchor.append(label);item.append(anchor);
      const download=el('a','text-link','Download original');download.href=url;download.download=attachment.name;item.append(download);
    }else item.append(el('p','archive-note','Attachment reference only. The file was not included in this browser import.'));
    if(attachment.text){const details=el('details','extracted-text');details.append(el('summary','','Read extracted PDF text'));const text=el('div','record-body');text.textContent=attachment.text;details.append(text);item.append(details);}
    attachments.append(item);
  });
  const source = $('#record-source'); source.replaceChildren();
  const sourceUrl = safeUrl(record.sourceUrl);
  if (sourceUrl) { const anchor = el('a'); anchor.href = sourceUrl; anchor.target = '_blank'; anchor.rel = 'noopener noreferrer'; anchor.innerHTML = icon('telegram'); anchor.append('Open original Telegram message'); source.append(anchor); }
  else if(record.origin==='manual')source.textContent=translateUI('Added to your private Cloudflare archive. Original text and files are preserved.');
  else source.textContent = `Original Telegram message #${record.messageId} · ${record.channelName} · posted ${record.originalDate || readableDate(record.date)}. ${record.dateNote || ''}`;
  const references=[record.replyTo,...(record.relatedIds||[])].filter(Boolean);
  if(references.length){const related=el('div','related-records');related.append(el('strong','','Connected records'),sourceButtons(references));source.append(related);}
  recordUI.onOpen(record);
  updateRecordSave(record);
  openDialog($('#record-dialog'));
  $('#record-dialog').scrollTop=0;
}
function updateRecordSave(record) {
  $('#record-save').classList.toggle('selected',record.saved);
  $('#record-save').setAttribute('aria-pressed',String(record.saved));
  $('#record-save').setAttribute('aria-label',record.saved?'Unsave record':'Save record');
}
async function toggleSaved(id) {
  const records = state.records.map(record => record.id === id ? {...record,saved:!record.saved} : record);
  await commit({...state,records});
  if (activeRecordId === id) updateRecordSave(records.find(record => record.id === id));
}

function parseHTML(text) {
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const messageNodes = [...doc.querySelectorAll('.message.default')];
  if (!messageNodes.length) throw new Error('This HTML file has no exported Telegram messages. Choose messages.html.');
  const channel = {name:doc.querySelector('.page_header .name, .page_header .text')?.textContent.trim() || doc.querySelector('title')?.textContent.trim() || 'Telegram archive',type:'html_export'};
  const records = [];
  const getText = node => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    if (['SCRIPT','STYLE','IFRAME'].includes(node.tagName)) return '';
    if (node.tagName === 'BR') return '\n';
    const body = [...node.childNodes].map(getText).join('');
    const href = node.tagName === 'A' ? safeUrl(node.getAttribute('href')) : null;
    return href && !body.includes(href) ? `${body} (${href})` : body;
  };
  for (const node of messageNodes) {
    const bodyNode = node.querySelector('.body > .text') || node.querySelector('.text');
    const body = bodyNode ? getText(bodyNode).trim() : '';
    const rawDate = node.querySelector('.date')?.getAttribute('title') || '';
    const date = parseExportDate(rawDate);
    const attachments = [...node.querySelectorAll('a[href]')].filter(anchor => !bodyNode?.contains(anchor)).map(anchor => anchor.getAttribute('href')).filter(href => href && !href.startsWith('#') && !safeUrl(href) && !/^(?:javascript|data|tg):/i.test(href)).map(name => ({name,type:'file'}));
    if (!body && !attachments.length) continue;
    records.push(normalizeRecord({id:node.id.replace(/^message/,'') || undefined,text:body,date,attachments},channel));
  }
  return {channel,records};
}
async function importFiles(fileList) {
  if (importBusy || !fileList.length) return;
  const progress = $('#import-progress');
  const files = [...fileList];
  if (files.some(file => file.size > 50 * 1024 * 1024) || files.reduce((sum,file) => sum+file.size,0) > 100 * 1024 * 1024) { progress.textContent = 'Choose exports smaller than 50 MB per file and 100 MB in total. A text-only channel export is usually enough.'; progress.classList.add('error'); return; }
  importBusy = true; $('#import-file').disabled = true;
  progress.classList.remove('error'); progress.textContent = 'Reading and organizing your export…';
  try {
    if (!cloud.ready) throw new Error('Дождись загрузки записей из Cloudflare перед импортом.');
    let records = state.records;
    let channel = state.channel;
    let totalAdded = 0;
    let found = 0;
    let tracking={manualMeasurements:state.manualMeasurements||[],manualCheckups:state.manualCheckups||[],cadenceOverrides:state.cadenceOverrides||{},...mergeCareData(state,{},todayDate()),...mergeFinanceData(state,{}),...mergeTaskData(state,{})};
    for (const file of files) {
      if (!/\.(?:json|html?)$/i.test(file.name)) throw new Error('Choose a JSON or HTML export. If you have a ZIP, extract it first.');
      const text = (await file.text()).replace(/^\uFEFF/, '');
      let parsed;
      try { if(/\.json$/i.test(file.name)){const json=JSON.parse(text);parsed=parseTelegramJSON(json);if(json.schemaVersion===1)tracking={...mergeUserTracking(tracking,json,todayDate()),...mergeCareData(tracking,json,todayDate()),...mergeFinanceData(tracking,json),...mergeTaskData(tracking,json)};}else parsed=parseHTML(text); }
      catch(error) { throw new Error(`${file.name}: ${error instanceof SyntaxError ? 'This is not valid JSON. Choose result.json from your export.' : error.message}`); }
      parsed.records=parsed.records.map(record=>{
        const existing=state.records.find(item=>item.messageId===record.messageId && item.channelName===record.channelName && normalize(item.text)===normalize(record.text) && item.date?.slice(0,10)===record.date?.slice(0,10));
        return existing ? {...record,id:existing.id} : record;
      });
      found += parsed.records.length;
      const merged = mergeRecords(records,parsed.records);
      if (!records.length && parsed.channel) channel = {...channel,...parsed.channel};
      records = merged.records; totalAdded += merged.added;
    }
    if (!found) throw new Error('This export has no text messages or attachment references to import.');
    await commit({...state,...tracking,channel,records,importedAt:new Date().toISOString()});
    progress.textContent = totalAdded ? `${countLabel(totalAdded)} added. Your collection is ready to browse.` : 'These records are already in your library. Your saved notes have been kept.';
    if (totalAdded) notify(`${countLabel(totalAdded)} added to your library.`);
  } catch(error) { progress.textContent = error.message; progress.classList.add('error'); }
  finally { importBusy = false; $('#import-file').disabled = false; $('#import-file').value = ''; }
}

const mobileNavigation=window.matchMedia('(max-width:700px)');
function syncNavigation(){
  const mobile=mobileNavigation.matches,open=$('#sidebar').classList.contains('open');
  $('#sidebar').inert=mobile&&!open;$('.workspace').inert=mobile&&open;
  if(mobile&&!open)$('#sidebar').setAttribute('aria-hidden','true');else $('#sidebar').removeAttribute('aria-hidden');
  $('#menu-scrim').hidden=!mobile||!open;$('#menu-button').setAttribute('aria-expanded',String(mobile&&open));
}
function closeMenu(restoreFocus=false){const wasOpen=$('#sidebar').classList.contains('open');$('#sidebar').classList.remove('open');syncNavigation();if(restoreFocus&&wasOpen&&mobileNavigation.matches)$('#menu-button').focus();}
function navigate(){
  let requested=location.hash.slice(1);if(requested==='expenses')requested='finances';
  if(['timeline','documents','saved','topics'].includes(requested)){archiveMode=requested==='timeline'?'timeline':requested==='documents'?'documents':'list';archiveScope=requested==='saved'?'saved':'all';requested='library';}
  if(!Object.hasOwn(viewTitles,requested)){if(requested==='main')return;requested='overview';}
  view=requested;pageLimit=60;if(view!=='library')activeTopic='all';renderCollection();const menuWasOpen=$('#sidebar').classList.contains('open');closeMenu();if(menuWasOpen&&mobileNavigation.matches)$('#main').focus({preventScroll:true});window.scrollTo({top:0});
}
mobileNavigation.addEventListener('change',()=>{if(!mobileNavigation.matches)$('#sidebar').classList.remove('open');syncNavigation();});syncNavigation();
document.querySelectorAll('[data-settings]').forEach(button=>button.addEventListener('click',()=>{closeMenu(true);openDialog($('#settings-dialog'));}));
document.querySelectorAll('[data-settings-route]').forEach(link=>link.addEventListener('click',()=>$('#settings-dialog').close()));
document.querySelectorAll('[data-import]').forEach(button=>button.addEventListener('click',()=>{$('#settings-dialog').close();openImport();}));
document.querySelectorAll('[data-about]').forEach(button=>button.addEventListener('click',()=>{$('#settings-dialog').close();openArchiveInfo();}));
document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click',() => button.closest('dialog').close()));
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.addEventListener('close',() => { lastDialogFocus?.focus(); });
  dialog.addEventListener('click',event => { if (event.target !== dialog) return; const box = dialog.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close(); });
});
$('#menu-button').addEventListener('click',()=>{$('#sidebar').classList.add('open');syncNavigation();$('#sidebar .nav-item').focus();});
$('.main-nav').addEventListener('click',event=>{const link=event.target.closest('a');if(link&&link.getAttribute('href')===location.hash)closeMenu(true);});
$('#close-navigation').addEventListener('click',()=>closeMenu(true));
$('#menu-scrim').addEventListener('click',()=>closeMenu(true));
window.addEventListener('hashchange',navigate);
$('#search').addEventListener('input',() => { pageLimit = 60; renderCollection(); });
$('#sort').addEventListener('change',() => { pageLimit = 60; renderCollection(); });
for(const mode of ['list','timeline','documents'])$('#archive-'+mode).addEventListener('click',()=>{archiveMode=mode;view='library';pageLimit=60;renderCollection();});
$('#topic-filter').addEventListener('change',event=>{activeTopic=event.target.value;pageLimit=60;renderCollection();});
$('#record-scope').addEventListener('change',event=>{archiveScope=event.target.value;pageLimit=60;renderCollection();});
document.addEventListener('keydown',event => {
  if(event.key==='Escape')closeMenu(true);
  if(event.key==='Tab'&&mobileNavigation.matches&&$('#sidebar').classList.contains('open')){const controls=[...$('#sidebar').querySelectorAll('a[href],button:not([disabled])')],first=controls[0],last=controls.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
  if (event.key === '/' && !['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName) && !document.querySelector('dialog[open]')) { event.preventDefault();if(view==='tasks'){document.querySelector('.tasks-page [name="query"]')?.focus();return;}if(view==='finances'){document.querySelector('[name="expenseText"]')?.focus();return;} if(['topics','overview'].includes(view)) {location.hash='library';view='library';renderCollection();} $('#search').focus(); }
});
$('#import-file').addEventListener('change',event => importFiles(event.target.files));
for (const event of ['dragenter','dragover']) $('#dropzone').addEventListener(event,e => { e.preventDefault(); $('#dropzone').classList.add('dragging'); });
for (const event of ['dragleave','drop']) $('#dropzone').addEventListener(event,e => { e.preventDefault(); $('#dropzone').classList.remove('dragging'); });
$('#dropzone').addEventListener('drop',event => importFiles(event.dataTransfer.files));
$('#backup-button').addEventListener('click',() => {
  if (!state.records.length) return;
  const blob = new Blob([JSON.stringify({...state,exportedAt:new Date().toISOString()},null,2)],{type:'application/json'});
  const url = URL.createObjectURL(blob); const anchor = el('a'); anchor.href = url; anchor.download = `health-records-backup-${new Date().toISOString().slice(0,10)}.json`; document.body.append(anchor); anchor.click(); anchor.remove(); setTimeout(() => URL.revokeObjectURL(url),1000);
  notify('Backup downloaded. Keep it somewhere safe.');
});
$('#record-save').addEventListener('click',async () => { const button = $('#record-save'); button.disabled = true; try { await toggleSaved(activeRecordId); } catch(error) { notify(error.message); } finally { button.disabled = false; } });

async function initialize() {
  const translations={};
  for(const spec of [...METRIC_SPECS,...CHECKUP_SPECS])translations[spec.name]=spec.nameRu;
  languageController=configureLanguage({translationsRu:translations},()=>render());
  try {
    let snapshot;
    if(cloud.available)snapshot=await cloud.load();
    else{
      snapshot=window.HEALTH_ARCHIVE;
      if(!snapshot){const response=await fetch('./data.json',{cache:'no-cache'});if(!response.ok)throw new Error('Для просмотра записей открой опубликованный сайт.');snapshot=await response.json();}
      $('#cloud-status').textContent='Local preview. Open the published website to save to Cloudflare.';
    }
    const seed = parseTelegramJSON(snapshot);
    state = {...state,...snapshot,channel:seed.channel,records:seed.records};
    if(cloud.available){
    const remote=state;const originalSeed=state;let next=state,legacy;
    // Read an old browser-only version once; never write medical data back there.
    try{const databases=await indexedDB.databases();if(databases.some(item=>item.name==='health-records-library')){database=await openDatabase();legacy=await readState();}}
    catch{}
    if(legacy?.schemaVersion===1&&Array.isArray(legacy.records))next=mergeLegacyArchive(next,legacy,todayDate(),originalSeed);
    next=await cloud.migrateImages(next);
    if(JSON.stringify(next)!==JSON.stringify(remote))await cloud.save(next);
    state=next;
    if(legacy){await new Promise((resolve,reject)=>{const transaction=database.transaction('library','readwrite');transaction.objectStore('library').delete('state');transaction.oncomplete=resolve;transaction.onerror=()=>reject(transaction.error);});database.close();database=undefined;}
    }
  }catch(error){const status=$('#cloud-status');if(status)status.textContent=error.message;notify(error.message);}
  languageController.register(state.translationsRu||{});
  navigate(); render();languageController.apply();
}
configureIntake({getState:()=>state,commit,uploadImages:async images=>(await cloud.migrateImages({records:[{attachments:images}]})).records[0].attachments,openDialog,notify,getLanguage,todayDate,onSaved:id=>{activeTopic='all';$('#search').value='';location.hash='library';openRecord(id);}});
initialize();
