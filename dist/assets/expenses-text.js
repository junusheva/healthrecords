import {getFinance,financeDate,parseExpenseAmount,expenseAmountText,expenseTextKey,expenseDuplicateKey} from './expenses.js';

const EXPENSE_BANKS=[['kaspi','Kaspi',/каспи|kaspi/iu],['halyk','Halyk',/халык|халик|halyk/iu],['mbank','MBank',/мбанк|мбэнк|mbank|m\s?bank/iu],['optima','Optima',/оптима|optima/iu],['demir','Demir',/демир|demir/iu],['freedom','Freedom',/фридом|freedom/iu],['revolut','Revolut',/револют|revolut/iu]];
const EXPENSE_MONEY=/\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d+)?(?:\s*(?:тыс(?:яч[аиу]?)?\.?|[кk])(?![\p{L}]))?/giu;
const EXPENSE_CURRENCY=[['KZT',/тенге|тг|kzt|₸/giu],['KGS',/сом(?:а|ов)?|kgs/giu],['USD',/usd|доллар(?:а|ов)?|\$/giu],['EUR',/eur|евро|€/giu],['RUB',/rub|руб(?:лей|ля|ль)?\.?|₽/giu],...['GBP','TRY','GEL','AED','CNY'].map(code=>[code,new RegExp(code,'giu')])];
const EXPENSE_CATEGORY_WORDS={
 groceries:/продукт|супермаркет|магнум|magnum|globus|глобус|овощ|фрукт|молоко|хлеб|grocer|supermarket/iu,
 dining:/кофе|кафе|ресторан|доставк|обед|ужин|завтрак|пицц|суши|coffee|cafe|restaurant|dining|wolt|glovo|yandex eats/iu,
 transport:/такси|транспорт|автобус|метро|бензин|парковк|проезд|taxi|uber|bus|petrol|parking|яндекс go|yandex go/iu,
 home:/аренд|квартир|коммунал|интернет|электр|свет|вода|мебел|rent|utilities|internet|furniture/iu,
 health:/аптек|лекарств|врач|клиник|анализ|стоматолог|терапи|психолог|pharmacy|doctor|clinic|medicine|dentist|therapy/iu,
 shopping:/одежд|обув|плать|косметик|покупк|shopping|clothes|shoes|cosmetic|wildberries|вайлдберриз|ozon/iu,
 sport:/спорт|зал|трениров|фитнес|кроссфит|бассейн|gym|fitness|crossfit|workout|swim/iu,
 leisure:/кино|театр|концерт|книг|развлеч|подписк|cinema|theater|concert|book|netflix|spotify/iu,
 travel:/отел|гостиниц|авиабил|самолет|путешеств|hotel|flight|travel|airbnb|booking/iu
};
const FINANCE_INCOME_WORDS={salary:/зарплат|salary|payroll/iu,freelance:/подработ|фриланс|freelance|проект/iu,gift:/подар|gift/iu,interest:/дивиденд|процент|dividend|interest/iu,refund:/возврат|refund/iu};
function financeTextKind(text,fallback){
 if(/зарплат|доход|поступлен|получил[аи]?|пришл[ои]|подарили|возврат|дивиденд|salary|income|received|payroll|refund|dividend/iu.test(text))return 'income';
 if(/накоплен|сбережен|отложил|копилк|savings|saved|save for/iu.test(text))return 'saving';
 if(/инвест|акци[йияю]|облигац|депозит|\betf\b|investment|invested|stocks?|bonds?|deposit|crypto|биткоин|bitcoin/iu.test(text))return 'investment';
 if(Object.values(EXPENSE_CATEGORY_WORDS).some(regex=>regex.test(text)))return 'expense';
 return fallback;
}
const financeTextTarget=(finance,kind,text)=>{const key=' '+expenseTextKey(text)+' ';return finance[kind==='saving'?'goals':'investments'].filter(item=>!item.archivedAt&&key.includes(' '+expenseTextKey(item.name)+' '));};
const expenseOffsetDate=(today,days)=>{const value=new Date(today+'T12:00:00Z');value.setUTCDate(value.getUTCDate()+days);return value.toISOString().slice(0,10);};
function expenseDateFromText(text,today){
 const year=today.slice(0,4),matches=[];let date=null;
 const take=(regex,convert,accept=()=>true)=>{for(const match of text.matchAll(regex)){if(!accept(match))continue;matches.push([match.index,match[0].length]);const next=convert(match);date=date!==null&&date!==next?'':next;}};
 take(/\b(\d{4})-(\d{2})-(\d{2})\b/g,m=>m[0]);
 take(/\b(\d{1,2})[./](\d{1,2})(?:[./](\d{2}|\d{4}))?\b/g,m=>(m[3]?(m[3].length===2?'20'+m[3]:m[3]):year)+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'),m=>Boolean(m[3])||Number(m[2])<=12&&/^\s*(?:(?:за|дата|date|on)\s*)?$/iu.test(text.slice(0,m.index)));
 const monthNames='января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря';
 take(new RegExp('(?<!\\d)(\\d{1,2})\\s+('+monthNames+')(?:\\s+(\\d{4}))?','giu'),m=>(m[3]||year)+'-'+String(monthNames.split('|').indexOf(m[2].toLocaleLowerCase())+1).padStart(2,'0')+'-'+m[1].padStart(2,'0'));
 take(/позавчера|day before yesterday|вчера|yesterday|сегодня|today|завтра|tomorrow/giu,m=>expenseOffsetDate(today,/позавчера|day before/iu.test(m[0])?-2:/вчера|yesterday/iu.test(m[0])?-1:/завтра|tomorrow/iu.test(m[0])?1:0));
 let masked=text;for(const [index,length]of matches)masked=masked.slice(0,index)+' '.repeat(length)+masked.slice(index+length);
 return {date,masked,found:matches.length>0};
}
function expenseCurrencies(text){
 const found=[];let masked=text;
 for(const [currency,regex]of EXPENSE_CURRENCY){regex.lastIndex=0;for(const match of text.matchAll(regex)){const before=text[match.index-1]||'',after=text[match.index+match[0].length]||'';if(/[\p{L}]/u.test(before)||/[\p{L}]/u.test(after))continue;found.push({currency,index:match.index,length:match[0].length});masked=masked.slice(0,match.index)+' '.repeat(match[0].length)+masked.slice(match.index+match[0].length);}}
 return {found,masked};
}
function expenseAccountFromText(text,finance,currency){
 const key=expenseTextKey(text),active=finance.accounts.filter(item=>!item.archivedAt),found=[];
 for(const account of active){const aliases=[account.name,account.nameEn,account.bank].filter(Boolean).map(expenseTextKey);const hits=aliases.filter(alias=>alias&&(' '+key+' ').includes(' '+alias+' '));if(account.last4&&new RegExp('(?:[*•xх]{2,}\\s*|(?:карта|карты|картой|card)\\s*)'+account.last4+'\\b','iu').test(text))hits.push('last4:'+account.last4);if(hits.length)found.push({account,score:Math.max(...hits.map(alias=>alias.length))});}
 const cash=/наличн(?:ыми|ые|ых|ой)?|наличкой|cash/iu.test(text),bank=EXPENSE_BANKS.find(([, ,regex])=>regex.test(text));
 if(cash)for(const account of active.filter(item=>item.type==='cash'))if(!found.some(x=>x.account.id===account.id))found.push({account,score:6});
 if(bank)for(const account of active.filter(item=>bank[2].test(item.name+' '+item.bank)))if(!found.some(x=>x.account.id===account.id))found.push({account,score:bank[1].length});
 found.sort((a,b)=>b.score-a.score);const candidates=found.filter(item=>item.score===found[0]?.score);
 const stripped=text.replace(/(?:карта|карты|картой|card)\s*[*•xх]*\s*\d{4}/giu,' ').replace(/наличн(?:ыми|ые|ых|ой)?|наличкой|cash/giu,' ');
 if(candidates.length>1||bank&&cash)return {accountId:'',masked:stripped,warning:'account_ambiguous',explicit:true};
 if(candidates.length===1){let merchant=stripped;for(const alias of [candidates[0].account.name,candidates[0].account.nameEn,candidates[0].account.bank].filter(Boolean)){const escaped=alias.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');merchant=merchant.replace(new RegExp(escaped,'giu'),' ');}if(bank)merchant=merchant.replace(bank[2],' ');return {accountId:candidates[0].account.id,masked:merchant,explicit:true};}
 if(bank||cash){const name=cash?'Наличные':bank[1],id='new:'+(cash?'cash':bank[0]);return {accountId:id,proposed:{id,name,...(cash?{nameEn:'Cash'}:{}),type:cash?'cash':'card',bank:cash?'':bank[1],last4:'',currency},masked:bank?stripped.replace(bank[2],' '):stripped,explicit:true};}
 if(/карт(?:ой|ы|а)|card/iu.test(text)){const cards=active.filter(item=>item.type==='card');return {accountId:cards.length===1?cards[0].id:'',masked:stripped,explicit:true,...(cards.length!==1?{warning:'account_ambiguous'}:{})};}
 const preferred=active.find(item=>item.id===finance.defaultAccountId)||(active.length===1?active[0]:null);
 return {accountId:preferred?.id||'',masked:stripped,explicit:false,...(!preferred?{warning:'account_missing'}:{})};
}
function expenseTextAmount(raw){const multiplier=/[kк]|тыс/iu.test(raw)?1000:1;return parseExpenseAmount(raw.replace(/\s*(?:тыс(?:яч[аиу]?)?\.?|[кk])\s*$/iu,''))*multiplier;}
function expenseSegments(text){
 const initial=text.replace(/(?<!тыс|руб|тг|г)\.\s+(?=\p{L})/giu,'\n').split(/\n+|;|,\s+(?!\d)/u).map(value=>value.trim()).filter(Boolean),result=[];
 for(const part of initial){const pieces=part.split(/\s+(?:и|and)\s+/iu);let buffer='';for(const piece of pieces){if(buffer&&[buffer,piece].every(value=>[...expenseDateFromText(value,'2026-01-01').masked.matchAll(EXPENSE_MONEY)].length>0)){result.push(buffer);buffer=piece;}else buffer=buffer?buffer+' и '+piece:piece;}if(buffer)result.push(buffer);}return result;
}
export function parseExpenseText(state,text,today,{defaultKind='expense'}={}){
 if(typeof text!=='string'||!text.trim()||text.length>6000||!financeDate(today))throw Error('expense_text');
 const finance=getFinance(state),rows=[],proposed=new Map(),seen=new Set(finance.expenses.filter(item=>!item.deletedAt).map(expenseDuplicateKey));
 let context={date:today,currency:finance.currency,accountId:null,currencyExplicit:false,kind:defaultKind};
 for(const sourceText of expenseSegments(text)){
  if(rows.length>=50)throw Error('expense_text_many');
  const dated=expenseDateFromText(sourceText,today),currencies=expenseCurrencies(dated.masked),explicitCurrency=[...new Set(currencies.found.map(item=>item.currency))];
  let currency=explicitCurrency[0]||context.currency;
  const account=expenseAccountFromText(currencies.masked,finance,currency);
  if(!explicitCurrency.length&&!context.currencyExplicit&&account.explicit)currency=finance.accounts.find(item=>item.id===account.accountId)?.currency||currency;
  if(account.proposed&&!proposed.has(account.proposed.id))proposed.set(account.proposed.id,account.proposed);
  const headerKind=({расходы:'expense',expense:'expense',expenses:'expense',поступления:'income',доходы:'income',income:'income',накопления:'saving',savings:'saving',инвестиции:'investment',investments:'investment'})[expenseTextKey(sourceText)];
  const kind=headerKind||financeTextKind(sourceText,context.kind),direction=['saving','investment'].includes(kind)&&/снял|забрал|вывел|продал|withdraw|sold|sell|снятие/iu.test(sourceText)?'out':kind==='expense'?'out':'in';
  const targetCandidates=['saving','investment'].includes(kind)?financeTextTarget(finance,kind,sourceText):[];let target=targetCandidates.length===1?targetCandidates[0]:null;
  if(target&&!explicitCurrency.length)currency=target.currency;
  let masked=account.masked.replace(/\b\d{1,2}:\d{2}\b/g,' ').replace(/(?:[*•xх]{2,}\s*|(?:карта|карты|картой|card)\s*)\d{4}\b/giu,' ');
  if(target){const escaped=target.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');masked=masked.replace(new RegExp(escaped,'giu'),' ');}
  const numbers=[...masked.matchAll(EXPENSE_MONEY)].filter(match=>!/[\d.,]/u.test(masked[match.index-1]||'')&&!/[\d.,]/u.test(masked[match.index+match[0].length]||'')&&!/^\s*(?:%|штук|шт\b|позици)/iu.test(masked.slice(match.index+match[0].length)));
  const headerRemainder=masked.replace(/(?:^|\s)(?:с|со|карта|карты|картой|with|from|card)(?=\s|$)/giu,' ').replace(/[\s:—–,.-]/gu,'');
  if(!numbers.length&&(headerKind||(/:\s*$/.test(sourceText)||!headerRemainder)&&(dated.found||explicitCurrency.length||account.explicit))){context={date:dated.found?dated.date:context.date,currency,accountId:account.explicit?account.accountId:context.accountId,currencyExplicit:explicitCurrency.length===1||context.currencyExplicit,kind};continue;}
  const warnings=[];let amount='';
  if(numbers.length===1){try{amount=expenseAmountText(expenseTextAmount(numbers[0][0]));parseExpenseAmount(amount);}catch{warnings.push('amount_invalid');}}
  else warnings.push(numbers.length?'amount_ambiguous':'amount_missing');
  if(dated.found)context.date=dated.date;if(explicitCurrency.length===1)context.currency=currency;
  const date=dated.found?dated.date:context.date;if(!financeDate(date)||date>today)warnings.push('date_invalid');
  if(explicitCurrency.length>1)warnings.push('currency_ambiguous');
  if(targetCandidates.length>1)warnings.push('target_ambiguous');if(target&&target.currency!==currency){target=null;warnings.push('target_currency');}
  if(account.warning)warnings.push(account.warning);
  const accountId=account.explicit?account.accountId:context.accountId||account.accountId;
  let merchant=masked;for(const match of [...numbers].reverse())merchant=merchant.slice(0,match.index)+' '+merchant.slice(match.index+match[0].length);
  merchant=merchant.replace(/(?:^|\s)(?:потратила|потратил|оплатила|оплатил|купила|купил|расходы?|spent|paid)(?=\s|$)/giu,' ').replace(/(?:^|\s)(?:с\s+карты|с\s+карта|картой|карта|карты|card|with|from)(?=\s|$)/giu,' ').replace(/^[\s:—–,.-]+|[\s:—–,.-]+$/gu,'').replace(/^(?:на|за|с|в|for|at)\s+/iu,'').replace(/\s+(?:на|за|с|в|по|with|from|for|at)$/iu,'').replace(/\s+/g,' ').trim().slice(0,120);
  const pattern=expenseTextKey(merchant),learned=finance.rules.find(item=>item.kind===kind&&item.pattern===pattern&&finance.categories.some(category=>category.id===item.categoryId&&!category.archivedAt));
  let category=learned?finance.categories.find(item=>item.id===learned.categoryId):finance.categories.find(item=>item.kind===kind&&!item.archivedAt&&[item.name,item.nameEn].filter(Boolean).some(name=>expenseTextKey(name)===pattern));
  if(!category)for(const [id,regex]of Object.entries(kind==='income'?FINANCE_INCOME_WORDS:kind==='expense'?EXPENSE_CATEGORY_WORDS:{}))if(regex.test(merchant)){category=finance.categories.find(item=>item.id==='category:'+id&&!item.archivedAt);if(category)break;}
  if(!category){category=finance.categories.find(item=>item.id==='category:'+({expense:'other',income:'income-other',saving:'saving',investment:'investment'}[kind])&&!item.archivedAt)||finance.categories.find(item=>item.kind===kind&&!item.archivedAt);if(kind==='expense'||kind==='income')warnings.push('category_default');}
  const unsupported=(/перевод|перевел|перевела|transfer/iu.test(sourceText)&&!['saving','investment'].includes(kind))||numbers.some(match=>/[-−]/u.test(masked[match.index-1]||''));
  if(unsupported)warnings.push('expense_only');
  const row={sourceText,kind,direction,date:date||'',amount,currency,accountId,categoryId:category?.id||'',...(kind==='saving'&&target?{goalId:target.id}:{}),...(kind==='investment'&&target?{investmentId:target.id}:{}),merchant:merchant||'',note:'',warnings,unsupported};
  if(amount){const key=expenseDuplicateKey({...row,amountMinor:parseExpenseAmount(amount)});row.duplicate=seen.has(key);seen.add(key);}
  rows.push(row);
 }
 if(!rows.length)throw Error('expense_text_empty');return {rows,proposedAccounts:[...proposed.values()].filter(item=>rows.some(row=>row.accountId===item.id))};
}
