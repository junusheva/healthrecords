import {TOPICS,normalizeClinical} from './core.js';

export const RECORD_KINDS=['note','appointment','test','prescription','plan','procedure','document','reading'];
export const CLINICAL_LISTS=['findings','assessments','prescriptions','procedures','recommendations','uncertain'];
export function isTrashed(record){return typeof record?.deletedAt==='string'&&Number.isFinite(Date.parse(record.deletedAt));}
export function recordReferences(record){return [record.id,record.messageId].filter(value=>value!=null).map(String);}
export function activeRecords(state){return (state.records||[]).filter(record=>!isTrashed(record));}
export function visibleLinkedEntry(state,entry){
 const hidden=new Set((state.records||[]).filter(isTrashed).flatMap(recordReferences));
 if(entry.sourceId!=null&&hidden.has(String(entry.sourceId)))return null;
 if(entry.sourceIds?.length){const sourceIds=entry.sourceIds.filter(id=>!hidden.has(String(id)));return sourceIds.length?{...entry,sourceIds}:null;}
 return entry;
}
export function archiveProjection(state){
 const records=activeRecords(state),unavailable=new Set((state.records||[]).filter(record=>isTrashed(record)||record.contentEditedAt).flatMap(recordReferences));
 const narrativeVisible=item=>!(item.sourceIds||item.planSourceIds||[]).some(id=>unavailable.has(String(id)));
 const linked=items=>(items||[]).map(item=>visibleLinkedEntry(state,item)).filter(Boolean);
 const plans=Object.fromEntries(Object.entries(state.checkupPlans||{}).map(([id,plan])=>{
  if(narrativeVisible(plan))return [id,plan];
  const {doctorPlan,doctorPlanRu,planSourceIds,...rest}=plan;return [id,rest];
 }));
 return {...state,records,overview:(state.overview||[]).filter(narrativeVisible),treatments:(state.treatments||[]).filter(narrativeVisible),
  topicProfiles:Object.fromEntries(Object.entries(state.topicProfiles||{}).map(([id,items])=>[id,items.filter(narrativeVisible)])),
  labPanels:(state.labPanels||[]).map(panel=>({...panel,rows:linked(panel.rows)})).filter(panel=>panel.rows.length),checkupPlans:plans,
  measurements:linked(state.measurements),manualMeasurements:linked(state.manualMeasurements),checkups:linked(state.checkups),manualCheckups:linked(state.manualCheckups),careEvents:linked(state.careEvents)};
}
function timestamp(value){const date=new Date(value);if(!Number.isFinite(date.getTime()))throw Error('Enter a valid date.');return date.toISOString();}
function eventDate(value){
 if(value===''||value==null)return null;
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('Enter a valid date.');
 const date=new Date(value+'T12:00:00Z');if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)throw Error('Enter a valid date.');return value;
}
function textField(value,limit,label){if(typeof value!=='string'||value.length>limit)throw Error(label+' is too long.');return value;}
export function updateArchiveRecord(state,id,input,now=new Date().toISOString()){
 const original=state.records.find(record=>record.id===id);if(!original)throw Error('Record not found.');if(isTrashed(original))throw Error('Restore this record before editing.');
 const title=textField(input.title,160,'Title').trim();if(!title)throw Error('Enter a title.');
 if(!TOPICS.some(topic=>topic.id===input.topic))throw Error('Choose a topic.');
 if(!RECORD_KINDS.includes(input.kind)&&input.kind!==original.kind)throw Error('Choose a record type.');
 const date=eventDate(input.eventDate),text=textField(input.text,100000,'Record text'),notes=textField(input.notes,20000,'Notes');
 const raw=input.clinical||{},clinical={};
 for(const key of ['clinic','clinician','specialty','sourceKind'])if(raw[key]!=null&&String(raw[key]).trim())clinical[key]=textField(raw[key],200,'Clinical field');
 if(raw.date)clinical.date=eventDate(raw.date);
 for(const key of CLINICAL_LISTS){
  const values=typeof raw[key]==='string'?raw[key].split('\n').map(value=>value.trim()).filter(Boolean):raw[key]||[];
  if(!Array.isArray(values)||values.length>60||values.some(value=>typeof value!=='string'||value.length>4000))throw Error('Use up to 60 entries per field, one per line.');
  if(values.length)clinical[key]=values;
 }
 const comparable=value=>JSON.stringify(Object.fromEntries(Object.entries(normalizeClinical(value)).filter(([,entry])=>typeof entry==='string'?entry.trim():entry.length).sort(([a],[b])=>a.localeCompare(b))));
 const textChanged=text!==original.text,clinicalChanged=comparable(clinical)!==comparable(original.clinical||{}),editedAt=timestamp(now),changed=textChanged||date!==original.eventDate||clinicalChanged;
 const record={...original,title,topic:input.topic,kind:input.kind,eventDate:date,text,notes,clinical:normalizeClinical(clinical),editedAt,
  summary:textChanged?text.slice(0,240):clinicalChanged?(clinical.findings?.join(' ')||text).slice(0,240):original.summary,...(changed?{contentEditedAt:editedAt}:{})};
 return {...state,records:state.records.map(item=>item.id===id?record:item)};
}
export function trashArchiveRecord(state,id,now=new Date().toISOString()){
 if(!state.records.some(record=>record.id===id))throw Error('Record not found.');
 return {...state,records:state.records.map(record=>record.id===id&&!isTrashed(record)?{...record,deletedAt:timestamp(now)}:record)};
}
export function restoreArchiveRecord(state,id){
 if(!state.records.some(record=>record.id===id))throw Error('Record not found.');
 return {...state,records:state.records.map(record=>{if(record.id!==id)return record;const {deletedAt,...rest}=record;return rest;})};
}
