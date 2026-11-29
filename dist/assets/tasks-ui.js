import {trackerTasks,updateTrackerTask,completeTrackerTask,reopenTrackerTask,dismissTrackerTask,TASK_PRIORITIES} from './tasks.js';
import {CARE_ITEMS,careInterval} from './care.js';

export function configureTasksUI({getState,commit,notify,todayDate,getLanguage,openDialog,sourceButtons}){
 const node=(tag,css,text)=>{const value=document.createElement(tag);if(css)value.className=css;if(text!==undefined)value.textContent=text;return value;},t=(ru,en)=>getLanguage()==='ru'?ru:en;
 const button=(text,callback,css='button button-secondary')=>{const value=node('button',css,text);value.type='button';value.addEventListener('click',callback);return value;};
 const dateLabel=date=>date?new Date(date+'T12:00:00').toLocaleDateString(getLanguage()==='ru'?'ru-RU':'en-GB',{day:'numeric',month:'short',year:'numeric'}):t('Без срока','No deadline');
 const priorityLabel=value=>({high:t('Высокий','High'),normal:t('Обычный','Normal'),low:t('Низкий','Low')})[value];
 const intervalLabel=value=>value?t('Каждые ','Every ')+value.amount+' '+t(value.unit==='days'?'дн.':value.unit==='months'?'мес.':'г.',value.unit):t('Без повтора','Does not repeat');
 const problem=error=>({task_invalid:t('Проверь данные задачи.','Check the task fields.'),task_date:t('Укажи существующую дату.','Enter a valid date.'),task_missing:t('Задача изменилась. Обнови список.','This task changed. Refresh the list.'),task_completion_date:t('Дата выполнения не может быть в будущем.','The completion date cannot be in the future.'),task_care_changed:t('Запись календаря уже изменилась. Проверь её перед выполнением.','The calendar entry changed. Check it before completing the task.'),task_undo_conflict:t('Связанная запись или следующая задача уже изменена. Проверь историю перед отменой.','The linked entry or next task has changed. Review the history before undoing completion.')})[error.message]||error.message;
 const title=task=>{if(task.sourceKind!=='care')return task.title;const spec=CARE_ITEMS.find(item=>item.id===task.careItem),original=(spec.kind==='hygiene'?'Заменить: ':'Прививка: ')+spec.nameRu;return task.title!==original?task.title:(spec.kind==='hygiene'?t('Заменить: ','Replace: '):t('Прививка: ','Vaccination: '))+(getLanguage()==='ru'?spec.nameRu:spec.name);};
 const sourceLabel=task=>task.sourceKind==='manual'?t('Моя задача','My task'):task.sourceKind==='care'?(CARE_ITEMS.find(item=>item.id===task.careItem)?.kind==='hygiene'?t('Замена предмета','Replacement'):t('Календарь прививок','Vaccination calendar')):task.sourceKind==='visit'?t('План визита','Visit plan'):t('План из записи','Plan from a record');
 const reviewLabel=reason=>({conditional:t('Условный план: проверь, применим ли он сейчас.','Conditional plan: check whether it applies now.'),'no-date':t('В плане нет точного срока.','The plan has no exact deadline.'),'posting-date':t('Срок рассчитан от даты публикации. Проверь дату приёма.','Calculated from the posting date. Check the appointment date.'),'past-plan':t('Это прошлый план; выполнение в архиве не подтверждено.','This is a past plan; completion is not confirmed in the archive.'),'source-changed':t('Источник изменился. Проверь, актуальна ли задача.','The source changed. Check whether the task still applies.'),'unknown-replacement':t('Дата последней замены пока не записана.','The last replacement date has not been recorded.')})[reason]||'';
 let active=false,content=null,pending=false,filter='open',query='',group='',sort='deadline',limit=50;
 const redraw=()=>{if(active&&content?.isConnected)render(content);};
 function controlsDisabled(value){for(const element of document.querySelectorAll('.tasks-page button,.tasks-page input,.tasks-page select,.task-preview button'))element.disabled=value;}
 async function save(makeState,success){if(pending)return;let next;try{next=makeState();}catch(error){notify(problem(error));return;}pending=true;controlsDisabled(true);try{await commit(next);success?.();redraw();}catch(error){notify(problem(error));}finally{pending=false;controlsDisabled(false);}}
 function modal(label){const dialog=node('dialog','modal task-modal'),form=node('form'),heading=node('h2','',label);heading.id='task-dialog-'+crypto.randomUUID();dialog.setAttribute('aria-labelledby',heading.id);form.append(heading);dialog.append(form);dialog.addEventListener('cancel',event=>{if(pending)event.preventDefault();});dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);return {dialog,form};}
 function field(parent,label,name,value='',type='text'){const wrap=node('label','task-field',label),input=node(type==='textarea'?'textarea':'input');input.name=name;if(type==='textarea')input.rows=3;else input.type=type;input.value=value??'';wrap.append(input);parent.append(wrap);return input;}
 function select(parent,label,name,options,value){const wrap=node('label','task-field',label),input=node('select');input.name=name;for(const [key,text]of options){const option=node('option','',text);option.value=key;input.append(option);}input.value=value;wrap.append(input);parent.append(wrap);return input;}
 function dialogSave(dialog,form,makeState,label=t('Сохранить','Save'),onSuccess){const status=node('p','task-status');status.setAttribute('role','status');const actions=node('div','task-actions'),submit=node('button','button button-primary',label);submit.type='submit';actions.append(button(t('Отмена','Cancel'),()=>dialog.close()),submit);form.append(status,actions);form.addEventListener('submit',async event=>{event.preventDefault();if(pending)return;let next;try{next=makeState(new FormData(form));}catch(error){status.textContent=problem(error);return;}pending=true;const controls=[...form.querySelectorAll('input,textarea,select,button')];controls.forEach(item=>item.disabled=true);status.textContent=t('Сохраняю…','Saving…');try{await commit(next);dialog.close();onSuccess?.();redraw();}catch(error){status.textContent=problem(error);}finally{pending=false;controls.forEach(item=>item.disabled=false);}});}
 function editTask(id=''){
  if(pending)return;const task=id?trackerTasks(getState(),todayDate()).find(item=>item.id===id):null;if(id&&!task)return;const {dialog,form}=modal(t(task?'Редактировать задачу':'Новая задача',task?'Edit task':'New task'));
  const name=field(form,t('Задача','Task'),'title',task?.title||'');name.maxLength=180;name.required=true;const grid=node('div','task-fields');form.append(grid);const due=field(grid,t('Срок','Deadline'),'dueDate',task?.dueDate||'','date');due.min='1900-01-01';due.max='2199-12-31';select(grid,t('Приоритет','Priority'),'priority',TASK_PRIORITIES.map(value=>[value,priorityLabel(value)]),task?.priority||'normal');field(form,t('Мои заметки','My notes'),'notes',task?.notes||'','textarea').maxLength=2000;
  let repeat,amount,unit;if(task?.sourceKind==='care'){form.append(node('p','task-subtle',intervalLabel(careInterval(getState(),task.careItem).value)));const link=node('a','text-link',t('Изменить частоту в календаре','Change frequency in the calendar'));link.href=CARE_ITEMS.find(item=>item.id===task.careItem).kind==='hygiene'?'#hygiene':'#vaccinations';link.addEventListener('click',()=>dialog.close());form.append(link);}
  else{const repeatGrid=node('div','task-fields');form.append(repeatGrid);repeat=select(repeatGrid,t('Повтор','Repeat'),'repeat',[['off',t('Не повторять','Does not repeat')],['on',t('После выполнения','After completion')]],task?.recurrence?'on':'off');amount=field(repeatGrid,t('Интервал','Interval'),'amount',task?.recurrence?.amount||1,'number');amount.min=1;amount.max=1200;unit=select(repeatGrid,t('Единица','Unit'),'unit',[['days',t('Дней','Days')],['months',t('Месяцев','Months')],['years',t('Лет','Years')]],task?.recurrence?.unit||'months');const sync=()=>{const off=repeat.value!=='on';amount.disabled=unit.disabled=off;amount.parentElement.hidden=unit.parentElement.hidden=off;};sync();repeat.addEventListener('change',sync);}
  if(task?.sourceDueDate&&task.sourceDueDate!==task.dueDate)form.append(node('p','task-subtle',t('Дата в источнике: ','Source date: ')+dateLabel(task.sourceDueDate)));
  if(task?.sourceText){const details=node('details','task-evidence');const evidence=node('p','',task.sourceText);evidence.dataset.noTranslate='';details.append(node('summary','',t('План в источнике','Source plan')),evidence);if(task.sourceIds.length)details.append(sourceButtons(task.sourceIds));form.append(details);}
  dialogSave(dialog,form,data=>{const values=Object.fromEntries(data);return updateTrackerTask(getState(),id,{title:values.title,dueDate:values.dueDate,priority:values.priority,notes:values.notes,accepted:true,...(repeat?{recurrence:repeat.value==='on'?{amount:Number(amount.value),unit:unit.value}:null}:{})},todayDate());},t('Сохранить','Save'),()=>{if(!id){filter='open';query='';group='';}});openDialog(dialog);name.focus();
 }
 function completionDate(task){const {dialog,form}=modal(t('Отметить выполнение','Mark as completed')),date=field(form,t('Дата выполнения','Completion date'),'date',todayDate(),'date');date.required=true;date.min='1900-01-01';date.max=todayDate();form.append(node('p','',title(task)));if(task.sourceKind==='care')form.append(node('p','task-subtle',t('Дата сохранится также в истории замен или прививок.','This date will also be saved in replacement or vaccination history.')));dialogSave(dialog,form,data=>completeTrackerTask(getState(),task.id,data.get('date'),todayDate()),t('Выполнено','Done'));openDialog(dialog);}
 function row(task,{compact=false}={}){
  const article=node('article','task-row'+(task.status==='done'?' task-is-done':'')+(task.needsReview?' task-review':''));
  const body=node('div','task-copy'),done=node('input');done.type='checkbox';done.checked=task.status==='done';
  done.setAttribute('aria-label',(task.status==='done'?t('Отменить выполнение: ','Reopen: '):t('Выполнить сегодня: ','Complete today: '))+title(task));
  done.addEventListener('change',()=>save(()=>task.status==='done'?reopenTrackerTask(getState(),task.id,todayDate()):completeTrackerTask(getState(),task.id,todayDate(),todayDate()),()=>notify(task.status==='done'?t('Выполнение отменено.','Task reopened.'):task.sourceKind==='care'?t('Выполнено. История обновлена.','Done. History updated.'):t('Задача выполнена.','Task completed.'))));
  if(task.status==='dismissed')done.hidden=true;
  const name=button(title(task),()=>editTask(task.id),'task-title');name.dataset.noTranslate='';
  const metadata=node('div','task-meta');
  metadata.append(node('span',task.dueDate&&task.dueDate<todayDate()&&!task.needsReview&&task.status==='todo'?'task-overdue':'',task.status==='done'?t('Выполнено: ','Completed: ')+dateLabel(task.completedOn):dateLabel(task.dueDate)));
  if(task.recurrence)metadata.append(node('span','',intervalLabel(task.recurrence)));
  body.append(name,metadata);
  if(task.needsReview&&!compact)body.append(node('p','task-review-note',reviewLabel(task.reviewReason)));
  article.append(done,body);
  if(compact)return article;
  const actions=node('div','task-row-actions');
  if(task.status==='todo'&&!task.needsReview){
   const priority=node('select');priority.setAttribute('aria-label',t('Приоритет: ','Priority: ')+title(task));
   for(const value of TASK_PRIORITIES){const option=node('option','',priorityLabel(value));option.value=value;priority.append(option);}
   priority.value=task.priority;priority.addEventListener('change',()=>save(()=>updateTrackerTask(getState(),task.id,{priority:priority.value},todayDate())));actions.append(priority);
  }
  if(task.needsReview)actions.append(button(t('В задачи','Keep task'),()=>save(()=>updateTrackerTask(getState(),task.id,{accepted:true},todayDate()))));
  if(task.status==='dismissed')actions.append(button(t('Вернуть','Restore'),()=>save(()=>dismissTrackerTask(getState(),task.id,todayDate(),true))));
  const more=node('details','task-menu'),summary=node('summary','',t('Ещё','More'));summary.setAttribute('aria-label',t('Действия: ','Actions: ')+title(task));more.append(summary);
  const menu=node('div','task-menu-content');menu.append(button(t('Изменить','Edit'),()=>editTask(task.id),'text-button'));
  if(task.status==='todo')menu.append(button(t('Указать дату выполнения','Choose completion date'),()=>completionDate(task),'text-button'),button(t('Скрыть','Hide'),()=>save(()=>dismissTrackerTask(getState(),task.id,todayDate())),'text-button'));
  if(task.sourceIds.length)menu.append(sourceButtons(task.sourceIds));
  if(task.sourceKind==='care'||task.sourceKind==='visit'){const link=node('a','text-link',t('История и частота','History and frequency'));link.href=task.sourceKind==='visit'?'#checkups':CARE_ITEMS.find(item=>item.id===task.careItem).kind==='hygiene'?'#hygiene':'#vaccinations';menu.append(link);}
  more.append(menu);actions.append(more);article.append(actions);return article;
 }
 const matches=(task,type)=>type==='done'?task.status==='done':type==='dismissed'?task.status==='dismissed'&&task.dismissReason!=='completion-undone':task.status==='todo'&&(type==='review'?task.needsReview:!task.needsReview&&(type==='today'?task.dueDate===todayDate():type==='overdue'?task.dueDate&&task.dueDate<todayDate():true));
 function render(root){
  content=root;const tasks=trackerTasks(getState(),todayDate()),page=node('div','tasks-page'),tabs=node('div','task-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label',t('Статус задач','Task status'));
  for(const [value,ru,en]of [['open','Активные','Active'],['today','Сегодня','Today'],['overdue','Просрочены','Overdue'],['review','Проверить','Review'],['done','Выполненные','Completed'],['dismissed','Скрытые','Hidden']]){
   const count=tasks.filter(task=>matches(task,value)).length;
   if(['today','overdue','dismissed'].includes(value)&&!count&&filter!==value)continue;
   const tab=button(t(ru,en)+' · '+count,()=>{filter=value;limit=50;redraw();},'button '+(filter===value?'button-primary':'button-secondary'));tab.setAttribute('aria-pressed',String(filter===value));tabs.append(tab);
  }
  page.append(tabs);
  const toolbar=node('div','task-toolbar'),searchWrap=node('label','task-field task-search'),search=node('input');searchWrap.append(node('span','sr-only',t('Поиск','Search')));search.type='search';search.name='query';search.value=query;search.placeholder=t('Поиск задач','Search tasks');searchWrap.append(search);toolbar.append(searchWrap);
  const filters=node('details','task-filters');filters.open=Boolean(group||sort!=='deadline');filters.append(node('summary','',t('Фильтры','Filters')));
  const fields=node('div','task-filter-fields');const groupSelect=select(fields,t('Источник','Source'),'group',[['',t('Все','All')],['record',t('Планы из записей','Record plans')],['hygiene',t('Замены','Replacements')],['vaccine',t('Прививки','Vaccinations')],['visit',t('Визиты','Visits')],['manual',t('Мои задачи','My tasks')]],group);
  const sortSelect=select(fields,t('Сортировка','Sort'),'sort',[['deadline',t('По сроку','Deadline')],['priority',t('По приоритету','Priority')]],sort);filters.append(fields);toolbar.append(filters);page.append(toolbar);
  const list=node('div','task-list');list.setAttribute('aria-live','polite');page.append(list);
  function paint(){
   const words=query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);let rows=tasks.filter(task=>matches(task,filter)&&(!group||task.sourceKind===group||(group==='hygiene'||group==='vaccine')&&task.sourceKind==='care'&&CARE_ITEMS.find(item=>item.id===task.careItem).kind===group)&&words.every(word=>[title(task),task.notes,task.sourceText].join(' ').toLocaleLowerCase().includes(word)));
   if(sort==='deadline')rows.sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999')||TASK_PRIORITIES.indexOf(a.priority)-TASK_PRIORITIES.indexOf(b.priority));else rows.sort((a,b)=>TASK_PRIORITIES.indexOf(a.priority)-TASK_PRIORITIES.indexOf(b.priority)||(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
   if(filter==='done')rows.sort((a,b)=>b.completedAt.localeCompare(a.completedAt));list.replaceChildren(...rows.slice(0,limit).map(task=>row(task)));
   if(!rows.length)list.append(node('div','empty-state',filter==='open'&&!query&&!group?t('Все актуальные задачи выполнены.','You’re up to date.'):t('Подходящих задач нет.','No matching tasks.')));
   page.querySelector('.task-more')?.remove();if(rows.length>limit)page.append(button(t('Показать ещё','Show more'),()=>{limit+=50;paint();},'button button-secondary task-more'));
  }
  search.addEventListener('input',()=>{query=search.value;limit=50;paint();});groupSelect.addEventListener('change',()=>{group=groupSelect.value;limit=50;paint();});sortSelect.addEventListener('change',()=>{sort=sortSelect.value;paint();});paint();root.replaceChildren(page);
 }
 function renderPreview(parent){
  const all=trackerTasks(getState(),todayDate()),tasks=all.filter(task=>task.status==='todo'&&!task.needsReview&&task.dueDate).sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
  const panel=node('section','task-preview'),heading=node('div','panel-heading'),link=node('a','text-link',t('Все задачи','All tasks'));link.href='#tasks';link.addEventListener('click',()=>filter='open');heading.append(node('h3','',t('Ближайшие задачи','Upcoming tasks')),link);panel.append(heading);
  for(const task of tasks.slice(0,3))panel.append(row(task,{compact:true}));
  if(!tasks.length)panel.append(node('p','archive-note',t('Задач с ближайшими сроками нет.','No upcoming deadlines.')));
  const reviewCount=all.filter(task=>task.status==='todo'&&task.needsReview).length;
  if(reviewCount){const review=node('a','task-review-link',t('Проверить планы из записей','Review record plans')+' · '+reviewCount);review.href='#tasks';review.addEventListener('click',()=>filter='review');panel.append(review);}parent.append(panel);
 }
 const topbar=document.querySelector('.top-actions'),add=button(t('Новая задача','New task'),()=>editTask(),'button button-primary button-small');add.dataset.taskAdd='';add.hidden=true;topbar?.append(add);
 function setActive(value){active=value;add.hidden=!value;add.textContent=t('Новая задача','New task');const medical=topbar?.querySelector('[data-new-record]');if(value&&medical)medical.hidden=true;}
 return {render,setActive,renderPreview,editTask};
}
