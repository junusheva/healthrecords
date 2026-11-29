export const FINANCE_CURRENCIES=['KZT','KGS','USD','EUR','RUB','GBP','TRY','GEL','AED','CNY'];
export const FINANCE_COLORS=['#527ca4','#78a18a','#b291b7','#d0a16a','#739fa7','#b77f7a','#8e91b5','#91a779'];
export const FINANCE_KINDS=['expense','income','saving','investment'];
export const FINANCE_INVESTMENT_TYPES=['fund','stock','bond','deposit','crypto','other'];
const FINANCE_MAX_MINOR=99999999999;
const financeProblem=code=>{throw Error(code);};
const financeText=(value,max,required=false)=>{if(typeof value!=='string'||value.length>max||required&&!value.trim())financeProblem('finance_text');return value.trim();};
const financeId=value=>{if(typeof value!=='string'||! /^[a-zA-Z0-9:_-]{1,100}$/.test(value))financeProblem('finance_invalid');return value;};
const financeStamp=value=>{if(typeof value!=='string'||! /^\d{4}-\d{2}-\d{2}T/.test(value)||!Number.isFinite(Date.parse(value)))financeProblem('finance_invalid');return value;};
export function financeDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<'1900-01-01'||value>'2199-12-31')return false;const date=new Date(value+'T12:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;}
export function parseExpenseAmount(value){
 const raw=String(value??'').replace(/[\s\u00a0\u202f]/g,'');if(!/^\d{1,9}(?:[.,]\d{1,2})?$/.test(raw))financeProblem('finance_amount');
 const [whole,fraction='']=raw.replace(',','.').split('.'),minor=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(!Number.isSafeInteger(minor)||minor<=0||minor>FINANCE_MAX_MINOR)financeProblem('finance_amount');return minor;
}
export function expenseAmountText(minor){return Math.floor(minor/100)+'.'+String(minor%100).padStart(2,'0');}
export function parseFinanceNonNegative(value){return /^0+(?:[.,]0{1,2})?$/.test(String(value).trim())?0:parseExpenseAmount(value);}
function financeNewCategories(){return [['salary','Зарплата','Salary'],['freelance','Подработки и проекты','Freelance and projects'],['gift','Подарки','Gifts'],['interest','Проценты и дивиденды','Interest and dividends'],['refund','Возвраты','Refunds'],['income-other','Другие поступления','Other income'],['saving','Накопления','Savings'],['investment','Инвестиции','Investments']].map(([id,name,nameEn],index)=>({id:'category:'+id,name,nameEn,kind:id==='saving'?'saving':id==='investment'?'investment':'income',color:FINANCE_COLORS[index%FINANCE_COLORS.length]}));}
export function financeDefaults(){
 const names=[['groceries','Продукты','Groceries'],['dining','Кафе и доставка','Dining'],['transport','Транспорт','Transport'],['home','Дом и счета','Home and bills'],['health','Здоровье','Health'],['shopping','Покупки','Shopping'],['sport','Спорт','Sport'],['leisure','Досуг','Leisure'],['travel','Путешествия','Travel'],['other','Другое','Other']];
 return {version:2,currency:'KZT',defaultAccountId:'account:cash',accounts:[{id:'account:cash',name:'Наличные',nameEn:'Cash',type:'cash',currency:'KZT',bank:'',last4:''}],categories:[...names.map(([id,name,nameEn],index)=>({id:'category:'+id,name,nameEn,kind:'expense',color:FINANCE_COLORS[index%FINANCE_COLORS.length]})),...financeNewCategories()],expenses:[],rules:[],goals:[],investments:[]};
}
export function normalizeFinance(input){
 if(input===undefined)return financeDefaults();
 if(!input||![1,2].includes(input.version)||!FINANCE_CURRENCIES.includes(input.currency)||!Array.isArray(input.accounts)||!Array.isArray(input.categories)||!Array.isArray(input.expenses)||input.accounts.length>100||input.categories.length>100||input.expenses.length>3000)financeProblem('finance_invalid');
 const metadata=item=>(item.archivedAt?{archivedAt:financeStamp(item.archivedAt)}:{});
 const accounts=input.accounts.map(item=>{
  if(!item||!['card','cash','account'].includes(item.type)||!FINANCE_CURRENCIES.includes(item.currency)||item.last4&&!/^\d{4}$/.test(item.last4))financeProblem('finance_invalid');
  return {id:financeId(item.id),name:financeText(item.name,80,true),...(item.nameEn?{nameEn:financeText(item.nameEn,80)}:{}),type:item.type,currency:item.currency,bank:financeText(item.bank||'',80),last4:financeText(item.last4||'',4),...metadata(item)};
 });
 const sourceCategories=input.version===1?[...input.categories,...financeNewCategories().filter(item=>!input.categories.some(old=>old.id===item.id))]:input.categories;
 if(sourceCategories.length>100)financeProblem('finance_invalid');
 const categories=sourceCategories.map(item=>{
  if(!item||!/^#[a-f0-9]{6}$/i.test(item.color)||item.kind&&!FINANCE_KINDS.includes(item.kind))financeProblem('finance_invalid');
  return {id:financeId(item.id),name:financeText(item.name,80,true),...(item.nameEn?{nameEn:financeText(item.nameEn,80)}:{}),kind:item.kind||'expense',color:item.color,...metadata(item)};
 });
 const validMinor=(value,zero=false)=>Number.isSafeInteger(value)&&value>=(zero?0:1)&&value<=FINANCE_MAX_MINOR;
 const targets=(kind)=>(input[kind]||[]).map(item=>{
  if(!item||!FINANCE_CURRENCIES.includes(item.currency)||!validMinor(item.openingMinor,true)||!financeDate(item.openingDate)||kind==='goals'&&!validMinor(item.targetMinor)||kind==='investments'&&!FINANCE_INVESTMENT_TYPES.includes(item.type))financeProblem('finance_invalid');
  const common={id:financeId(item.id),name:financeText(item.name,80,true),currency:item.currency,openingMinor:item.openingMinor,openingDate:item.openingDate,note:financeText(item.note||'',1000),...metadata(item)};
  if(kind==='goals')return {...common,targetMinor:item.targetMinor};
  if(item.valuationMinor!==undefined&&(!validMinor(item.valuationMinor,true)||!financeDate(item.valuationDate)||item.openingMinor>0&&item.valuationDate<item.openingDate)||item.valuationMinor===undefined&&item.valuationDate!==undefined)financeProblem('finance_invalid');
  return {...common,type:item.type,...(item.valuationMinor!==undefined?{valuationMinor:item.valuationMinor,valuationDate:item.valuationDate}:{})};
 });
 for(const key of ['goals','investments'])if(input[key]!==undefined&&(!Array.isArray(input[key])||input[key].length>100))financeProblem('finance_invalid');
 const goals=targets('goals'),investments=targets('investments');
 const ids=items=>new Set(items.map(item=>item.id));if(ids(accounts).size!==accounts.length||ids(categories).size!==categories.length)financeProblem('finance_invalid');
 const accountIds=ids(accounts),categoryIds=ids(categories);
 const expenses=input.expenses.map(item=>{
  if(!item||!financeDate(item.date)||!Number.isSafeInteger(item.amountMinor)||item.amountMinor<1||item.amountMinor>FINANCE_MAX_MINOR||!FINANCE_CURRENCIES.includes(item.currency)||!accountIds.has(item.accountId)||!categoryIds.has(item.categoryId))financeProblem('finance_invalid');
  const kind=item.kind||'expense',direction=item.direction||(kind==='expense'?'out':'in');
  if(!FINANCE_KINDS.includes(kind)||!['in','out'].includes(direction)||kind==='expense'&&direction!=='out'||kind==='income'&&direction!=='in'||item.goalId&&(kind!=='saving'||!goals.some(goal=>goal.id===item.goalId&&goal.currency===item.currency))||item.investmentId&&(kind!=='investment'||!investments.some(asset=>asset.id===item.investmentId&&asset.currency===item.currency)))financeProblem('finance_invalid');
  return {id:financeId(item.id),kind,direction,date:item.date,amountMinor:item.amountMinor,currency:item.currency,accountId:item.accountId,categoryId:item.categoryId,...(item.goalId?{goalId:financeId(item.goalId)}:{}),...(item.investmentId?{investmentId:financeId(item.investmentId)}:{}),merchant:financeText(item.merchant||'',120),note:financeText(item.note||'',1000),createdAt:financeStamp(item.createdAt),updatedAt:financeStamp(item.updatedAt),...(item.deletedAt?{deletedAt:financeStamp(item.deletedAt)}:{})};
 });
 const rules=input.rules||[];
 if(!Array.isArray(rules)||rules.length>300)financeProblem('finance_invalid');
 const normalizedRules=rules.map(item=>{if(!item||!categoryIds.has(item.categoryId)||item.kind&&!FINANCE_KINDS.includes(item.kind))financeProblem('finance_invalid');return {id:financeId(item.id),kind:item.kind||'expense',pattern:financeText(item.pattern,120,true),categoryId:item.categoryId};});
 if([expenses,normalizedRules,goals,investments].some(items=>ids(items).size!==items.length)||input.defaultAccountId&&!accountIds.has(input.defaultAccountId))financeProblem('finance_invalid');
 return {version:2,currency:input.currency,...(input.defaultAccountId?{defaultAccountId:input.defaultAccountId}:{}),accounts,categories,expenses,rules:normalizedRules,goals,investments};
}
export const getFinance=state=>normalizeFinance(state.finance);
export const financeName=(item,language='ru')=>language==='en'&&item.nameEn?item.nameEn:item.name;
export function saveExpense(state,input,today,now=new Date().toISOString()){
 const finance=getFinance(state),existing=input.id?finance.expenses.find(item=>item.id===input.id):null;
 if(input.id&&!existing||existing?.deletedAt)financeProblem('finance_missing');
 if(!financeDate(input.date)||input.date>today)financeProblem('finance_date');
 const account=finance.accounts.find(item=>item.id===input.accountId),category=finance.categories.find(item=>item.id===input.categoryId);
 if(!account||!category||account.archivedAt&&existing?.accountId!==account.id||category.archivedAt&&existing?.categoryId!==category.id)financeProblem('finance_select');
 const kind=input.kind||existing?.kind||'expense',direction=kind==='expense'?'out':kind==='income'?'in':input.direction||existing?.direction||'in';
 const goalId=kind==='saving'?(input.goalId??existing?.goalId):'',investmentId=kind==='investment'?(input.investmentId??existing?.investmentId):'';
 for(const [key,id]of [['goals',goalId],['investments',investmentId]])if(id){const target=finance[key].find(item=>item.id===id);if(!target||target.currency!==input.currency||target.archivedAt&&existing?.[key==='goals'?'goalId':'investmentId']!==id)financeProblem('finance_target');}
 const expense={id:existing?.id||'expense:'+crypto.randomUUID(),kind,direction,date:input.date,amountMinor:parseExpenseAmount(input.amount),currency:input.currency,accountId:account.id,categoryId:category.id,...(goalId?{goalId}:{}),...(investmentId?{investmentId}:{}),merchant:input.merchant||'',note:input.note||'',createdAt:existing?.createdAt||now,updatedAt:now};
 return {...state,finance:normalizeFinance({...finance,currency:expense.currency,defaultAccountId:account.id,expenses:existing?finance.expenses.map(item=>item.id===expense.id?expense:item):[...finance.expenses,expense]})};
}
export function saveFinanceEntity(state,kind,input,now=new Date().toISOString(),today=now.slice(0,10)){
 if(!['accounts','categories','goals','investments'].includes(kind))financeProblem('finance_invalid');const finance=getFinance(state),existing=input.id?finance[kind].find(item=>item.id===input.id):null;
 if(input.id&&!existing)financeProblem('finance_missing');
 const item={...(existing||{}),...input,id:existing?.id||({accounts:'account:',categories:'category:',goals:'goal:',investments:'investment:'}[kind])+crypto.randomUUID()};
 if(['goals','investments'].includes(kind)){
  item.openingMinor=input.opening!==undefined?parseFinanceNonNegative(input.opening):existing?.openingMinor||0;item.openingDate=input.openingDate||existing?.openingDate||today;
  if(!financeDate(item.openingDate)||item.openingDate>today)financeProblem('finance_date');
  if(kind==='goals')item.targetMinor=input.target!==undefined?parseExpenseAmount(input.target):existing?.targetMinor;
  else{item.type=input.type||existing?.type||'other';if(input.valuation!==undefined){delete item.valuationMinor;delete item.valuationDate;if(String(input.valuation).trim()){item.valuationMinor=parseFinanceNonNegative(input.valuation);item.valuationDate=input.valuationDate||today;}}if(item.valuationDate&&(!financeDate(item.valuationDate)||item.valuationDate>today))financeProblem('finance_date');}
 }
 if(existing&&input.name!==existing.name)delete item.nameEn;
 const next={...finance,[kind]:existing?finance[kind].map(value=>value.id===item.id?item:value):[...finance[kind],item]};
 return {state:{...state,finance:normalizeFinance(next)},id:item.id};
}
export function archiveFinanceEntity(state,kind,id,now=new Date().toISOString()){
 if(!['accounts','categories','goals','investments'].includes(kind))financeProblem('finance_invalid');const finance=getFinance(state),existing=finance[kind].find(item=>item.id===id);if(!existing)financeProblem('finance_missing');
 if(!existing.archivedAt&&['accounts','categories'].includes(kind)&&finance[kind].filter(item=>!item.archivedAt&&(kind!=='categories'||item.kind===existing.kind)).length<=1)financeProblem('finance_last');
 return {...state,finance:{...finance,[kind]:finance[kind].map(item=>{if(item.id!==id)return item;if(item.archivedAt){const {archivedAt,...rest}=item;return rest;}return {...item,archivedAt:now};})}};
}
export function deleteExpense(state,id,restore=false,now=new Date().toISOString()){
 const finance=getFinance(state);if(!finance.expenses.some(item=>item.id===id))financeProblem('finance_missing');
 return {...state,finance:{...finance,expenses:finance.expenses.map(item=>{if(item.id!==id)return item;const {deletedAt,...rest}=item;return restore?{...rest,updatedAt:now}:{...item,deletedAt:now,updatedAt:now};})}};
}
export function filterExpenses(state,filters={}){
 const finance=getFinance(state),accounts=new Map(finance.accounts.map(item=>[item.id,item])),categories=new Map(finance.categories.map(item=>[item.id,item]));
 const query=String(filters.query||'').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 return finance.expenses.filter(item=>Boolean(item.deletedAt)===Boolean(filters.deleted)&&(!filters.kind||item.kind===filters.kind)&&(!filters.month||item.date.slice(0,7)===filters.month)&&(!filters.accountId||item.accountId===filters.accountId)&&(!filters.categoryId||item.categoryId===filters.categoryId)&&(!filters.currency||item.currency===filters.currency)&&query.every(word=>[item.merchant,item.note,accounts.get(item.accountId)?.name,accounts.get(item.accountId)?.bank,categories.get(item.categoryId)?.name,item.currency,finance.goals.find(goal=>goal.id===item.goalId)?.name,finance.investments.find(asset=>asset.id===item.investmentId)?.name].join(' ').toLocaleLowerCase().includes(word))).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id));
}
export function expenseTotals(expenses){
 const totals=new Map();for(const item of expenses){const previous=totals.get(item.currency)||{currency:item.currency,amountMinor:0,count:0};totals.set(item.currency,{currency:item.currency,amountMinor:previous.amountMinor+item.amountMinor,count:previous.count+1});}return [...totals.values()].sort((a,b)=>a.currency.localeCompare(b.currency));
}
export function expenseBreakdown(expenses,key,currency){
 const totals=new Map();for(const item of expenses)if(item.currency===currency)totals.set(item[key],(totals.get(item[key])||0)+item.amountMinor);
 return [...totals].map(([id,amountMinor])=>({id,amountMinor})).sort((a,b)=>b.amountMinor-a.amountMinor||a.id.localeCompare(b.id));
}
export function expenseMonths(state,filters,anchor){
 if(!FINANCE_CURRENCIES.includes(filters.currency)||!/^\d{4}-\d{2}$/.test(anchor)||!financeDate(anchor+'-01'))financeProblem('finance_invalid');
 const rows=filterExpenses(state,{...filters,kind:filters.kind||'expense',month:'',deleted:false}),[year,month]=anchor.split('-').map(Number),start=year*12+month-1;
 return Array.from({length:6},(_,index)=>{const value=start-5+index,key=String(Math.floor(value/12)).padStart(4,'0')+'-'+String(value%12+1).padStart(2,'0');return {month:key,amountMinor:rows.filter(item=>item.date.startsWith(key)).reduce((sum,item)=>sum+item.amountMinor,0)};});
}
export function mergeFinanceData(current,incoming){
 if(current.finance===undefined&&incoming.finance===undefined)return {};
 if(current.finance===undefined)return {finance:normalizeFinance(incoming.finance)};
 const saved=normalizeFinance(current.finance);if(incoming.finance===undefined)return {finance:saved};const other=normalizeFinance(incoming.finance),merged={...saved};
 for(const key of ['accounts','categories','expenses','rules','goals','investments']){const items=new Map(other[key].map(item=>[item.id,item]));for(const item of saved[key])items.set(item.id,item);merged[key]=[...items.values()];}return {finance:normalizeFinance(merged)};
}
export const expenseTextKey=value=>String(value||'').toLocaleLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const expenseDuplicateKey=item=>[item.kind||'expense',item.direction||((item.kind||'expense')==='expense'?'out':'in'),item.date,item.amountMinor,item.currency,item.accountId,item.goalId||'',item.investmentId||'',expenseTextKey(item.merchant)].join('|');
export function saveExpenseBatch(state,inputs,today,{remember=true}={}){
 if(!Array.isArray(inputs)||!inputs.length||inputs.length>50)financeProblem('finance_invalid');
 let next=state;
 for(const input of inputs){next=saveExpense(next,input,today);if(remember){const pattern=expenseTextKey(input.merchant),kind=input.kind||next.finance.expenses.find(item=>item.id===input.id)?.kind||'expense';if(pattern.length>=3&&pattern.length<=120){const finance=next.finance,old=finance.rules.find(item=>item.kind===kind&&item.pattern===pattern);if(old)old.categoryId=input.categoryId;else if(finance.rules.length<300)finance.rules.push({id:'rule:'+crypto.randomUUID(),kind,pattern,categoryId:input.categoryId});}}}
 return next;
}
export function financeIdsPreserved(before,after){if(before===undefined)return true;if(after===undefined)return false;return ['accounts','categories','expenses','goals','investments'].every(key=>(before[key]||[]).every(item=>(after[key]||[]).some(value=>value.id===item.id)));}
export function financeSummary(rows){
 const currencies=new Map();for(const item of rows){if(item.deletedAt)continue;const value=currencies.get(item.currency)||{currency:item.currency,expenseMinor:0,incomeMinor:0,savingMinor:0,investmentMinor:0,count:0};value.count++;if((item.kind||'expense')==='expense')value.expenseMinor+=item.amountMinor;else if(item.kind==='income')value.incomeMinor+=item.amountMinor;else value[item.kind+'Minor']+=(item.direction==='out'?-1:1)*item.amountMinor;currencies.set(item.currency,value);}
 return [...currencies.values()].map(item=>({...item,netMinor:item.incomeMinor-item.expenseMinor,freeFlowMinor:item.incomeMinor-item.expenseMinor-item.savingMinor-item.investmentMinor})).sort((a,b)=>a.currency.localeCompare(b.currency));
}
export function financeTargetBalance(state,kind,id){const finance=getFinance(state),target=finance[kind].find(item=>item.id===id);if(!target)financeProblem('finance_missing');const type=kind==='goals'?'saving':'investment',key=kind==='goals'?'goalId':'investmentId';return target.openingMinor+finance.expenses.filter(item=>!item.deletedAt&&item.kind===type&&item[key]===id&&(target.openingMinor===0||item.date>=target.openingDate)).reduce((sum,item)=>sum+(item.direction==='out'?-1:1)*item.amountMinor,0);}
export function financeMonthSeries(state,filters,anchor){
 if(!FINANCE_CURRENCIES.includes(filters.currency)||!financeDate(anchor+'-01'))financeProblem('finance_invalid');const [year,month]=anchor.split('-').map(Number),start=year*12+month-1,rows=filterExpenses(state,{...filters,month:'',deleted:false});
 return Array.from({length:6},(_,index)=>{const value=start-5+index,key=String(Math.floor(value/12)).padStart(4,'0')+'-'+String(value%12+1).padStart(2,'0');return {month:key,...(financeSummary(rows.filter(item=>item.date.startsWith(key)))[0]||{currency:filters.currency,expenseMinor:0,incomeMinor:0,savingMinor:0,investmentMinor:0,netMinor:0,freeFlowMinor:0,count:0})};});
}
export function financeKindName(kind,language='ru'){return ({expense:['Расход','Expense'],income:['Поступление','Income'],saving:['Накопления','Savings'],investment:['Инвестиции','Investment']})[kind]?.[language==='ru'?0:1]||kind;}
export function expenseCsv(state,filters,language='ru'){
 const finance=getFinance(state),accounts=new Map(finance.accounts.map(item=>[item.id,financeName(item,language)])),categories=new Map(finance.categories.map(item=>[item.id,financeName(item,language)]));
 const quote=value=>{let text=String(value??'');if(/^\s*[=+@-]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';};
 const rows=[language==='ru'?['Дата','Тип','Действие','Сумма','Валюта','Категория','Счёт','Цель или актив','Описание','Заметка']:['Date','Type','Direction','Amount','Currency','Category','Account','Goal or asset','Description','Note'],...filterExpenses(state,filters).map(item=>[item.date,financeKindName(item.kind,language),['saving','investment'].includes(item.kind)?(language==='ru'?(item.direction==='in'?'Пополнение':'Снятие'):(item.direction==='in'?'Contribution':'Withdrawal')):'',expenseAmountText(item.amountMinor),item.currency,categories.get(item.categoryId),accounts.get(item.accountId),finance.goals.find(goal=>goal.id===item.goalId)?.name||finance.investments.find(asset=>asset.id===item.investmentId)?.name||'',item.merchant,item.note])];
 return rows.map(row=>row.map(quote).join(';')).join('\r\n');
}
