import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTelegramJSON,filterRecords,mergeRecords} from '../dist/assets/core.js';
import {activeRecords,archiveProjection,updateArchiveRecord,trashArchiveRecord,restoreArchiveRecord,isTrashed} from '../dist/assets/records.js';
import {measurementSeries,checkupHistory} from '../dist/assets/tracking.js';
import {careEvents} from '../dist/assets/care.js';
import {createCloudArchive,enrichArchive,mergeLegacyArchive} from '../dist/assets/cloud.js';
import {ArchiveData} from '../worker/archive.js';
import {handleRequest} from '../worker/index.js';
import {authFixture} from './helpers/auth.mjs';
import {objectContext} from './helpers/r2.mjs';
const now='2026-05-10T10:00:00.000Z';
function sample(){
 const archive={schemaVersion:1,channel:{name:'Synthetic archive'},records:[
  {id:'health:1',messageId:'1',date:'2026-01-03',eventDate:'2026-01-02',title:'Test record',text:'Original text',topic:'tests',kind:'test',notes:'My note',saved:true,sourceUrl:'https://example.com/source',clinical:{date:'2026-01-02',findings:['Original finding']},attachments:[{name:'sample.png',type:'photo',url:'media/aaaaaaaaaaaaaaaaaaaaaaaa.png'}]},
  {id:'health:2',messageId:'2',date:'2026-02-02',eventDate:'2026-02-02',title:'Other record',text:'Other text',topic:'other',kind:'note',clinical:{},attachments:[]}
 ]};archive.records=parseTelegramJSON(archive).records;return archive;
}
const input=record=>({title:record.title,topic:record.topic,kind:record.kind,eventDate:record.eventDate,text:record.text,notes:record.notes,clinical:record.clinical});
test('record editing preserves identity, original posting date, source links and files',()=>{
 const before=sample(),record=before.records[0],edited=updateArchiveRecord(before,record.id,{...input(record),title:'Corrected',eventDate:'2026-01-04',text:'Corrected text',notes:'New note',clinical:{date:'2026-01-04',findings:'First finding\nSecond finding',recommendations:'Follow up'}},now);
 const next=edited.records[0];assert.equal(next.title,'Corrected');assert.equal(next.eventDate,'2026-01-04');assert.equal(next.text,'Corrected text');assert.equal(next.notes,'New note');assert.deepEqual(next.clinical.findings,['First finding','Second finding']);
 for(const key of ['id','messageId','date','sourceUrl','attachments','saved'])assert.deepEqual(next[key],record[key]);
 assert.equal(next.editedAt,now);assert.equal(next.contentEditedAt,now);assert.equal(before.records[0].text,'Original text');assert.deepEqual(edited.records[1],before.records[1]);
});
test('invalid edits leave the record unchanged and notes-only edits keep derived summaries current',()=>{
 const state=sample(),record=state.records[0];for(const patch of [{title:''},{eventDate:'2026-02-30'},{eventDate:'2026-13-01'},{clinical:{findings:Array(61).fill('x')}},{topic:'unknown'}])assert.throws(()=>updateArchiveRecord(state,record.id,{...input(record),...patch},now));
 const edited=updateArchiveRecord(state,record.id,{...input(record),notes:'Only a note',clinical:{findings:['Original finding'],date:'2026-01-02',clinic:'',clinician:''}},now);
 assert.equal(edited.records[0].contentEditedAt,undefined);assert.equal(state.records[0].notes,'My note');
});
test('Trash preserves source records and exact attachment references and restores all content',()=>{
 const state=sample(),trashed=trashArchiveRecord(state,'health:1',now);assert.equal(trashed.records.length,2);assert.equal(activeRecords(trashed).length,1);assert.equal(filterRecords(trashed.records,{query:'Original text'}).length,0);
 assert.equal(filterRecords(trashed.records,{query:'Original text',includeDeleted:true}).length,1);assert.equal(isTrashed(trashed.records[0]),true);
 assert.deepEqual(restoreArchiveRecord(trashed,'health:1'),state);assert.throws(()=>updateArchiveRecord(trashed,'health:1',input(state.records[0]),now),/Restore/);
});
test('deleted sources disappear from measurements, visits, care history and generated narrative',()=>{
 const state=sample();state.measurements=[{metric:'ferritin',date:'2026-01-02',value:30,unit:'ng/mL',sourceId:1}];state.checkups=[{checkup:'dermatologist',date:'2026-01-02',sourceIds:[1]},{checkup:'neurologist',date:'2026-02-02',sourceIds:[1,2]}];
 state.careEvents=[{id:'dose',item:'influenza',status:'done',date:'2026-01-02',sourceId:'health:1'}];state.overview=[{text:'A source summary',sourceIds:[1]}];state.treatments=[{name:'Synthetic treatment',sourceIds:[1,2]}];state.topicProfiles={tests:[{text:'Summary',sourceIds:[1]}]};state.labPanels=[{rows:[{sourceId:1,value:'30'},{sourceId:2,value:'40'}]}];state.checkupPlans={dermatologist:{doctorPlan:'Source plan',doctorPlanRu:'План',planSourceIds:[1]}};
 const trashed=trashArchiveRecord(state,'health:1',now),view=archiveProjection(trashed);assert.equal(measurementSeries(trashed,'ferritin').length,0);assert.equal(checkupHistory(trashed,'dermatologist').length,0);assert.deepEqual(checkupHistory(trashed,'neurologist')[0].sourceIds,[2]);assert.equal(careEvents(trashed).length,0);
 assert.deepEqual(view.overview,[]);assert.deepEqual(view.treatments,[]);assert.deepEqual(view.topicProfiles.tests,[]);assert.equal(view.labPanels[0].rows.length,1);assert.equal(view.checkupPlans.dermatologist.doctorPlan,undefined);
 const restored=restoreArchiveRecord(trashed,'health:1');assert.equal(measurementSeries(restored,'ferritin').length,1);assert.equal(careEvents(restored).length,1);assert.equal(archiveProjection(restored).overview.length,1);
});
test('editing source content suppresses outdated narrative without changing unrelated results',()=>{
 const state=sample();state.overview=[{text:'Old summary',sourceIds:[1]},{text:'Other summary',sourceIds:[2]}];
 const edited=updateArchiveRecord(state,'health:1',{...input(state.records[0]),text:'Corrected source'},now);assert.deepEqual(archiveProjection(edited).overview,[state.overview[1]]);
});
test('backup, reimport and source enrichment cannot resurrect a trashed record or overwrite edited clinical data',()=>{
 const seed=sample(),edited=updateArchiveRecord(seed,'health:1',{...input(seed.records[0]),clinical:{findings:['Corrected finding']}},now),trashed=trashArchiveRecord(edited,'health:1',now);
 const backup=parseTelegramJSON(JSON.parse(JSON.stringify(trashed)));assert.equal(isTrashed(backup.records[0]),true);
 assert.equal(isTrashed(mergeRecords(trashed.records,seed.records).records[0]),true);
 assert.equal(isTrashed(mergeLegacyArchive(trashed,seed,'2026-05-10').records[0]),true);
 const enriched=enrichArchive(seed,trashed);assert.equal(isTrashed(enriched.records[0]),true);assert.deepEqual(enriched.records[0].clinical.findings,['Corrected finding']);
});
test('record edits, deleting the last active record and restoring persist across R2 object restarts',async()=>{
 const state=sample();state.records=state.records.slice(0,1);const f=await authFixture({seed:state}),origin='https://healthrecords.ayaijan.com',{cookie}=await f.login();
 const fetchImpl=(path,options={})=>handleRequest(new Request(origin+path,{...options,headers:{...Object.fromEntries(new Headers(options.headers)),Cookie:cookie,Origin:origin}}),f.env);
 const a=createCloudArchive({origin,fetchImpl});let loaded=await a.load();loaded=updateArchiveRecord(loaded,'health:1',{...input(loaded.records[0]),text:'Edited on device A'},now);await a.save(loaded);await a.save(trashArchiveRecord(loaded,'health:1',now));
 const restarted=new ArchiveData(objectContext(f.dataStorage),f.env);f.env.ARCHIVE_DATA.get=()=>({fetch:request=>restarted.fetch(request)});const b=createCloudArchive({origin,fetchImpl}),remote=await b.load();assert.equal(remote.records[0].text,'Edited on device A');assert.equal(activeRecords(remote).length,0);assert.equal(remote.records.length,1);
 await assert.rejects(b.save({...remote,records:[]}),error=>error.status===400);
 await b.save(restoreArchiveRecord(remote,'health:1'));assert.equal(activeRecords(await a.load()).length,1);assert.deepEqual((await a.load()).records[0].attachments,state.records[0].attachments);
});
