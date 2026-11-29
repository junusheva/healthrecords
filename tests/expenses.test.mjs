import test from 'node:test';
import assert from 'node:assert/strict';
import {financeDefaults,normalizeFinance,parseExpenseAmount,expenseAmountText,getFinance,saveExpense,saveExpenseBatch,saveFinanceEntity,archiveFinanceEntity,deleteExpense,filterExpenses,expenseTotals,expenseBreakdown,expenseMonths,mergeFinanceData,expenseCsv} from '../dist/assets/expenses.js';
import {financeSummary,financeTargetBalance,financeMonthSeries} from '../dist/assets/expenses.js';
import {parseExpenseText} from '../dist/assets/expenses-text.js';
import {mergeLegacyArchive,enrichArchive,createCloudArchive} from '../dist/assets/cloud.js';
import {ArchiveData} from '../worker/archive.js';
import {handleRequest} from '../worker/index.js';
import {authFixture} from './helpers/auth.mjs';
import {objectContext} from './helpers/r2.mjs';
const today='2026-11-29',stamp='2026-11-29T10:00:00Z',origin='https://healthrecords.ayaijan.com';
const sample=()=>({schemaVersion:1,channel:{name:'Synthetic archive'},records:[{id:'health:1',messageId:'1',origin:'telegram',title:'Original record',text:'Original text',notes:'Keep this note',saved:false,attachments:[],date:'2026-01-01'}]});
const input=(overrides={})=>({date:'2026-11-28',amount:'1250,50',currency:'KZT',accountId:'account:cash',categoryId:'category:groceries',merchant:'Test market',note:'',...overrides});
function card(state,name='Kaspi',bank='Kaspi'){return saveFinanceEntity(state,'accounts',{name,bank,type:'card',currency:'KZT',last4:'1234'});}
test('amounts use exact minor units and reject invalid or ambiguous numeric formats',()=>{
 for(const [value,expected]of [['1 250,50',125050],['1\u202f250.05',125005],['0.01',1],['999999999.99',99999999999]])assert.equal(parseExpenseAmount(value),expected);
 assert.equal(parseExpenseAmount('0.1')+parseExpenseAmount('0.2'),30);assert.equal(expenseAmountText(125005),'1250.05');
 for(const invalid of ['0','-1','1e3','1.234','1,200.50','NaN','1000000000','',null])assert.throws(()=>parseExpenseAmount(invalid),/finance_amount/);
});
test('create, edit and recoverable deletion retain clinical records, IDs and original timestamps',()=>{
 const original=sample(),created=saveExpense(original,input(),today,stamp),expense=created.finance.expenses[0];assert.equal(original.finance,undefined);assert.deepEqual(created.records,original.records);
 const changed=saveExpense(created,input({id:expense.id,amount:'1600'}),today,'2026-11-29T11:00:00Z');assert.equal(changed.finance.expenses[0].id,expense.id);assert.equal(changed.finance.expenses[0].createdAt,stamp);
 const deleted=deleteExpense(changed,expense.id);assert.equal(filterExpenses(deleted).length,0);assert.equal(filterExpenses(deleted,{deleted:true}).length,1);assert.equal(deleted.finance.expenses.length,1);
 assert.equal(filterExpenses(deleteExpense(deleted,expense.id,true))[0].amountMinor,160000);assert.deepEqual(deleted.records,original.records);
});
test('dates, references, currencies and saved finance data are validated',()=>{
 for(const date of ['2026-02-30','2026-13-01','2026-11-30','invalid'])assert.throws(()=>saveExpense(sample(),input({date}),today),/finance_date/);
 assert.equal(saveExpense(sample(),input({date:'2024-02-29'}),today).finance.expenses.length,1);
 assert.throws(()=>saveExpense(sample(),input({categoryId:'unknown'}),today),/finance_select/);
 assert.throws(()=>saveExpense(sample(),input({currency:'XXX'}),today),/finance_invalid/);
 const saved=saveExpense(sample(),input(),today);saved.finance.expenses[0].amountMinor=1.1;assert.throws(()=>normalizeFinance(saved.finance),/finance_invalid/);
});
test('account and category editing preserves history; archiving is reversible and keeps one active choice',()=>{
 const added=card(sample()),state=saveExpense(added.state,input({accountId:added.id}),today),id=state.finance.expenses[0].id;
 const archived=archiveFinanceEntity(state,'accounts',added.id);assert.equal(archived.finance.expenses[0].accountId,added.id);assert.throws(()=>saveExpense(archived,input({accountId:added.id}),today),/finance_select/);
 assert.equal(saveExpense(archived,input({id,accountId:added.id}),today).finance.expenses.length,1);
 assert.equal(archiveFinanceEntity(archived,'accounts',added.id).finance.accounts.find(item=>item.id===added.id).archivedAt,undefined);
 assert.throws(()=>archiveFinanceEntity(sample(),'accounts','account:cash'),/finance_last/);
 const renamed=saveFinanceEntity(state,'categories',{id:'category:groceries',name:'Food at home',color:'#527ca4'}).state;assert.equal(renamed.finance.categories[0].nameEn,undefined);assert.equal(renamed.finance.expenses[0].categoryId,'category:groceries');
});
test('filters, category totals and month charts never combine currencies',()=>{
 let state=saveExpense(sample(),input({amount:'100',merchant:'Market one'}),today);state=saveExpense(state,input({amount:'200',currency:'USD',merchant:'Market two'}),today);state=saveExpense(state,input({date:'2026-10-10',amount:'50',categoryId:'category:transport',merchant:'Taxi'}),today);
 const rows=filterExpenses(state,{month:'2026-11'});assert.deepEqual(expenseTotals(rows).map(item=>[item.currency,item.amountMinor]),[['KZT',10000],['USD',20000]]);
 assert.equal(filterExpenses(state,{query:'market one',currency:'KZT',accountId:'account:cash',categoryId:'category:groceries'}).length,1);
 assert.equal(expenseBreakdown(rows,'categoryId','USD')[0].amountMinor,20000);
 const months=expenseMonths(state,{currency:'KZT'},'2026-11');assert.equal(months.length,6);assert.equal(months.at(-1).amountMinor,10000);assert.equal(months.at(-2).amountMinor,5000);assert.throws(()=>expenseMonths(state,{},'2026-11'),/finance_invalid/);
});
test('Russian and English natural text parses dates, currencies, categories, accounts and multiple expenses',()=>{
 const parsed=parseExpenseText(sample(),'Вчера продукты 8500 тенге с Kaspi, такси 1200 наличными\nСегодня аптека 1 250,50 сом с MBank',today);
 assert.deepEqual(parsed.rows.map(row=>[row.date,row.amount,row.currency,row.categoryId,row.accountId]),[['2026-11-28','8500.00','KZT','category:groceries','new:kaspi'],['2026-11-28','1200.00','KZT','category:transport','account:cash'],['2026-11-29','1250.50','KGS','category:health','new:mbank']]);
 assert.deepEqual(parsed.proposedAccounts.map(item=>item.name),['Kaspi','MBank']);assert.equal(sample().finance,undefined);
 const english=parseExpenseText(sample(),'Yesterday coffee 3.50 USD with Kaspi; taxi 1200 cash',today);assert.equal(english.rows[0].amount,'3.50');assert.equal(english.rows[0].date,'2026-11-28');assert.equal(english.rows[1].categoryId,'category:transport');
});
test('date headers, named months, decimals and thousands abbreviations are distinguished',()=>{
 const parsed=parseExpenseText(sample(),'Вчера с Kaspi:\nкофе 3к\nтакси 1,5 тыс\n13 ноября аптека 900\n28.11.2026 продукты 1200\nкофе 3.10 USD',today);
 assert.equal(parsed.rows.length,5);assert.equal(parsed.rows[0].amount,'3000.00');assert.equal(parsed.rows[1].amount,'1500.00');assert.equal(parsed.rows[1].accountId,'new:kaspi');assert.equal(parsed.rows[2].date,'2026-11-13');assert.equal(parsed.rows[3].date,'2026-11-28');assert.equal(parsed.rows[4].amount,'3.10');
 const sentences=parseExpenseText(sample(),'Вчера\nКофе 900. Такси 1200. Продукты 1,5 тыс. тенге',today);assert.equal(sentences.rows.length,3);assert.ok(sentences.rows.every(row=>row.date==='2026-11-28'));assert.equal(sentences.rows[2].amount,'1500.00');
});
test('text parsing flags uncertain amounts, unknown descriptions, future dates and non-expense transfers',()=>{
 const parsed=parseExpenseText(sample(),'кофе\nзавтра такси 1000\nперевод 3000\nчто-то 100\nужин 500 + 600',today);
 assert.ok(parsed.rows[0].warnings.includes('amount_missing'));assert.equal(parsed.rows[0].amount,'');assert.ok(parsed.rows[1].warnings.includes('date_invalid'));assert.equal(parsed.rows[2].unsupported,true);assert.ok(parsed.rows[3].warnings.includes('category_default'));assert.ok(parsed.rows[4].warnings.includes('amount_ambiguous'));assert.equal(parsed.rows[4].amount,'');
});
test('card matching resolves aliases and last four digits, but does not choose between ambiguous cards',()=>{
 let added=card(sample(),'Travel card','Kaspi'),state=added.state;const first=added.id;added=card(state,'Daily card','Kaspi');state=saveFinanceEntity(added.state,'accounts',{id:added.id,last4:'5678'}).state;
 const ambiguous=parseExpenseText(state,'кофе 1000 с Kaspi',today).rows[0];assert.equal(ambiguous.accountId,'');assert.ok(ambiguous.warnings.includes('account_ambiguous'));
 const exact=parseExpenseText(state,'кофе 1000 с Travel card',today).rows[0];assert.equal(exact.accountId,first);assert.equal(exact.amount,'1000.00');
 assert.equal(parseExpenseText(state,'кофе 1000 карта 1234',today).rows[0].accountId,first);assert.equal(parseExpenseText(state,'кофе 1234',today).rows[0].accountId,'account:cash');
 const dollars=saveExpense(state,input({currency:'USD',amount:'10'}),today);assert.equal(parseExpenseText(dollars,'кофе 1000 с Travel card',today).rows[0].currency,'KZT');assert.equal(parseExpenseText(dollars,'USD с Travel card:\nкофе 10',today).rows[0].currency,'USD');
});
test('batch save remembers corrected categories and flags duplicates without saving automatically',()=>{
 let state=saveExpenseBatch(sample(),[input({merchant:'Small shop',categoryId:'category:health',amount:'100'})],today);assert.equal(state.finance.rules.length,1);
 const parsed=parseExpenseText(state,'28.11.2026 Small shop 100\n28.11.2026 Small shop 100',today);assert.equal(parsed.rows[0].categoryId,'category:health');assert.equal(parsed.rows[0].duplicate,true);assert.equal(parsed.rows[1].duplicate,true);assert.equal(state.finance.expenses.length,1);
 assert.throws(()=>saveExpenseBatch(state,[input(),input({amount:'invalid'})],today),/finance_amount/);assert.equal(state.finance.expenses.length,1);
 state=saveExpenseBatch(state,[input({merchant:'Unknown',amount:'50'})],today,{remember:false});assert.equal(state.finance.rules.length,1);
});
test('backups and source enrichment preserve financial edits and deletion markers',()=>{
 const saved=saveExpense(sample(),input(),today),id=saved.finance.expenses[0].id,deleted=deleteExpense(saved,id),backup=saveExpense(saved,input({merchant:'Second expense'}),today);
 const merged={...deleted,...mergeFinanceData(deleted,backup)};assert.equal(merged.finance.expenses.length,2);assert.ok(merged.finance.expenses.find(item=>item.id===id).deletedAt);
 assert.deepEqual(enrichArchive(sample(),deleted).finance,deleted.finance);assert.deepEqual(mergeLegacyArchive(deleted,sample(),today).finance,deleted.finance);assert.deepEqual(mergeFinanceData(sample(),sample()),{});
});
test('CSV is quoted, uses exact decimals and neutralizes spreadsheet formulas',()=>{
 const state=saveExpense(sample(),input({merchant:'=SUM(A1:A2)',note:'Some "quoted"; text\nnext line'}),today),csv=expenseCsv(state,{},'ru');assert.match(csv,/"Сумма"/);assert.match(csv,/"1250.50"/);assert.match(csv,/'=SUM/);assert.match(csv,/""quoted""/);assert.equal(csv.split('\r\n').length,2);
});
test('R2 persists expenses and learned rules across restarts; stale saves and loss of finance IDs are blocked',async()=>{
 const f=await authFixture({seed:sample()}),{cookie}=await f.login(),fetchImpl=(path,options={})=>handleRequest(new Request(origin+path,{...options,headers:{...Object.fromEntries(new Headers(options.headers)),Cookie:cookie,Origin:origin}}),f.env),a=createCloudArchive({origin,fetchImpl}),b=createCloudArchive({origin,fetchImpl});
 const original=await a.load();await b.load();const state=saveExpenseBatch(original,[input()],today);await a.save(state);await assert.rejects(b.save(original),error=>error.status===409);
 const restarted=new ArchiveData(objectContext(f.dataStorage),f.env);f.env.ARCHIVE_DATA.get=()=>({fetch:request=>restarted.fetch(request)});
 const reloaded=await b.load();assert.equal(reloaded.finance.expenses[0].amountMinor,125050);assert.equal(reloaded.finance.rules.length,1);assert.equal(reloaded.records[0].notes,'Keep this note');
 const {finance,...missing}=reloaded;await assert.rejects(b.save(missing),error=>error.status===409);const dropped=structuredClone(reloaded);dropped.finance.expenses=[];await assert.rejects(b.save(dropped),error=>error.status===409);
 const invalid=structuredClone(reloaded);invalid.finance.expenses[0].amountMinor=-1;await assert.rejects(b.save(invalid),error=>error.status===400);
 assert.equal((await handleRequest(f.makeRequest('/api/archive'),f.env)).status,401);assert.equal(JSON.parse(new TextDecoder().decode(f.bucket.objects.get('archive/state.json').bytes)).state.finance.expenses.length,1);
});
test('legacy expense archives migrate without changing amounts, identities, notes or medical data',()=>{
 const state=saveExpense(sample(),input(),today),legacy=structuredClone(state.finance);legacy.version=1;legacy.categories=legacy.categories.filter(item=>item.kind==='expense').map(({kind,...item})=>item);legacy.expenses=legacy.expenses.map(({kind,direction,...item})=>item);delete legacy.goals;delete legacy.investments;
 const migrated=normalizeFinance(legacy);assert.equal(migrated.version,2);assert.equal(migrated.expenses[0].id,state.finance.expenses[0].id);assert.equal(migrated.expenses[0].amountMinor,125050);assert.equal(migrated.expenses[0].kind,'expense');assert.equal(migrated.expenses[0].direction,'out');assert.ok(migrated.categories.some(item=>item.kind==='income'));assert.equal(legacy.version,1);
});
test('income, expenses and internal saving or investment flows remain separate in totals and charts',()=>{
 let state=sample();for(const data of [{kind:'income',amount:'5000',categoryId:'category:salary'},{kind:'expense',amount:'1000'},{kind:'saving',amount:'2000',categoryId:'category:saving'},{kind:'saving',direction:'out',amount:'500',categoryId:'category:saving'},{kind:'investment',amount:'1000',categoryId:'category:investment'},{kind:'investment',direction:'out',amount:'200',categoryId:'category:investment'},{kind:'income',amount:'10',currency:'USD',categoryId:'category:gift'}])state=saveExpense(state,input(data),today);
 const summary=financeSummary(filterExpenses(state)),kzt=summary.find(item=>item.currency==='KZT');assert.equal(kzt.incomeMinor,500000);assert.equal(kzt.expenseMinor,100000);assert.equal(kzt.savingMinor,150000);assert.equal(kzt.investmentMinor,80000);assert.equal(kzt.netMinor,400000);assert.equal(kzt.freeFlowMinor,170000);assert.equal(summary.find(item=>item.currency==='USD').incomeMinor,1000);
 assert.equal(filterExpenses(state,{kind:'income'}).length,2);const months=financeMonthSeries(state,{currency:'KZT'},'2026-11');assert.equal(months.at(-1).incomeMinor,500000);assert.equal(months.at(-1).savingMinor,150000);
});
test('savings goals combine opening amounts and later flows without counting earlier history twice',()=>{
 const goal=saveFinanceEntity(sample(),'goals',{name:'Trip',currency:'KZT',target:'10000',opening:'500',openingDate:'2026-11-20'},stamp),goalId=goal.id;let state=goal.state;
 for(const data of [{date:'2026-11-19',amount:'100'},{date:'2026-11-21',amount:'1000'},{date:'2026-11-22',amount:'200',direction:'out'}])state=saveExpense(state,input({...data,kind:'saving',goalId,categoryId:'category:saving'}),today);
 assert.equal(financeTargetBalance(state,'goals',goalId),130000);const withdrawal=state.finance.expenses.at(-1);assert.equal(financeTargetBalance(deleteExpense(state,withdrawal.id),'goals',goalId),150000);assert.equal(financeTargetBalance(deleteExpense(deleteExpense(state,withdrawal.id),withdrawal.id,true),'goals',goalId),130000);
 const zero=saveFinanceEntity(sample(),'goals',{name:'All history',currency:'KZT',target:'5000',opening:'0',openingDate:today},stamp);state=saveExpense(zero.state,input({kind:'saving',goalId:zero.id,categoryId:'category:saving',date:'2026-11-10',amount:'100'}),today);assert.equal(financeTargetBalance(state,'goals',zero.id),10000);
});
test('investment capital and dated manual valuations are independent, validated and recoverable',()=>{
 const asset=saveFinanceEntity(sample(),'investments',{name:'ETF',currency:'USD',type:'fund',opening:'100',openingDate:'2026-11-20',valuation:'140',valuationDate:today},stamp);let state=saveExpense(asset.state,input({kind:'investment',investmentId:asset.id,currency:'USD',amount:'50',categoryId:'category:investment'}),today);state=saveExpense(state,input({kind:'investment',direction:'out',investmentId:asset.id,currency:'USD',amount:'20',categoryId:'category:investment'}),today);
 assert.equal(financeTargetBalance(state,'investments',asset.id),13000);assert.equal(state.finance.investments[0].valuationMinor,14000);state=saveFinanceEntity(state,'investments',{id:asset.id,valuation:'0',valuationDate:today},stamp).state;assert.equal(state.finance.investments[0].valuationMinor,0);assert.equal(financeTargetBalance(state,'investments',asset.id),13000);
 assert.throws(()=>saveExpense(state,input({kind:'investment',investmentId:asset.id,currency:'KZT',categoryId:'category:investment'}),today),/finance_target/);
 assert.throws(()=>saveFinanceEntity(state,'investments',{id:asset.id,valuation:'10',valuationDate:'2026-12-01'},stamp),/finance_date/);
 state=archiveFinanceEntity(state,'investments',asset.id);assert.throws(()=>saveExpense(state,input({kind:'investment',investmentId:asset.id,currency:'USD',categoryId:'category:investment'}),today),/finance_target/);assert.equal(state.finance.expenses.length,2);
});
test('text entry routes mixed income, expenses, savings goals and investment assets automatically',()=>{
 let created=saveFinanceEntity(sample(),'goals',{name:'Отпуск',currency:'KZT',target:'100000',opening:'0',openingDate:today},stamp),state=created.state,goalId=created.id;created=saveFinanceEntity(state,'investments',{name:'ETF',currency:'USD',type:'fund',opening:'0',openingDate:today},stamp);state=created.state;
 const parsed=parseExpenseText(state,'Зарплата 300000 тенге наличными\nКофе 900 тенге наличными\nОтложила в Отпуск 20000 тенге наличными\nВложила в ETF 100 USD наличными',today);
 assert.deepEqual(parsed.rows.map(row=>row.kind),['income','expense','saving','investment']);assert.equal(parsed.rows[0].categoryId,'category:salary');assert.equal(parsed.rows[2].goalId,goalId);assert.equal(parsed.rows[3].investmentId,created.id);assert.ok(parsed.rows.every(row=>!row.unsupported));state=saveExpenseBatch(state,parsed.rows,today);assert.equal(state.finance.expenses.length,4);assert.equal(financeTargetBalance(state,'goals',goalId),2000000);
});
test('income refunds and dividends are not expenses; savings withdrawals are not income',()=>{
 const parsed=parseExpenseText(sample(),'Возврат за кофе 900\nДивиденды ETF 10 USD\nСняла с накоплений 5000 тенге\nПеревод 1000',today);assert.deepEqual(parsed.rows.map(row=>row.kind),['income','income','saving','expense']);assert.equal(parsed.rows[0].categoryId,'category:refund');assert.equal(parsed.rows[1].categoryId,'category:interest');assert.equal(parsed.rows[2].direction,'out');assert.equal(parsed.rows[3].unsupported,true);
 const header=parseExpenseText(sample(),'Поступления:\nФриланс 5000',today);assert.equal(header.rows.length,1);assert.equal(header.rows[0].kind,'income');assert.equal(header.rows[0].categoryId,'category:freelance');
 assert.equal(parseExpenseText(sample(),'Кофе 900',today,{defaultKind:'saving'}).rows[0].kind,'expense');
});
test('backups keep savings goals, investment values and typed categories; CSV identifies every flow',()=>{
 const goal=saveFinanceEntity(sample(),'goals',{name:'Trip',currency:'KZT',target:'10000',opening:'0',openingDate:today},stamp),state=saveExpense(goal.state,input({kind:'saving',goalId:goal.id,categoryId:'category:saving',amount:'500'}),today),archived=archiveFinanceEntity(state,'goals',goal.id),merged={...archived,...mergeFinanceData(archived,state)};
 assert.equal(merged.finance.goals.length,1);assert.ok(merged.finance.goals[0].archivedAt);assert.equal(merged.finance.expenses[0].kind,'saving');assert.equal(enrichArchive(sample(),merged).finance.goals[0].id,goal.id);const csv=expenseCsv(state,{},'ru');assert.match(csv,/"Тип"/);assert.match(csv,/"Накопления"/);assert.match(csv,/"Пополнение"/);assert.match(csv,/"Trip"/);assert.match(csv,/"500.00"/);
});
test('all financial data persists in R2; missing goal IDs and malformed flows are rejected',async()=>{
 const f=await authFixture({seed:sample()}),{cookie}=await f.login(),fetchImpl=(path,options={})=>handleRequest(new Request(origin+path,{...options,headers:{...Object.fromEntries(new Headers(options.headers)),Cookie:cookie,Origin:origin}}),f.env),a=createCloudArchive({origin,fetchImpl});let state=await a.load();const goal=saveFinanceEntity(state,'goals',{name:'Trip',currency:'KZT',target:'10000',opening:'0',openingDate:today},stamp);state=saveExpenseBatch(goal.state,[input({kind:'income',categoryId:'category:salary',amount:'1000'}),input({kind:'saving',categoryId:'category:saving',amount:'100'})],today);await a.save(state);
 const restarted=new ArchiveData(objectContext(f.dataStorage),f.env);f.env.ARCHIVE_DATA.get=()=>({fetch:request=>restarted.fetch(request)});state=await a.load();assert.equal(state.finance.version,2);assert.equal(state.finance.goals[0].id,goal.id);assert.deepEqual(state.finance.expenses.map(item=>item.kind),['income','saving']);assert.equal(state.records[0].notes,'Keep this note');
 const dropped=structuredClone(state);dropped.finance.goals=[];await assert.rejects(a.save(dropped),error=>error.status===409);const malformed=structuredClone(state);malformed.finance.expenses[0].direction='out';await assert.rejects(a.save(malformed),error=>error.status===400);assert.equal((await a.load()).finance.expenses.length,2);
});
