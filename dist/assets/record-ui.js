import {TOPICS} from './core.js';
import {translateUI} from './i18n.js';
import {RECORD_KINDS,CLINICAL_LISTS,isTrashed,updateArchiveRecord,trashArchiveRecord,restoreArchiveRecord} from './records.js';

export function configureRecordUI({getState,commit,notify,openDialog,openRecord,getLanguage}){
 const node=(tag,css,text)=>{const value=document.createElement(tag);if(css)value.className=css;if(text!==undefined)value.textContent=text;return value;};
 const t=(ru,en)=>getLanguage()==='ru'?ru:en;
 const form=document.getElementById('record-edit'),dialog=document.getElementById('record-dialog');
 const actions=node('div','record-actions');document.getElementById('record-title').after(actions);
 let activeId=null,busy=false,fields={};
 const button=(label,callback,css='button button-secondary')=>{const value=node('button',css,label);value.type='button';value.addEventListener('click',callback);return value;};
 const status=node('p','record-action-status');status.setAttribute('role','status');actions.after(status);
 const kindNames={note:['Заметка','Note'],appointment:['Приём','Appointment'],test:['Анализ','Test'],prescription:['Назначение','Prescription'],plan:['План','Plan'],procedure:['Процедура','Procedure'],document:['Документ','Document'],reading:['Материал','Reading']};
 function field(parent,label,key,value='',type='text',rows=3){
  const wrap=node('label','record-field',label),input=node(type==='textarea'?'textarea':'input');input.id='edit-'+key;
  if(type==='textarea')input.rows=rows;else input.type=type;input.value=value??'';wrap.append(input);parent.append(wrap);fields[key]=input;return input;
 }
 function select(parent,label,key,options,value){const wrap=node('label','record-field',label),input=node('select');input.id='edit-'+key;for(const [id,name]of options){const option=node('option','',name);option.value=id;input.append(option);}input.value=value;wrap.append(input);parent.append(wrap);fields[key]=input;return input;}
 function buildEditor(record){
  fields={};form.replaceChildren(node('h3','',t('Редактировать запись','Edit record')));const grid=node('div','record-fields');form.append(grid);
  const title=field(grid,t('Название','Title'),'title',record.title);title.required=true;title.maxLength=160;
  field(grid,t('Дата события','Event date'),'date',record.eventDate||'','date');
  select(grid,t('Направление','Topic'),'topic',TOPICS.map(topic=>[topic.id,translateUI(topic.name)]),record.topic);
  const kinds=RECORD_KINDS.includes(record.kind)?RECORD_KINDS:[...RECORD_KINDS,record.kind];select(grid,t('Тип записи','Record type'),'kind',kinds.map(kind=>[kind,kindNames[kind]?t(...kindNames[kind]):kind]),record.kind);
  field(form,t('Текст записи','Record text'),'text',record.text,'textarea',8).maxLength=100000;
  field(form,t('Твои заметки','Your notes'),'notes',record.notes,'textarea',3).maxLength=20000;
  const extracted=node('details','record-clinical-editor');extracted.open=true;extracted.append(node('summary','',t('Извлечённые данные','Extracted information')),node('p','archive-note',t('Можно исправить распознанный текст. Каждый отдельный пункт — с новой строки.','Correct extracted information. Put each entry on a separate line.')));form.append(extracted);
  const meta=node('div','record-fields');extracted.append(meta);const clinical=record.clinical||{};
  field(meta,t('Клиника','Clinic'),'clinic',clinical.clinic||'').maxLength=200;field(meta,t('Специалист','Clinician'),'clinician',clinical.clinician||'').maxLength=200;field(meta,t('Специальность','Specialty'),'specialty',clinical.specialty||'').maxLength=200;field(meta,t('Дата в документе','Document date'),'clinical-date',clinical.date||'','date');
  const labels={findings:['Осмотр и симптомы','Symptoms and findings'],assessments:['Заключение в источнике','Assessment in the source'],prescriptions:['Назначенные препараты','Prescriptions'],procedures:['Проведённые процедуры','Completed procedures'],recommendations:['Рекомендации','Recommendations'],uncertain:['Что нужно уточнить','Needs checking']};
  for(const key of CLINICAL_LISTS)field(extracted,t(...labels[key]),'clinical-'+key,(clinical[key]||[]).join('\n'),'textarea',4);
  const controls=node('div','form-actions'),message=node('span');message.id='notes-status';message.setAttribute('role','status');
  controls.append(message,button(t('Отмена','Cancel'),()=>{form.hidden=true;onOpen(getState().records.find(item=>item.id===activeId));}),node('button','button button-primary',t('Сохранить изменения','Save changes')));controls.lastChild.type='submit';form.append(controls);
 }
 function edit(){const record=getState().records.find(item=>item.id===activeId);if(busy||!record||isTrashed(record))return;buildEditor(record);form.hidden=false;actions.querySelector('[data-edit-record]').hidden=true;fields.title.focus();form.scrollIntoView({block:'start',behavior:'smooth'});}
 async function restore(id,target){if(busy)return;busy=true;target.disabled=true;try{await commit(restoreArchiveRecord(getState(),id));if(dialog.open&&id===activeId)openRecord(id);notify(t('Запись восстановлена.','Record restored.'));}catch(error){target.disabled=false;notify(error.message);}finally{busy=false;}}
 function confirmDelete(){
  const record=getState().records.find(item=>item.id===activeId);if(!record||busy)return;
  const confirm=node('dialog','modal record-delete-modal'),heading=node('h2','',t('Удалить запись?','Delete record?')),copy=node('p','',t('Запись исчезнет из архива, поиска и связанной истории. Текст и вложения останутся в корзине — запись можно восстановить.','The record will leave the archive, search, and linked history. Its text and attachments stay in Trash and can be restored.'));
  heading.id='delete-record-title';confirm.setAttribute('aria-labelledby',heading.id);
  const message=node('p','entry-status');message.setAttribute('role','status');const controls=node('div','form-actions'),cancel=button(t('Отмена','Cancel'),()=>confirm.close()),remove=button(t('Переместить в корзину','Move to Trash'),async()=>{
   if(busy)return;busy=true;remove.disabled=cancel.disabled=true;message.textContent=t('Сохраняю…','Saving…');
   try{await commit(trashArchiveRecord(getState(),record.id));confirm.close();dialog.close();notify(t('Запись перемещена в корзину.','Record moved to Trash.'));}
   catch(error){message.textContent=error.message;remove.disabled=cancel.disabled=false;}finally{busy=false;}
  },'button button-danger');
  controls.append(cancel,remove);confirm.append(heading,node('strong','',record.title),copy,message,controls);confirm.addEventListener('cancel',event=>{if(busy)event.preventDefault();});confirm.addEventListener('close',()=>confirm.remove(),{once:true});document.body.append(confirm);openDialog(confirm);cancel.focus();
 }
 function onOpen(record){
  activeId=record.id;form.hidden=true;actions.replaceChildren();status.textContent='';const deleted=isTrashed(record);
  document.getElementById('record-save').hidden=deleted;
  if(deleted){status.textContent=t('Эта запись в корзине. Восстанови её, чтобы редактировать.','This record is in Trash. Restore it to edit.');actions.append(button(t('Восстановить запись','Restore record'),event=>restore(record.id,event.currentTarget),'button button-primary'));}
  else {const editButton=button(t('Редактировать запись','Edit record'),edit);editButton.dataset.editRecord='';actions.append(editButton,button(t('Удалить запись','Delete record'),confirmDelete,'button button-danger-outline'));}
 }
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;const record=getState().records.find(item=>item.id===activeId);if(!record)return;
  const clinical={sourceKind:record.clinical?.sourceKind||'',clinic:fields.clinic.value,clinician:fields.clinician.value,specialty:fields.specialty.value,date:fields['clinical-date'].value};
  for(const key of CLINICAL_LISTS)clinical[key]=fields['clinical-'+key].value;
  const input={title:fields.title.value,topic:fields.topic.value,kind:fields.kind.value,eventDate:fields.date.value,text:fields.text.value,notes:fields.notes.value,clinical};
  const id=activeId,message=form.querySelector('#notes-status'),controls=[...form.querySelectorAll('input,textarea,select,button'),...actions.querySelectorAll('button')];busy=true;controls.forEach(control=>control.disabled=true);
  try{await commit(updateArchiveRecord(getState(),id,input));if(dialog.open&&activeId===id){openRecord(id);status.textContent=t('Сохранено в Cloudflare R2','Saved in Cloudflare R2');}else notify(t('Запись сохранена.','Record saved.'));}
  catch(error){message.textContent=translateUI(error.message);notify(translateUI(error.message));}finally{busy=false;controls.forEach(control=>control.disabled=false);}
 });
 function renderTrash(content){
  const records=(getState().records||[]).filter(isTrashed).sort((a,b)=>b.deletedAt.localeCompare(a.deletedAt));
  content.append(node('p','archive-note',t('Записи и оригиналы сохраняются в Cloudflare R2. Восстановление вернёт запись и связанные данные в архив.','Records and originals remain in Cloudflare R2. Restoring a record returns it and its linked data to the archive.')));
  if(!records.length){content.append(node('div','empty-state',t('Корзина пуста.','Trash is empty.')));return;}
  const list=node('div','trash-list');for(const record of records){const row=node('article','trash-record'),open=button(record.title,()=>openRecord(record.id),'trash-record-title');row.append(open,node('p','archive-note',t('Удалено: ','Deleted: ')+new Date(record.deletedAt).toLocaleDateString(getLanguage()==='ru'?'ru-RU':'en-GB')),button(t('Восстановить','Restore'),event=>restore(record.id,event.currentTarget)));list.append(row);}content.append(list);
 }
 return {onOpen,renderTrash};
}
