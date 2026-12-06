const {test}=require('node:test'),assert=require('node:assert/strict');
const {coverage,completeReadings,normalizeReadings}=require('../electron/furigana.cjs');
const {analyze}=require('../electron/difficulty.cjs');
const {planPrompt,chapterPrompt}=require('../electron/generation-contracts.cjs');
const {Store}=require('../electron/store.cjs');
const {JobQueue}=require('../electron/jobs.cjs');
const {epub,rubyXml}=require('../electron/export.cjs');
const {unzipSync,strFromU8}=require('fflate');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const preset={language:'ja',level:'N2',genre:'fantasy',words:800,totalChapters:2,preferences:''};
const pairs=[{surface:'旅人',reading:'たびびと'},{surface:'図書館',reading:'としょかん'},{surface:'古い',reading:'ふるい'},{surface:'手紙',reading:'てがみ'},{surface:'見つけた',reading:'みつけた'}];
const text='旅人は図書館で古い手紙を見つけた。';
function store(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'leaflight-furigana-')),s=new Store(path.join(dir,'library.sqlite'));t.after(()=>{s.close();fs.rmSync(dir,{recursive:true,force:true});});return s;}
test('all JLPT levels require every kanji reading and expose missing coverage, including N2/N1',()=>{
 for(const level of ['N5','N4','N3','N2','N1']){
  const p={...preset,level},prompt=planPrompt(p);
  assert(prompt.includes('cover EVERY kanji-containing word'));assert(!prompt.includes('rare names are enough'));
  const missing=analyze(text,p,0,[pairs[1]]);assert(missing.uncoveredKanji>0);assert(missing.warnings.includes('missing-readings'));
  assert.equal(analyze(text,p,0,pairs).uncoveredKanji,0);
 }
 assert(planPrompt(preset).includes('EVERY kanji in title, synopsis and sample'));
 assert(chapterPrompt({preset,chapters:[],outline:['a','b'],bible:'',memory:'',sample:'',feedback:[]}).includes('both title and text'));
});
test('coverage matches leftmost-longest rendering without joining text across removed words or fields',()=>{
 const readings=[{surface:'乙丙',reading:'おつへい'},{surface:'甲丁',reading:'こうてい'}];
 assert.equal(coverage(['甲乙丙丁'],readings).uncoveredKanji,2);
 assert.equal(coverage(['図書','館'],[{surface:'図書館',reading:'としょかん'}]).uncoveredKanji,3);
 assert.equal(coverage(['図書館図書館'],[pairs[1]]).uncoveredKanji,0);
 assert.equal(coverage(['時々、〆切。'],[]).uncoveredKanji,4);
 assert.equal(coverage(['𠮷野家'],[]).uncoveredKanji,3);
 const html=rubyXml('甲乙丙丁',readings).replace(/<ruby>.*?<\/ruby>/gu,'');assert.equal((html.match(/\p{Script=Han}/gu)||[]).length,2);
});
test('complete generation incurs no extra request; missing readings use one request and preserve every original text field',async()=>{
 let calls=0;const originals=[{id:'one',texts:[text],readings:pairs}];
 const clean=await completeReadings(originals,async()=>{calls++;assert.fail('complete text must not request repairs');});assert(!clean.requested);assert.equal(calls,0);
 const input=[{id:'one',texts:[text],readings:[pairs[1]]}],before=structuredClone(input);
 const fixed=await completeReadings(input,async(prompt,schema,signal)=>{calls++;assert(prompt.includes('Do not rewrite'));assert(prompt.includes(text));assert(schema.properties.documents);assert(signal);return {documents:[{id:'one',readings:pairs}]};});
 assert.equal(calls,1);assert(!fixed.incomplete);assert.deepEqual(input,before);assert.deepEqual(fixed.documents[0].texts,before[0].texts);assert.equal(coverage(fixed.documents[0].texts,fixed.documents[0].readings).uncoveredKanji,0);
});
test('a comparison repairs both variants in one supplementary request and never mixes their readings',async()=>{
 const input=[{id:'0',texts:['明日'],readings:[]},{id:'1',texts:['昨日'],readings:[]}];let calls=0;
 const fixed=await completeReadings(input,async()=>{calls++;return {documents:[{id:'1',readings:[{surface:'昨日',reading:'きのう'}]},{id:'0',readings:[{surface:'明日',reading:'あした'}]}]};});
 assert.equal(calls,1);assert(!fixed.incomplete);assert.equal(fixed.documents[0].readings[0].reading,'あした');assert.equal(fixed.documents[1].readings[0].reading,'きのう');
});
test('partial, malformed and failed supplementary responses keep prose and signal incomplete coverage without automatic retries',async()=>{
 for(const callback of [async()=>{throw Error('offline');},async()=>({documents:[]}),async()=>({documents:[{id:'unknown',readings:pairs}]}),async()=>({documents:[{id:'one',readings:[{surface:'旅人',reading:'<bad>'}]}]}),async()=>({documents:[{id:'one',readings:[pairs[0]]}]})]){
  let calls=0;const fixed=await completeReadings([{id:'one',texts:[text],readings:[pairs[1]]}],async(...args)=>{calls++;return callback(...args);});
  assert.equal(calls,1);assert(fixed.incomplete);assert.deepEqual(fixed.documents[0].texts,[text]);assert(fixed.documents[0].readings.some(r=>r.surface==='図書館'));
 }
 const invalidOriginal=await completeReadings([{id:'one',texts:[text],readings:[pairs[1],{surface:'旅人',reading:'bad Latin'}]}],async()=>({documents:[{id:'one',readings:pairs}]}));assert(!invalidOriginal.incomplete);
});
test('cancellation discards a late repair response and cannot mutate the original annotations',async()=>{
 const c=new AbortController(),input=[{id:'one',texts:[text],readings:[]}];
 await assert.rejects(()=>completeReadings(input,async()=>{c.abort();return {documents:[{id:'one',readings:pairs}]};},c.signal),/取消/);assert.deepEqual(input[0].readings,[]);
});
test('saved chapter repair preserves content, continuity, bookmarks and progress, detects stale text, exports and survives restart',t=>{
 const s=store(t);let b=s.create(preset,{title:'旅人',synopsis:'古い手紙',bible:'Original bible',outline:['a','b'],sample:text,sampleReadings:[]});
 b=s.append(b.id,{title:'旅人',text:text.repeat(10),summary:'summary',memory:'Original continuity',readings:[]});s.progress(b.id,{chapter:0,fraction:.4});s.bookmark(b.id,{chapter:0,fraction:.4});
 const before=s.get(b.id),target=s.readingTarget(b.id,b.chapters[0].id);const saved=s.saveReadings(b.id,target.id,target.texts,pairs,'repair-one');
 assert.equal(saved.chapters[0].text,before.chapters[0].text);assert.equal(saved.memory,before.memory);assert.equal(saved.bible,before.bible);assert.deepEqual(saved.bookmarks,before.bookmarks);assert.deepEqual(saved.progress,before.progress);assert.equal(coverage(target.texts,saved.chapters[0].readings).uncoveredKanji,0);
 assert.throws(()=>s.saveReadings(b.id,target.id,['stale'],pairs,'bad'),/原文已变化/);
 assert.throws(()=>s.saveReadings(b.id,target.id,target.texts,[{surface:'旅人',reading:'<bad>'}],'bad'),/注音/);
 const files=unzipSync(epub(saved));assert(strFromU8(files['OEBPS/chapter-1.xhtml']).includes('<rt>たびびと</rt>'));
 const q=new JobQueue(s,()=>assert.fail('must not request on restart'));q.save({id:'repair-one',type:'furigana',bookId:b.id,payload:{id:b.id,chapterId:target.id},status:'running',revision:1,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()});const restored=new JobQueue(s,()=>assert.fail());assert.equal(restored.get('repair-one').status,'completed');
 const other=store(t);other.restore(s.backup());assert.deepEqual(other.get(b.id).chapters[0].readings,saved.chapters[0].readings);
});
test('readings accept counters and iteration marks but reject markup and invalid kana',()=>{
 assert.equal(normalizeReadings([{surface:'3人',reading:'さんにん'},{surface:'時々',reading:'ときどき'},{surface:'〆切',reading:'しめきり'}]).length,3);
 assert.throws(()=>normalizeReadings([{surface:'<漢>',reading:'かん'}]));
});
