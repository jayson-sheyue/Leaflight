const {testCredentialArgs}=require('./mac-keychain.cjs');
const {_electron}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {coverage}=require('../electron/furigana.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'leaflight-all-readings-'));let app,page;
 const errors=[];
 const preset={language:'ja',level:'N2',genre:'fantasy',words:800,totalChapters:3,preferences:'A traveller finds a letter.'};
 async function call(c,p){const r=await page.evaluate(({c,p})=>window.leaflight.call(c,p),{c,p});assert(r.ok,r.error);return r.value;}
 async function end(id,status='completed'){await page.waitForFunction(async({id,status})=>(await window.leaflight.call('job',{id})).value.status===status,{id,status});return call('job',{id});}
 async function hook(){await app.evaluate(()=>{
  global.__requests=[];global.__repairFail=false;global.__holdRepair=false;global.__pending=[];global.__completeInitial=false;
  const readings=[{surface:'旅人',reading:'たびびと'},{surface:'図書館',reading:'としょかん'},{surface:'古い',reading:'ふるい'},{surface:'手紙',reading:'てがみ'},{surface:'見つけた',reading:'みつけた'},{surface:'静か',reading:'しずか'},{surface:'窓',reading:'まど'},{surface:'外',reading:'そと'},{surface:'町',reading:'まち'},{surface:'見えた',reading:'みえた'}];
  const prose='旅人は静かな図書館で古い手紙を見つけた。窓の外には町が見えた。';
  global.fetch=async(url,opts)=>{
   const body=JSON.parse(opts.body),google=!!body.contents,prompt=google?body.contents[0].parts[0].text:body.messages[1].content;
   const repair=prompt.startsWith('Supply missing Japanese furigana only.');global.__requests.push({repair,url,model:body.model,prompt});
   let value,fail=false;
   if(repair){const docs=JSON.parse(prompt.slice(prompt.indexOf('\n')+1));value={documents:docs.map(d=>({id:d.id,readings}))};fail=global.__repairFail;global.__repairFail=false;}
   else if(prompt.includes('Plan a complete story'))value={title:'旅人の手紙',synopsis:prose,bible:'旅人は図書館へ向かう。',outline:['始まり','発見','終わり'],sample:prose.repeat(5),sampleReadings:global.__completeInitial?readings:[readings[1]],preferenceNotes:[]};
   else if(prompt.includes('Create two graded versions'))value={variants:['N5','N1'].map(level=>({level,text:prose.repeat(5),readings:[]}))};
   else value={title:'旅人の手紙',text:Array(20).fill(prose).join('\n\n'),summary:'旅人は手紙を見つけた。',memory:'Original continuity.',readings:global.__completeInitial?readings:[readings[1]]};
   const response=()=>fail?{ok:false,status:429}:{ok:true,json:async()=>google?{candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(value)}]}}]}:{choices:[{finish_reason:'stop',message:{content:JSON.stringify(value)}}]}};
   if(repair&&global.__holdRepair){global.__holdRepair=false;return new Promise((resolve,reject)=>{global.__pending.push(()=>resolve(response()));opts.signal?.addEventListener('abort',()=>reject(Error('synthetic abort')),{once:true});});}
   return response();
  };
 });}
 async function launch(){const env={...process.env,NODE_ENV:'test',LEAFLIGHT_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;app=await _electron.launch({...(process.env.LEAFLIGHT_PACKAGED?{executablePath:process.env.LEAFLIGHT_PACKAGED,args:testCredentialArgs}:{args:[path.resolve('.'),...testCredentialArgs]}),env});page=await app.firstWindow();page.on('pageerror',e=>errors.push(e.message));await page.locator('.title-row').waitFor();await hook();}
 try{
  await launch();
  for(const provider of ['gemini','openai','deepseek']){
   await call('save-settings',{provider,model:'test-model',apiKey:'test-readings-key'});
   const before=await app.evaluate(()=>global.__requests.length),job=await call('preview',preset),result=await end(job.id);
   assert.equal(await app.evaluate(()=>global.__requests.length),before+2);assert.equal(coverage([result.result.plan.title,result.result.plan.synopsis,result.result.plan.sample],result.result.plan.sampleReadings).uncoveredKanji,0);
   const book=await call('create',{jobId:job.id}),chapter=await call('generate',{id:book.id});await end(chapter.id);const stored=(await call('library')).find(b=>b.id===book.id);assert.equal(coverage([stored.chapters[0].title,stored.chapters[0].text],stored.chapters[0].readings).uncoveredKanji,0);
   assert(!result.warnings?.length);
  }
  const count=await app.evaluate(()=>global.__requests.length);await app.evaluate(()=>global.__completeInitial=true);const full=await call('preview',{...preset,level:'N1'});await end(full.id);assert.equal(await app.evaluate(()=>global.__requests.length),count+1);await app.evaluate(()=>global.__completeInitial=false);
  const comparison=await call('compare',{preset,scene:'旅人は図書館で古い手紙を見つけた。同じ場面を二つの難度で読む。',levels:['N5','N1']});const compared=await end(comparison.id);assert(compared.result.comparison.variants.every(v=>coverage([v.text],v.readings).uncoveredKanji===0));
  assert.equal((await app.evaluate(()=>global.__requests.filter(r=>r.repair&&r.prompt.includes('"id":"1"')).length)),1);
  // Supplementary failure must keep the original story and expose the manual repair entry.
  await app.evaluate(()=>global.__repairFail=true);const incomplete=await call('preview',{...preset,preferences:'A saved incomplete example.'}),preview=await end(incomplete.id);assert(preview.warnings.length);const old=await call('create',{jobId:incomplete.id});
  await app.evaluate(()=>global.__repairFail=true);const ch=await call('generate',{id:old.id}),chapterJob=await end(ch.id);assert(chapterJob.warnings.length);
  const original=(await call('library')).find(b=>b.id===old.id),chapterId=original.chapters[0].id;assert(coverage([original.chapters[0].text],original.chapters[0].readings).uncoveredKanji>0);
  await call('bookmark',{id:old.id,progress:{chapter:0,fraction:.3}});const bookmarks=(await call('library')).find(b=>b.id===old.id).bookmarks;
  await page.reload();await page.locator(`[data-action=open][data-id="${old.id}"]`).first().click();await page.locator('[data-action=repair-readings]').waitFor();
  assert((await page.locator('.furigana-controls').innerText()).includes('API'));
  await app.evaluate(()=>global.__repairFail=true);const failedRepair=await call('repair-readings',{id:old.id,chapterId});const failure=await end(failedRepair.id,'failed');assert(failure.error.includes('配额'));assert.equal((await call('library')).find(b=>b.id===old.id).chapters[0].text,original.chapters[0].text);
  // Real UI action; keep the request's original provider even if settings change while waiting.
  await app.evaluate(()=>global.__holdRepair=true);await page.locator('[data-action=repair-readings]').click();await page.waitForFunction(async()=>(await window.leaflight.call('jobs')).value.some(j=>j.type==='furigana'&&j.status==='running'));
  const active=(await call('jobs')).find(j=>j.type==='furigana'&&j.status==='running');await call('save-settings',{provider:'openai'});await app.evaluate(()=>global.__pending.shift()());await end(active.id);
  await page.waitForFunction(()=>!document.querySelector('.furigana-controls'));
  const outside=await page.locator('#prose').evaluate(el=>{const clone=el.cloneNode(true);clone.querySelectorAll('ruby,.chapter-kicker,.end-mark').forEach(r=>r.remove());return clone.textContent.match(/[\p{Script=Han}々〆]/gu)||[];});assert.deepEqual(outside,[]);
  const repaired=(await call('library')).find(b=>b.id===old.id);assert.equal(repaired.chapters[0].text,original.chapters[0].text);assert.equal(repaired.memory,original.memory);assert.deepEqual(repaired.bookmarks,bookmarks);assert.equal(active.provider,'deepseek');
  const last=await app.evaluate(()=>global.__requests.at(-1));assert(last.url.includes('deepseek.com'));assert(last.repair);
  fs.mkdirSync('artifacts/furigana',{recursive:true});await page.screenshot({path:'artifacts/furigana/all-kanji.png'});
  // A cancelled, late repair never changes the saved preview.
  await app.evaluate(()=>global.__holdRepair=true);const cancelled=await call('repair-readings',{id:old.id,chapterId:'sample'});await page.waitForFunction(async()=>(await window.leaflight.call('jobs')).value.some(j=>j.type==='furigana'&&j.status==='running'));await call('cancel',{id:cancelled.id});await end(cancelled.id,'cancelled');await app.evaluate(()=>global.__pending.shift()());assert.deepEqual((await call('library')).find(b=>b.id===old.id).sampleReadings,original.sampleReadings);
  await app.close();app=null;await launch();assert.deepEqual((await call('library')).find(b=>b.id===old.id).chapters[0].readings,repaired.chapters[0].readings);assert.deepEqual(errors,[]);
  console.log('PASS: all-kanji N2/N1 generation via Gemini/OpenAI/DeepSeek, one supplementary call only when needed, comparison grouping, failure retains prose, actual manual-repair UI, zero visible unannotated kanji, provider snapshot, unchanged text/bookmarks/continuity, late cancellation, restart. Controlled responses only.');
 }finally{if(app)await app.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
