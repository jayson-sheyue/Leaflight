const test=require('node:test'),assert=require('node:assert/strict'),ts=require('typescript'),fs=require('node:fs');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {requestForProvider,responseContent}=require('../src/ai.ts'),{initialDraft,previewRequest}=require('../src/generation.ts'),{coverage}=require('../src/furigana.ts'),{GenerationQueue}=require('../src/generation-jobs.ts');
const wrap=(v,p='deepseek')=>JSON.stringify(p==='gemini'||p==='vertex-express'?{candidates:[{finishReason:'STOP',content:{parts:[{thought:true,text:'ignore'},{text:JSON.stringify(v)}]}}]}:{choices:[{finish_reason:'stop',message:{content:JSON.stringify(v)}}]});
class Memory{
 constructor(){this.books=new Map();this.data=new Map();}
 async meta(k){return structuredClone(this.data.get(k));}async saveMeta(k,v){this.data.set(k,structuredClone(v));}async get(id){return structuredClone(this.books.get(id));}
 async finishGeneration(b,j){this.books.set(b.id,structuredClone(b));await this.saveMeta('generation-jobs',j);}
 async archiveChapter(id,n,c,j){const b=this.books.get(id);assert.equal(b.chapters.length,n);const {memory,...chapter}=c;b.chapters.push(structuredClone(chapter));b.series.memory=memory;await this.saveMeta('generation-jobs',j);}
 async repairReadings(id,c,r,j){const b=this.books.get(id),current=b.chapters.find(x=>x.id===c.id);assert.equal(current.text,c.text);current.readings=structuredClone(r);await this.saveMeta('generation-jobs',j);}
}
function setup(){const db=new Memory(),calls=[],ended=[],cancelled=[];let config={provider:'deepseek',model:'deepseek-flash'};const queue=new GenerationQueue(db,{begin:(id,c)=>(calls.push({begin:id,config:structuredClone(c)}),true),send:(session,id,model,body)=>calls.push({session,id,model,body:JSON.parse(body)}),end:id=>ended.push(id),cancel:id=>cancelled.push(id)},()=>{},()=>config);return {db,queue,calls,ended,cancelled,setConfig:c=>config=c,requests:()=>calls.filter(x=>x.id)};}
const story={title:'町',synopsis:'雨の話',chapterTitle:'雨',text:'町に雨が降ります。',readings:[{surface:'町',reading:'まち'}]};
const all=[{surface:'雨',reading:'あめ'},{surface:'降',reading:'ふ'}];
const draft={...initialDraft,mode:'standalone',language:'ja',level:'N1'};
test('provider adapters use official formats and reject truncation/refusal without leaking thought text',()=>{
 const raw=previewRequest({...initialDraft,totalChapters:2});
 const d=JSON.parse(requestForProvider(raw,'deepseek','deepseek-flash'));assert.equal(d.response_format.type,'json_object');assert.equal(d.thinking.type,'disabled');assert(d.messages[0].content.includes('JSON'));assert(!('store'in d));
 const o=JSON.parse(requestForProvider(raw,'openai','gpt-4.1-mini'));assert.equal(o.response_format.json_schema.strict,true);assert.equal(o.store,false);assert.equal(o.max_completion_tokens,16384);assert(!('temperature'in o));
 assert.deepEqual(responseContent(wrap({ok:true},'gemini'),'gemini'),{ok:true});
 assert.throws(()=>responseContent(JSON.stringify({choices:[{finish_reason:'length',message:{content:'{}'}}]}),'deepseek'));
 assert.throws(()=>responseContent(JSON.stringify({choices:[{finish_reason:'stop',message:{refusal:'no',content:'{}'}}]}),'openai'));
});
test('N1 missing readings add exactly one call on original provider/model snapshot, keeping prose on repair failure',async()=>{
 const t=setup(),j=await t.queue.start(draft),first=t.requests()[0];t.setConfig({provider:'openai',model:'gpt-4.1-mini'});
 await t.queue.finish(first.id,'ok',wrap(story));const repair=t.requests()[1];assert.equal(repair.model,'deepseek-flash');assert.equal(repair.session,first.session);assert(repair.body.messages[1].content.includes('EVERY kanji'));assert.equal(j.phase,'readings');
 await t.queue.finish(repair.id,'http-429','');assert.equal(t.requests().length,2);const saved=[...t.db.books.values()][0];assert.equal(saved.chapters[0].text,story.text);assert.equal(t.queue.jobs[0].status,'complete');assert(t.queue.jobs[0].warning);assert.equal(t.ended.length,1);
 await t.queue.finish(first.id,'ok',wrap(story));assert.equal(t.db.books.size,1);
});
test('successful repair is merged, non-substrings excluded, complete chapters incur no extra call',async()=>{
 const t=setup();await t.queue.start(draft);await t.queue.finish(t.requests()[0].id,'ok',wrap(story));const doc=JSON.parse(t.requests()[1].body.messages[1].content.split('\n').at(-1))[0];
 await t.queue.finish(t.requests()[1].id,'ok',wrap({documents:[{id:doc.id,readings:[...all,{surface:'外',reading:'そと'}]}]}));const c=[...t.db.books.values()][0].chapters[0];assert.equal(coverage([c.title,c.text],c.readings).uncoveredKanji,0);assert(!c.readings.some(r=>r.surface==='外'));assert.equal(t.queue.jobs[0].warning,undefined);
 await t.queue.start(draft);await t.queue.finish(t.requests()[2].id,'ok',wrap({...story,readings:[...story.readings,...all]}));assert.equal(t.requests().length,3);assert.equal(t.db.books.size,2);
});
test('manual repair preserves chapter/title/summary/continuity/progress/bookmarks and refuses late canceled callbacks',async()=>{
 const t=setup();const b={id:'manual',title:'町',synopsis:'雨',preset:{language:'ja',level:'N2'},chapters:[{id:'one',title:'雨',text:story.text,summary:'keep summary',readings:story.readings}],series:{memory:'keep memory'},progress:{chapter:0,fraction:.4},bookmarks:[{id:'mark',chapter:0,fraction:.4}]};t.db.books.set(b.id,structuredClone(b));
 const j=await t.queue.repair(b.id,'one');await t.queue.finish(t.requests()[0].id,'ok',wrap({documents:[{id:'one',readings:all}]}));const after=t.db.books.get(b.id);assert.deepEqual({...after,chapters:after.chapters.map(c=>({...c,readings:story.readings}))},b);assert.equal(t.queue.jobs[0].status,'complete');assert.equal(t.requests().length,1);
 t.db.books.set(b.id,structuredClone(b));const second=await t.queue.repair(b.id,'one'),call=t.requests()[1];await t.queue.stop(second.id);await t.queue.finish(call.id,'ok',wrap({documents:[{id:'one',readings:all}]}));assert.deepEqual(t.db.books.get(b.id),b);assert(t.cancelled.includes(call.id));
});
test('failed generation retries with current settings; repair invalid documents preserve prose with warning',async()=>{
 const t=setup(),j=await t.queue.start(draft);await t.queue.finish(t.requests()[0].id,'http-401','');assert.match(j.error,/API Key/);t.setConfig({provider:'openai',model:'gpt-4.1-mini'});await t.queue.retry(j.id);assert.equal(t.queue.jobs[0].draft.provider,'openai');
 await t.queue.finish(t.requests()[1].id,'ok',wrap(story,'openai'));await t.queue.finish(t.requests()[2].id,'ok',wrap({documents:[{id:'wrong-id',readings:all}]},'openai'));assert.equal([...t.db.books.values()][0].chapters[0].text,story.text);assert(t.queue.jobs[0].warning);assert.equal(t.requests().length,3);
});
test('all Japanese levels request full coverage; serial preview includes title/synopsis and repaired pairs survive creation',async()=>{
 for(const level of ['N5','N4','N3','N2','N1'])assert(previewRequest({...initialDraft,language:'ja',level,totalChapters:2}).includes('EVERY kanji'));
 const t=setup(),d={...draft,mode:'serial',totalChapters:2};await t.queue.start(d);const p={title:'町',synopsis:'雨',bible:'変えない設定',outline:['一','二'],sample:'町に雨が降ります。',sampleReadings:[],preferenceNotes:[]};await t.queue.finish(t.requests()[0].id,'ok',wrap(p));
 const r=t.requests()[1],docs=JSON.parse(r.body.messages[1].content.split('\n').at(-1));assert.deepEqual(docs[0].texts,[p.title,p.synopsis,p.sample]);await t.queue.finish(r.id,'ok',wrap({documents:[{id:'sample',readings:[...all,...story.readings]}]}));const b=await t.queue.create(t.queue.jobs[0].id);assert.equal(b.series.sample,p.sample);assert.equal(coverage([b.title,b.synopsis,b.series.sample],b.series.sampleReadings).uncoveredKanji,0);
});
test('sequential chapters save after one supplementary attempt and keep configuration snapshot for the next chapter',async()=>{
 const t=setup(),b={id:'serial',title:'町',synopsis:'雨',preset:{language:'ja',level:'N3'},chapters:[],series:{version:1,totalChapters:2,genre:'fantasy',idea:'',length:'medium',bible:'設定',outline:['一','二'],sample:'町',memory:''},progress:{chapter:0,fraction:0},bookmarks:[]};t.db.books.set(b.id,b);await t.queue.chapters(b.id,2);const first=t.requests()[0],chapter={title:'雨',text:'町に雨が降ります。'.repeat(30),summary:'first summary',memory:'first memory',readings:story.readings};await t.queue.finish(first.id,'ok',wrap(chapter));const repair=t.requests()[1];t.setConfig({provider:'openai',model:'gpt-4.1-mini'});await t.queue.finish(repair.id,'network','');const next=t.requests()[2];assert.equal(t.db.books.get(b.id).chapters.length,1);assert.equal(next.session,first.session);assert.equal(next.model,'deepseek-flash');assert(next.body.messages[1].content.includes('first memory'));await t.queue.finish(next.id,'ok',wrap({...chapter,readings:[...all,...story.readings]}));assert.equal(t.db.books.get(b.id).chapters.length,2);assert.equal(t.queue.jobs[0].status,'complete');assert(t.queue.jobs[0].warning);assert.equal(t.requests().length,3);
});
