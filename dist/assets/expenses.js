export const FINANCE_CURRENCIES=['KZT','KGS','USD','EUR','RUB','GBP','TRY','GEL','AED','CNY'];
export const FINANCE_COLORS=['#527ca4','#78a18a','#b291b7','#d0a16a','#739fa7','#b77f7a','#8e91b5','#91a779'];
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
export function financeDefaults(){
 const names=[['groceries','Продукты','Groceries'],['dining','Кафе и доставка','Dining'],['transport','Транспорт','Transport'],['home','Дом и счета','Home and bills'],['health','Здоровье','Health'],['shopping','Покупки','Shopping'],['sport','Спорт','Sport'],['leisure','Досуг','Leisure'],['travel','Путешествия','Travel'],['other','Другое','Other']];
 return {version:1,currency:'KZT',defaultAccountId:'account:cash',accounts:[{id:'account:cash',name:'Наличные',nameEn:'Cash',type:'cash',currency:'KZT',bank:'',last4:''}],categories:names.map(([id,name,nameEn],index)=>({id:'category:'+id,name,nameEn,color:FINANCE_COLORS[index%FINANCE_COLORS.length]})),expenses:[],rules:[]};
}
export function normalizeFinance(input){
 if(input===undefined)return financeDefaults();
 if(!input||input.version!==1||!FINANCE_CURRENCIES.includes(input.currency)||!Array.isArray(input.accounts)||!Array.isArray(input.categories)||!Array.isArray(input.expenses)||input.accounts.length>100||input.categories.length>100||input.expenses.length>3000)financeProblem('finance_invalid');
 const metadata=item=>(item.archivedAt?{archivedAt:financeStamp(item.archivedAt)}:{});
 const accounts=input.accounts.map(item=>{
  if(!item||!['card','cash','account'].includes(item.type)||!FINANCE_CURRENCIES.includes(item.currency)||item.last4&&!/^\d{4}$/.test(item.last4))financeProblem('finance_invalid');
  return {id:financeId(item.id),name:financeText(item.name,80,true),...(item.nameEn?{nameEn:financeText(item.nameEn,80)}:{}),type:item.type,currency:item.currency,bank:financeText(item.bank||'',80),last4:financeText(item.last4||'',4),...metadata(item)};
 });
 const categories=input.categories.map(item=>{
  if(!item||!/^#[a-f0-9]{6}$/i.test(item.color))financeProblem('finance_invalid');
  return {id:financeId(item.id),name:financeText(item.name,80,true),...(item.nameEn?{nameEn:financeText(item.nameEn,80)}:{}),color:item.color,...metadata(item)};
 });
 const ids=items=>new Set(items.map(item=>item.id));if(ids(accounts).size!==accounts.length||ids(categories).size!==categories.length)financeProblem('finance_invalid');
 const accountIds=ids(accounts),categoryIds=ids(categories);
 const expenses=input.expenses.map(item=>{
  if(!item||!financeDate(item.date)||!Number.isSafeInteger(item.amountMinor)||item.amountMinor<1||item.amountMinor>FINANCE_MAX_MINOR||!FINANCE_CURRENCIES.includes(item.currency)||!accountIds.has(item.accountId)||!categoryIds.has(item.categoryId))financeProblem('finance_invalid');
  return {id:financeId(item.id),date:item.date,amountMinor:item.amountMinor,currency:item.currency,accountId:item.accountId,categoryId:item.categoryId,merchant:financeText(item.merchant||'',120),note:financeText(item.note||'',1000),createdAt:financeStamp(item.createdAt),updatedAt:financeStamp(item.updatedAt),...(item.deletedAt?{deletedAt:financeStamp(item.deletedAt)}:{})};
 });
 const rules=input.rules||[];
 if(!Array.isArray(rules)||rules.length>300)financeProblem('finance_invalid');
 const normalizedRules=rules.map(item=>{if(!item||!categoryIds.has(item.categoryId))financeProblem('finance_invalid');return {id:financeId(item.id),pattern:financeText(item.pattern,120,true),categoryId:item.categoryId};});
 if(ids(expenses).size!==expenses.length||ids(normalizedRules).size!==normalizedRules.length||input.defaultAccountId&&!accountIds.has(input.defaultAccountId))financeProblem('finance_invalid');
 return {version:1,currency:input.currency,...(input.defaultAccountId?{defaultAccountId:input.defaultAccountId}:{}),accounts,categories,expenses,rules:normalizedRules};
}
export const getFinance=state=>normalizeFinance(state.finance);
export const financeName=(item,language='ru')=>language==='en'&&item.nameEn?item.nameEn:item.name;
export function saveExpense(state,input,today,now=new Date().toISOString()){
 const finance=getFinance(state),existing=input.id?finance.expenses.find(item=>item.id===input.id):null;
 if(input.id&&!existing||existing?.deletedAt)financeProblem('finance_missing');
 if(!financeDate(input.date)||input.date>today)financeProblem('finance_date');
 const account=finance.accounts.find(item=>item.id===input.accountId),category=finance.categories.find(item=>item.id===input.categoryId);
 if(!account||!category||account.archivedAt&&existing?.accountId!==account.id||category.archivedAt&&existing?.categoryId!==category.id)financeProblem('finance_select');
 const expense={id:existing?.id||'expense:'+crypto.randomUUID(),date:input.date,amountMinor:parseExpenseAmount(input.amount),currency:input.currency,accountId:account.id,categoryId:category.id,merchant:input.merchant||'',note:input.note||'',createdAt:existing?.createdAt||now,updatedAt:now};
 return {...state,finance:normalizeFinance({...finance,currency:expense.currency,defaultAccountId:account.id,expenses:existing?finance.expenses.map(item=>item.id===expense.id?expense:item):[...finance.expenses,expense]})};
}
export function saveFinanceEntity(state,kind,input,now=new Date().toISOString()){
 if(!['accounts','categories'].includes(kind))financeProblem('finance_invalid');const finance=getFinance(state),existing=input.id?finance[kind].find(item=>item.id===input.id):null;
 if(input.id&&!existing)financeProblem('finance_missing');
 const item={...(existing||{}),...input,id:existing?.id||(kind==='accounts'?'account:':'category:')+crypto.randomUUID()};
 if(existing&&input.name!==existing.name)delete item.nameEn;
 const next={...finance,[kind]:existing?finance[kind].map(value=>value.id===item.id?item:value):[...finance[kind],item]};
 return {state:{...state,finance:normalizeFinance(next)},id:item.id};
}
export function archiveFinanceEntity(state,kind,id,now=new Date().toISOString()){
 if(!['accounts','categories'].includes(kind))financeProblem('finance_invalid');const finance=getFinance(state),existing=finance[kind].find(item=>item.id===id);if(!existing)financeProblem('finance_missing');
 if(!existing.archivedAt&&finance[kind].filter(item=>!item.archivedAt).length<=1)financeProblem('finance_last');
 return {...state,finance:{...finance,[kind]:finance[kind].map(item=>{if(item.id!==id)return item;if(item.archivedAt){const {archivedAt,...rest}=item;return rest;}return {...item,archivedAt:now};})}};
}
export function deleteExpense(state,id,restore=false,now=new Date().toISOString()){
 const finance=getFinance(state);if(!finance.expenses.some(item=>item.id===id))financeProblem('finance_missing');
 return {...state,finance:{...finance,expenses:finance.expenses.map(item=>{if(item.id!==id)return item;const {deletedAt,...rest}=item;return restore?{...rest,updatedAt:now}:{...item,deletedAt:now,updatedAt:now};})}};
}
export function filterExpenses(state,filters={}){
 const finance=getFinance(state),accounts=new Map(finance.accounts.map(item=>[item.id,item])),categories=new Map(finance.categories.map(item=>[item.id,item]));
 const query=String(filters.query||'').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 return finance.expenses.filter(item=>Boolean(item.deletedAt)===Boolean(filters.deleted)&&(!filters.month||item.date.slice(0,7)===filters.month)&&(!filters.accountId||item.accountId===filters.accountId)&&(!filters.categoryId||item.categoryId===filters.categoryId)&&(!filters.currency||item.currency===filters.currency)&&query.every(word=>[item.merchant,item.note,accounts.get(item.accountId)?.name,accounts.get(item.accountId)?.bank,categories.get(item.categoryId)?.name,item.currency].join(' ').toLocaleLowerCase().includes(word))).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id));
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
 const rows=filterExpenses(state,{...filters,month:'',deleted:false}),[year,month]=anchor.split('-').map(Number),start=year*12+month-1;
 return Array.from({length:6},(_,index)=>{const value=start-5+index,key=String(Math.floor(value/12)).padStart(4,'0')+'-'+String(value%12+1).padStart(2,'0');return {month:key,amountMinor:rows.filter(item=>item.date.startsWith(key)).reduce((sum,item)=>sum+item.amountMinor,0)};});
}
export function mergeFinanceData(current,incoming){
 if(current.finance===undefined&&incoming.finance===undefined)return {};
 if(current.finance===undefined)return {finance:normalizeFinance(incoming.finance)};
 const saved=normalizeFinance(current.finance);if(incoming.finance===undefined)return {finance:saved};const other=normalizeFinance(incoming.finance),merged={...saved};
 for(const key of ['accounts','categories','expenses','rules']){const items=new Map(other[key].map(item=>[item.id,item]));for(const item of saved[key])items.set(item.id,item);merged[key]=[...items.values()];}return {finance:normalizeFinance(merged)};
}
export const expenseTextKey=value=>String(value||'').toLocaleLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const expenseDuplicateKey=item=>[item.date,item.amountMinor,item.currency,item.accountId,expenseTextKey(item.merchant)].join('|');
export function saveExpenseBatch(state,inputs,today,{remember=true}={}){
 if(!Array.isArray(inputs)||!inputs.length||inputs.length>50)financeProblem('finance_invalid');
 let next=state;
 for(const input of inputs){next=saveExpense(next,input,today);if(remember){const pattern=expenseTextKey(input.merchant);if(pattern.length>=3&&pattern.length<=120){const finance=next.finance,old=finance.rules.find(item=>item.pattern===pattern);if(old)old.categoryId=input.categoryId;else if(finance.rules.length<300)finance.rules.push({id:'rule:'+crypto.randomUUID(),pattern,categoryId:input.categoryId});}}}
 return next;
}
export function financeIdsPreserved(before,after){if(before===undefined)return true;if(after===undefined)return false;return ['accounts','categories','expenses'].every(key=>before[key].every(item=>after[key].some(value=>value.id===item.id)));}
export function expenseCsv(state,filters,language='ru'){
 const finance=getFinance(state),accounts=new Map(finance.accounts.map(item=>[item.id,financeName(item,language)])),categories=new Map(finance.categories.map(item=>[item.id,financeName(item,language)]));
 const quote=value=>{let text=String(value??'');if(/^\s*[=+@-]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';};
 const rows=[language==='ru'?['Дата','Сумма','Валюта','Категория','Счёт','Место','Заметка']:['Date','Amount','Currency','Category','Account','Merchant','Note'],...filterExpenses(state,filters).map(item=>[item.date,expenseAmountText(item.amountMinor),item.currency,categories.get(item.categoryId),accounts.get(item.accountId),item.merchant,item.note])];
 return rows.map(row=>row.map(quote).join(';')).join('\r\n');
}
