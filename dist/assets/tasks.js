import {activeRecords,archiveProjection,recordReferences} from './records.js';
import {CARE_ITEMS,careDateValid,careInterval,careLastDone,careNextTasks,addCareInterval,validateCareInterval,validateCareEvent} from './care.js';
import {CHECKUP_SPECS} from './tracking.js';

export const TASK_PRIORITIES=['high','normal','low'];
const taskFail=code=>{throw Error(code);};
const taskText=(value,max,required=false)=>{if(typeof value!=='string'||value.length>max||required&&!value.trim())taskFail('task_invalid');return value.trim();};
const taskStamp=value=>{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(value)||!Number.isFinite(Date.parse(value)))taskFail('task_invalid');return value;};
const taskID=value=>{if(typeof value!=='string'||! /^[A-Za-z0-9:_-]{1,180}$/.test(value))taskFail('task_invalid');return value;};
const taskKey=value=>String(value||'').toLocaleLowerCase().replaceAll('ё','е').replace(/https?:\/\/\S+/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function taskHash(value){let a=2166136261,b=5381;for(const char of String(value)){a=Math.imul(a^char.codePointAt(0),16777619);b=Math.imul(b,33)^char.codePointAt(0);}return (a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');}
const taskOptionalDate=value=>{if(value===null||value===undefined||value==='')return null;if(!careDateValid(value))taskFail('task_date');return value;};
const taskEventSnapshot=value=>{try{return validateCareEvent(value,'2199-12-31');}catch{taskFail('task_invalid');}};
export function normalizeTaskTracker(input){
 if(input===undefined)return {version:1,items:[]};
 if(!input||input.version!==1||!Array.isArray(input.items)||input.items.length>1500)taskFail('task_invalid');
 const items=input.items.map(item=>{
  if(!item||!['manual','record','care','visit'].includes(item.sourceKind)||!['todo','done','dismissed'].includes(item.status)||!TASK_PRIORITIES.includes(item.priority)||!Array.isArray(item.sourceIds)||item.sourceIds.length>30||item.accepted!==undefined&&typeof item.accepted!=='boolean'||item.deadlineOverride!==undefined&&typeof item.deadlineOverride!=='boolean')taskFail('task_invalid');
  const result={id:taskID(item.id),title:taskText(item.title,180,true),notes:taskText(item.notes||'',2000),dueDate:taskOptionalDate(item.dueDate),priority:item.priority,status:item.status,sourceKind:item.sourceKind,sourceIds:[...new Set(item.sourceIds.map(value=>taskText(value,200,true)))],sourceText:taskText(item.sourceText||'',4000),sourceDueDate:taskOptionalDate(item.sourceDueDate),deadlineOverride:item.deadlineOverride===true||item.deadlineOverride===undefined&&(item.dueDate||null)!==(item.sourceDueDate||null),recurrence:item.recurrence?validateCareInterval(item.recurrence):null,accepted:item.accepted===true,createdAt:taskStamp(item.createdAt),updatedAt:taskStamp(item.updatedAt)};
  for(const key of ['careItem','careEventId','cycleAnchor','visitId','checkupId','seriesId','parentId','nextTaskId'])if(item[key])result[key]=taskText(item[key],200,true);
  if(result.careItem&&!CARE_ITEMS.some(spec=>spec.id===result.careItem)||result.sourceKind==='care'&&!result.careItem||result.checkupId&&!CHECKUP_SPECS.some(spec=>spec.id===result.checkupId))taskFail('task_invalid');
  if(item.completedOn)result.completedOn=taskOptionalDate(item.completedOn);if(item.completedAt)result.completedAt=taskStamp(item.completedAt);
  if(result.status==='done'&&(!result.completedOn||!result.completedAt))taskFail('task_invalid');
  if(item.completionEffect){const effect=item.completionEffect;if(result.sourceKind!=='care'||typeof effect.created!=='boolean'||!effect.after||effect.created===Boolean(effect.before))taskFail('task_invalid');result.completionEffect={created:effect.created,after:taskEventSnapshot(effect.after),...(effect.before?{before:taskEventSnapshot(effect.before)}:{})};const saved=result.completionEffect;if(saved.after.item!==result.careItem||saved.after.status!=='done'||saved.before&&(saved.before.id!==saved.after.id||saved.before.item!==result.careItem||saved.before.status!=='planned')||result.status==='done'&&saved.after.date!==result.completedOn)taskFail('task_invalid');}
  if(item.completionUndone===true){if(!result.completionEffect||result.status==='done')taskFail('task_invalid');result.completionUndone=true;}
  if(item.dismissReason)result.dismissReason=taskText(item.dismissReason,80);
  return result;
 });
 if(new Set(items.map(item=>item.id)).size!==items.length)taskFail('task_invalid');return {version:1,items};
}
export const getTaskTracker=state=>normalizeTaskTracker(state.taskTracker);
const taskPut=(state,item)=>{const tracker=getTaskTracker(state);return {...state,taskTracker:normalizeTaskTracker({...tracker,items:[...tracker.items.filter(value=>value.id!==item.id),item]})};};
function taskBase(fields,anchor){const createdAt=(careDateValid(anchor)?anchor:'2000-01-01')+'T12:00:00.000Z';return {title:'',notes:'',dueDate:null,sourceDueDate:null,priority:'normal',status:'todo',sourceIds:[],sourceText:'',recurrence:null,accepted:false,createdAt,updatedAt:createdAt,...fields};}
function taskAbsoluteDates(text,anchor){
 const result=[],year=careDateValid(anchor)?anchor.slice(0,4):null,add=(match,date)=>{if(careDateValid(date))result.push({date,index:match.index,end:match.index+match[0].length});};
 for(const match of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g))add(match,match[0]);
 for(const match of text.matchAll(/\b(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})(?!\d)/g))add(match,(match[3].length===2?'20':'')+match[3]+'-'+match[2].padStart(2,'0')+'-'+match[1].padStart(2,'0'));
 const months=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
 for(const match of text.matchAll(new RegExp('(?<!\\d)(\\d{1,2})\\s+('+months.join('|')+')(?:\\s+(\\d{4}))?','giu')))if(match[3]||year)add(match,(match[3]||year)+'-'+String(months.indexOf(match[2].toLocaleLowerCase())+1).padStart(2,'0')+'-'+match[1].padStart(2,'0'));
 const english=['january','february','march','april','may','june','july','august','september','october','november','december'];
 for(const match of text.matchAll(new RegExp('\\b(\\d{1,2})\\s+('+english.join('|')+')(?:\\s+(\\d{4}))?','giu')))if(match[3]||year)add(match,(match[3]||year)+'-'+String(english.indexOf(match[2].toLocaleLowerCase())+1).padStart(2,'0')+'-'+match[1].padStart(2,'0'));
 return result.sort((a,b)=>a.index-b.index);
}
export function taskPlanDate(text,anchor){
 const raw=String(text),absolute=taskAbsoluteDates(raw,anchor),words={один:1,одна:1,одну:1,одной:1,два:2,две:2,трех:3,три:3,четыре:4,пять:5,шесть:6,one:1,two:2,three:3,four:4,six:6,a:1,an:1};
 const relative=raw.match(/(?:через|спустя|\bin\b|\bafter\b)\s*(\d{1,3}|один|одна|одну|одной|два|две|три|четыре|пять|шесть|one|two|three|four|six|an?|)\s*(дн(?:я|ей|ь)?|недел[юьиь]|месяц(?:а|ев)?|год(?:а)?|лет|days?|weeks?|months?|years?)/iu)||raw.match(/\b(\d{1,3}|one|two|three|four|six)\s*(days?|weeks?|months?|years?)\s+after\b/iu);
 const attributed=item=>/(?:from\s+(?:an?\s+)?(?:appointment|visit)\s+(?:on\s+)?|recorded\s+(?:in|on).*|по\s+конспекту.*|при[её]ма\s+от)\s*$/iu.test(raw.slice(Math.max(0,item.index-85),item.index));
 const deadline=absolute.find(item=>!attributed(item)&&/(?:\bby|\bbefore|\bon|до|к|на)\s*$/iu.test(raw.slice(Math.max(0,item.index-12),item.index)));
 if(deadline)return {date:deadline.date,basis:'explicit'};
 if(relative){const amount=Number(relative[1])||words[taskKey(relative[1])]||1,unit=relative[2],interval={amount:amount*(/недел|week/iu.test(unit)?7:1),unit:/дн|day|недел|week/iu.test(unit)?'days':/месяц|month/iu.test(unit)?'months':'years'},after=absolute.find(item=>/(?:после|от|after|from)\s*(?:(?:при[её]ма|визита|appointment|visit)\s*)?$/iu.test(raw.slice(Math.max(0,item.index-35),item.index))),base=after?.date||anchor;
  if(careDateValid(base)){try{return {date:addCareInterval(base,interval),basis:'relative'};}catch{return {date:null,basis:'unknown'};}}return {date:null,basis:'unknown'};
 }
 const planDates=absolute.filter(item=>!attributed(item)&&!/(?:от|после|after|from|appointment|visit)\s*$/iu.test(raw.slice(Math.max(0,item.index-65),item.index)));
 if(planDates.length===1)return {date:planDates[0].date,basis:'explicit'};
 return {date:null,basis:'unknown'};
}
const TASK_ACTION=/(?:повторн[а-я]*\s+(?:при[её]м|встреч|консультац|контрол)|контроль|контролировать|пересдать|сдать|проверить|проверка|пройти|обследован|записаться|запланир|планируется|нужно|необходимо|надо|следующ[а-я]*\s+(?:визит|при[её]м|доза|анализ)|отписаться|обратная связь|написать|связаться|созвониться|вести\s+дневник|follow[ -]?up|repeat|recheck|schedule|book\s|need to|plan to|feedback|contact|check\s|test\s|keep a diary)/iu;
const TASK_NOT_PLAN=/(?:не\s+(?:нужно|надо|требуется|рекоменд|планир)|не\s+(?:сдавать|делать|проходить)|без\s+необходимости|not\s+(?:needed|required|recommended|planned)|no\s+(?:need|further)|отмен[её]н|cancelled|canceled)/iu;
const taskLines=text=>String(text||'').split(/\n+|;\s*/u).map(line=>line.replace(/^\s*(?:[-*•]\s*|\d+[.)]\s*)/u,'').trim()).filter(Boolean);
function taskCleanPlan(text){
 return String(text).replace(/^\s*\[[^\]\n]{5,45}\]\s*[^:\n]{1,100}:\s*/u,'').replace(/^[#*\s]+/u,'').replace(/[*_`]/g,'').replace(/\s+/g,' ').trim();
}
function taskIntent(text){
 const value=taskCleanPlan(text);
 if(/(?:написать|отписаться|связаться|обратная связь|feedback|contact|report back)/iu.test(value))return 'contact';
 if(/(?:повторн[а-я]*\s+(?:при[её]м|встреч|консультац)|контрольн[а-я]*\s+осмотр|follow[ -]?up|repeat appointment)/iu.test(value))return 'followup';
 return '';
}
export function taskPlanTitle(text,context=''){
 const value=taskCleanPlan(text),ru=/[а-яё]/iu.test(value),intent=taskIntent(value);
 const specialties=[[/дерматолог/iu,'дерматолога','dermatologist'],[/гинеколог/iu,'гинеколога','gynecologist'],[/психиатр/iu,'психиатра','psychiatrist'],[/невролог/iu,'невролога','neurologist'],[/реабилитолог/iu,'реабилитолога','rehabilitation specialist'],[/стоматолог/iu,'стоматолога','dentist']];
 const specialist=specialties.find(([pattern])=>pattern.test(value+' '+context));
 if(intent==='followup')return ru?'Повторный приём'+(specialist?' у '+specialist[1]:''):'Follow-up'+(specialist?' with '+specialist[2]:' appointment');
 if(intent==='contact')return (ru?'Написать '+(specialist?specialist[1].replace(/а$/u,'у'):'врачу'):'Contact '+(specialist?specialist[2]:'the clinician'))+(/whatsapp|вотсап|ватсап/iu.test(value)?(ru?' в WhatsApp':' on WhatsApp'):'');
 const concise=value.replace(/\s*[—–]\s*(?:индивидуальн|по конспекту|выполнение|это |not |this ).*$/iu,'').split(/(?<=[.!?])\s+/u)[0];
 return concise.length<=110?concise:concise.slice(0,107).replace(/\s+\S*$/u,'')+'…';
}
function taskDeduplicate(items,stored){
 const saved=new Set(stored.map(item=>item.id)),groups=[];
 const specialist=text=>(String(text).match(/дерматолог|гинеколог|психиатр|невролог|реабилитолог|стоматолог|dermatologist|gynecologist|psychiatrist|neurologist|dentist/iu)||[])[0]?.toLocaleLowerCase();
 const purpose=text=>/результат.{0,25}(?:анализ|тест)|test results/iu.test(text)?'results':/эффективност|состояни|самочувств|динамик|feedback/iu.test(text)?'progress':'';
 const same=(a,b,intent)=>{
  if(a.sourceKind!=='record'||(a.sourceDueDate||a.dueDate)!==(b.sourceDueDate||b.dueDate)||taskIntent(a.sourceText)!==intent||!a.sourceIds.some(id=>b.sourceIds.includes(id)))return false;
  const x=specialist(a.sourceText),y=specialist(b.sourceText);if(x&&y&&x!==y)return false;
  if(/если|\bif\b|unless/iu.test(a.sourceText)!==/если|\bif\b|unless/iu.test(b.sourceText))return false;
  const p=purpose(a.sourceText),q=purpose(b.sourceText);return intent!=='contact'||!p||!q||p===q;
 };
 for(const item of items){
  const intent=item.sourceKind==='record'?taskIntent(item.sourceText):'';
  const candidates=intent&&item.dueDate?groups.filter(values=>values.every(other=>same(other,item,intent))):[];
  const group=candidates.length===1?candidates[0]:null;
  if(group)group.push(item);else groups.push([item]);
 }
 return groups.map(values=>{
  // A saved completion, dismissal or edit wins over a freshly derived copy.
  // Old task IDs remain in storage, so backups and undo retain their history.
  values.sort((a,b)=>Number(saved.has(b.id))-Number(saved.has(a.id))||Number(b.status==='done')-Number(a.status==='done')||(b.updatedAt||'').localeCompare(a.updatedAt||''));
  const chosen=values[0];return {...chosen,sourceIds:[...new Set(values.flatMap(item=>item.sourceIds))],relatedTaskIds:values.slice(1).map(item=>item.id)};
 });
}
function taskRecordPlans(state,today){
 const result=[],records=activeRecords(state),byReference=new Map(records.flatMap(record=>recordReferences(record).map(id=>[id,record])));
 const add=(text,sourceIds,anchor,{structured=false,curated=false,posted=false,titlePrefix='',context=''}={})=>{
  const evidence=String(text).trim();if(evidence.length<8||evidence.length>4000||TASK_NOT_PLAN.test(evidence)||!curated&&!TASK_ACTION.test(evidence))return;
  if(!curated&&(/^\s*#/u.test(evidence)||!/(?:повторн|контрол|сдать|пересдать|пройти|проверить|записаться|назнач|запланир|отписаться|написать|связаться|обратная связь|вести\s+дневник|follow[ -]?up|repeat|recheck|schedule|feedback|contact|test\s|keep a diary)/iu.test(evidence)))return;
  if(!structured&&!curated&&taskIntent(evidence)==='followup'&&!/(?:через|спустя|следующ|нужно|надо|необходимо|назнач|план|\d[./]|\bin\b|\bafter\b|\bon\b|\bnext\b)/iu.test(evidence))return;
  // Generic habits, prohibitions, measurements and medication doses are not
  // silently converted into ongoing treatment schedules.
  if(!curated&&/^(?:избегать|не\s|осторожно|модификация|контроль эмоциональн|каждый день\s*:?$|через день\s*\d|дата рождения|date of birth)/iu.test(evidence))return;
  if(!curated&&!structured&&!/(?:через|спустя|план|рекоменд|нужно|необходимо|надо|следующ|назнач|сдать|пересдать|пройти|проверить|записаться|отписаться|написать|связаться|повторн[а-я]*\s+(?:при[её]м|встреч|консультац)|follow[ -]?up|repeat|recheck|next\s|need to|schedule|feedback|contact|keep a diary)/iu.test(evidence))return;
  const inferred=taskPlanDate(evidence,anchor),conditional=/(?:если|при\s+условии|if\s|unless|при\s+отсутствии)/iu.test(evidence),date=inferred.date;
  const actionKey=/(?:whatsapp|вотсап|ватсап|обратная связь)/iu.test(evidence)&&/(?:feedback|эффективност|отписаться|обратная связь)/iu.test(evidence)?'feedback-whatsapp':taskKey(evidence);
  const id='record-task:'+taskHash(actionKey+'|'+(date||anchor||'undated'));
  const existing=result.find(item=>item.id===id);if(existing){existing.sourceIds=[...new Set([...existing.sourceIds,...sourceIds])];return;}
  result.push(taskBase({id,title:taskPlanTitle(titlePrefix+evidence,context),sourceKind:'record',sourceIds,sourceText:evidence,dueDate:date,sourceDueDate:date,needsReview:!date||date<today||conditional||posted&&inferred.basis==='relative',reviewReason:conditional?'conditional':!date?'no-date':posted&&inferred.basis==='relative'?'posting-date':date<today?'past-plan':'',dateBasis:inferred.basis},anchor));
 };
 for(const record of records){
  const anchor=record.eventDate||record.clinical?.date||record.date?.slice(0,10),structured=(record.clinical?.recommendations||[]).flatMap(taskLines),sourceIds=[record.id];
  const context=record.title+' '+(record.clinical?.specialty||'');
  for(const line of structured)add(line,sourceIds,anchor,{structured:true,posted:!record.eventDate&&!record.clinical?.date,context});
  for(const line of [...taskLines(record.notes),...taskLines(record.text)]){if(structured.some(value=>taskKey(value).includes(taskKey(line))))continue;add(line,sourceIds,anchor,{posted:!record.eventDate&&!record.clinical?.date,context});}
 }
 const archive=archiveProjection(state);
 for(const [id,plan]of Object.entries(archive.checkupPlans||{})){
  const text=plan.doctorPlanRu||plan.doctorPlan;if(!text)continue;const sources=(plan.planSourceIds||[]).map(String).map(id=>byReference.get(id)).filter(Boolean);if((plan.planSourceIds||[]).length&&!sources.length)continue;
  const spec=CHECKUP_SPECS.find(item=>item.id===id),anchor=sources[0]?.eventDate||sources[0]?.clinical?.date||sources[0]?.date?.slice(0,10);add(text,[...new Set(sources.map(record=>record.id))],anchor,{curated:true,titlePrefix:spec?(spec.nameRu||spec.name)+': ':''});
 }
 return result;
}
function taskCarePlans(state,today){
 const entries=careNextTasks(state),result=[];
 const preference=spec=>{const saved=getTaskTracker(state).items.filter(item=>item.sourceKind==='care'&&item.careItem===spec.id).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0];return saved?{title:saved.title,notes:saved.notes,priority:saved.priority}:{};};
 for(const plan of entries){const spec=CARE_ITEMS.find(item=>item.id===plan.item),last=careLastDone(state,spec.id),anchor=last?.id||'unknown',id=plan.projected?'care-task:'+taskHash(spec.id+'|'+anchor):'care-task:'+taskHash('plan|'+plan.id);
  result.push(taskBase({id,title:(spec.kind==='hygiene'?'Заменить: ':'Прививка: ')+spec.nameRu,...preference(spec),sourceKind:'care',sourceIds:plan.sourceId?[String(plan.sourceId)]:[],sourceText:plan.note||'',dueDate:plan.date,sourceDueDate:plan.date,careItem:spec.id,...(!plan.projected?{careEventId:plan.id}:{}),cycleAnchor:anchor,recurrence:careInterval(state,spec.id).value,needsReview:spec.kind==='vaccine'&&plan.date<today,reviewReason:spec.kind==='vaccine'&&plan.date<today?'past-plan':''},last?.date||today));
 }
 for(const spec of CARE_ITEMS.filter(item=>item.kind==='hygiene')){
  const last=careLastDone(state,spec.id),setting=careInterval(state,spec.id);if(result.some(item=>item.careItem===spec.id)||last||setting.custom&&!setting.value)continue;
  result.push(taskBase({id:'care-task:'+taskHash(spec.id+'|unknown'),title:'Заменить: '+spec.nameRu,sourceKind:'care',sourceIds:[],sourceText:'',careItem:spec.id,cycleAnchor:'unknown',recurrence:setting.value,needsReview:false,reviewReason:'unknown-replacement'},today));
 }
 return result;
}
function taskVisitPlans(state,today){
 const archive=archiveProjection(state),result=[];
 for(const entry of [...(archive.checkups||[]),...(archive.manualCheckups||[])])if(careDateValid(entry.nextDate)){
  const spec=CHECKUP_SPECS.find(item=>item.id===entry.checkup);if(!spec)continue;const visitId=String(entry.id||entry.checkup+'|'+entry.date),id='visit-task:'+taskHash(visitId+'|'+entry.nextDate);
  result.push(taskBase({id,title:spec.nameRu||spec.name,sourceKind:'visit',sourceIds:(entry.sourceIds||[]).map(String),sourceText:entry.note||'',dueDate:entry.nextDate,sourceDueDate:entry.nextDate,visitId,checkupId:spec.id,needsReview:entry.nextDate<today,reviewReason:entry.nextDate<today?'past-plan':''},entry.date));
 }return result;
}
export function trackerTasks(state,today){
 if(!careDateValid(today))taskFail('task_date');
 const carePlans=taskCarePlans(state,today),aliases=new Map(activeRecords(state).flatMap(record=>recordReferences(record).map(id=>[id,record.id])));
 const recordPlans=taskRecordPlans(state,today).filter(plan=>!/(?:привив|вакцин|доз[ауые]|vaccin|dose|booster|зубн.*щ[её]тк|toothbrush|мочал|loofah)/iu.test(plan.sourceText)||!carePlans.some(care=>care.dueDate===plan.dueDate&&care.sourceIds.some(id=>plan.sourceIds.includes(aliases.get(id)||id))));
 const generated=[...recordPlans,...carePlans,...taskVisitPlans(state,today)],current=new Map(generated.map(item=>[item.id,item])),stored=getTaskTracker(state).items,activeRefs=new Set(activeRecords(state).flatMap(recordReferences));
 for(const saved of stored){const source=current.get(saved.id),sourceGone=saved.sourceKind!=='manual'&&saved.sourceIds.length&&!saved.sourceIds.some(id=>activeRefs.has(id));if(sourceGone){current.delete(saved.id);continue;}
  // Completed cycles remain in history; old live care cycles are superseded by
  // the latest replacement in the shared calendar.
  if(!source&&saved.sourceKind==='care'&&saved.status==='todo')continue;
  const changed=!source&&['record','visit'].includes(saved.sourceKind)&&saved.status==='todo';
  const legacyTitle=source&&saved.sourceKind==='record'&&saved.title===saved.sourceText.slice(0,180);
  current.set(saved.id,{...source,...saved,...(legacyTitle?{title:source.title}:{}),...(source&&saved.status==='todo'?{dueDate:saved.deadlineOverride?saved.dueDate:source.dueDate,sourceDueDate:source.sourceDueDate}:{}),sourceIds:source?.sourceIds||saved.sourceIds,recurrence:saved.sourceKind==='care'?careInterval(state,saved.careItem).value:saved.recurrence,needsReview:saved.status==='todo'&&(changed||!saved.accepted&&Boolean(source?.needsReview)),reviewReason:changed?'source-changed':!saved.accepted?source?.reviewReason||'':''});
 }
 return taskDeduplicate([...current.values()],stored).sort((a,b)=>{const rank=item=>item.status!=='todo'?4:item.needsReview?3:item.dueDate&&item.dueDate<today?0:item.dueDate?1:2;return rank(a)-rank(b)||TASK_PRIORITIES.indexOf(a.priority)-TASK_PRIORITIES.indexOf(b.priority)||(a.dueDate||'9999').localeCompare(b.dueDate||'9999')||a.title.localeCompare(b.title);});
}
export function updateTrackerTask(state,id,input,today,now=new Date().toISOString()){
 const old=id?trackerTasks(state,today).find(item=>item.id===id):null;if(id&&!old)taskFail('task_missing');
 const title=taskText(input.title??old?.title??'',180,true),dueDate=taskOptionalDate(input.dueDate===undefined?old?.dueDate:input.dueDate),priority=input.priority||old?.priority||'normal';if(!TASK_PRIORITIES.includes(priority))taskFail('task_invalid');
 const recurrence=old?.sourceKind==='care'?old.recurrence:input.recurrence===undefined?old?.recurrence||null:input.recurrence?validateCareInterval(input.recurrence):null;
 const accepted=input.accepted===undefined?(input.dueDate!==undefined?true:old?.accepted||!old):input.accepted===true;
 const deadlineOverride=!old||old.sourceKind==='manual'?true:input.dueDate!==undefined?dueDate!==old.sourceDueDate:old.deadlineOverride===true;
 return taskPut(state,{...(old||taskBase({id:'task:'+crypto.randomUUID(),sourceKind:'manual'},today)),...(old?.reviewReason==='source-changed'&&input.accepted===true?{sourceKind:'manual'}:{}),title,notes:taskText(input.notes??old?.notes??'',2000),dueDate,deadlineOverride,priority,recurrence,accepted,updatedAt:now,...(!old?{createdAt:now}:{})});
}
export function completeTrackerTask(state,id,completedOn,today,now=new Date().toISOString()){
 if(!careDateValid(completedOn)||completedOn>today)taskFail('task_completion_date');const task=trackerTasks(state,today).find(item=>item.id===id);if(!task)taskFail('task_missing');if(task.status==='done')return state;if(task.status!=='todo')taskFail('task_missing');
 let next=state,completed={...task,status:'done',accepted:true,completedOn,completedAt:now,updatedAt:now};delete completed.completionUndone;
 if(task.sourceKind==='care'){
  const before=task.careEventId?(state.careEvents||[]).find(event=>event.id===task.careEventId):null;if(task.careEventId&&(!before||before.status!=='planned'))taskFail('task_care_changed');
  const {sourceId,...previous}=before||{},event=validateCareEvent({...previous,id:before?.id||'task-care:'+taskHash(task.id),item:task.careItem,status:'done',date:completedOn},today);
  next={...state,careEvents:[...(state.careEvents||[]).filter(value=>value.id!==event.id),event]};completed.completionEffect={created:!before,after:event,...(before?{before}: {})};
 }else if(task.recurrence){
  const date=addCareInterval(completedOn,task.recurrence);if(!date)taskFail('task_date');const nextId='repeat-task:'+taskHash(task.id+'|'+completedOn+'|'+date);completed.nextTaskId=nextId;
  const child=taskBase({...task,id:nextId,sourceKind:'manual',sourceIds:[],sourceText:'',sourceDueDate:null,status:'todo',dueDate:date,parentId:task.id,seriesId:task.seriesId||task.id,accepted:true,createdAt:now,updatedAt:now},completedOn);
  for(const key of ['completedOn','completedAt','completionEffect','nextTaskId','needsReview','reviewReason','dismissReason'])delete child[key];next=taskPut(next,child);
 }
 return taskPut(next,completed);
}
export function reopenTrackerTask(state,id,today,now=new Date().toISOString()){
 const task=trackerTasks(state,today).find(item=>item.id===id);if(!task||task.status!=='done')taskFail('task_missing');let next=state;
 if(task.completionEffect){const effect=task.completionEffect,current=(state.careEvents||[]).find(item=>item.id===effect.after.id);if(!current||JSON.stringify(taskEventSnapshot(current))!==JSON.stringify(taskEventSnapshot(effect.after)))taskFail('task_undo_conflict');next={...state,careEvents:[...(state.careEvents||[]).filter(item=>item.id!==effect.after.id),...(effect.before?[effect.before]:[])]};}
 if(task.nextTaskId){const child=getTaskTracker(state).items.find(item=>item.id===task.nextTaskId);if(child?.status==='done')taskFail('task_undo_conflict');if(child)next=taskPut(next,{...child,status:'dismissed',dismissReason:'completion-undone',updatedAt:now});}
 const reopened={...task,status:'todo',updatedAt:now,...(task.completionEffect?{completionUndone:true}:{})};for(const key of ['completedOn','completedAt','nextTaskId'])delete reopened[key];return taskPut(next,reopened);
}
export function dismissTrackerTask(state,id,today,restore=false,now=new Date().toISOString()){
 const task=trackerTasks(state,today).find(item=>item.id===id);if(!task||task.status==='done')taskFail('task_missing');const next={...task,status:restore?'todo':'dismissed',updatedAt:now};delete next.dismissReason;return taskPut(state,next);
}
export function mergeTaskData(current,incoming){
 if(current.taskTracker===undefined&&incoming.taskTracker===undefined)return {};const saved=normalizeTaskTracker(current.taskTracker),other=normalizeTaskTracker(incoming.taskTracker),items=new Map(other.items.map(item=>[item.id,item]));for(const item of saved.items)items.set(item.id,item);const taskTracker=normalizeTaskTracker({version:1,items:[...items.values()]}),undone=taskTracker.items.filter(item=>item.completionUndone);
 if(!undone.length)return {taskTracker};const events=new Map([...(incoming.careEvents||[]),...(current.careEvents||[])].map(item=>[item.id,item]));
 for(const item of undone){const effect=item.completionEffect,event=events.get(effect.after.id);if(event&&JSON.stringify(taskEventSnapshot(event))===JSON.stringify(effect.after)){events.delete(effect.after.id);if(effect.before)events.set(effect.before.id,effect.before);}}
 return {taskTracker,careEvents:[...events.values()]};
}
export function taskIdsPreserved(before,after){if(before===undefined)return true;if(after===undefined)return false;return before.items.every(item=>after.items.some(value=>value.id===item.id));}
