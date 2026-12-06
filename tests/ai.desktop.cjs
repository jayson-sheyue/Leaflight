const {testCredentialArgs}=require('./mac-keychain.cjs');
const {_electron}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');

(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'leaflight-multi-ai-'));let app,page;const errors=[];
 async function launch(){
  const env={...process.env,NODE_ENV:'test',LEAFLIGHT_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
  app=await _electron.launch({...(process.env.LEAFLIGHT_PACKAGED?{executablePath:process.env.LEAFLIGHT_PACKAGED,args:testCredentialArgs}:{args:[path.resolve('.'),...testCredentialArgs]}),env});page=await app.firstWindow();page.on('pageerror',e=>errors.push(e.message));await page.locator('.title-row').waitFor();
 }
 async function call(c,p){const r=await page.evaluate(({c,p})=>window.leaflight.call(c,p),{c,p});assert(r.ok,r.error);return r.value;}
 async function ended(id,status='completed'){
  await page.waitForFunction(async({id,status})=>{const r=await window.leaflight.call('job',{id});return r.value.status===status;},{id,status});
  return call('job',{id});
 }
 async function hook(){await app.evaluate(()=>{
  global.__requests=[];global.__pending=[];global.__hold=false;global.__bad=false;global.__fail=false;
  global.fetch=async(url,opts)=>{
   const body=JSON.parse(opts.body),google=!!body.contents,prompt=google?body.contents[0].parts[0].text:body.messages[1].content;
   const provider=url.includes('openai.com')?'openai':url.includes('deepseek.com')?'deepseek':url.includes('aiplatform')?'vertex-express':'gemini';
   const record={url,provider,model:body.model||url.split('/').pop().split(':')[0],key:opts.headers.Authorization||opts.headers['x-goog-api-key'],prompt};global.__requests.push(record);
   const bad=global.__bad,fail=global.__fail;global.__bad=false;global.__fail=false;
   const japanese=prompt.includes('original Japanese fiction');
   const prose=japanese?'旅人は古い図書館に着きました。窓の近くに小さな本がありました。\n\n'.repeat(30):'The traveller reached the old library. A small book lay beside the window.\n\n'.repeat(30);
   const readings=japanese?[{surface:'図書館',reading:'としょかん'},{surface:'旅人',reading:'たびびと'},{surface:'古い',reading:'ふるい'},{surface:'着きました',reading:'つきました'},{surface:'窓',reading:'まど'},{surface:'近く',reading:'ちかく'},{surface:'小さな',reading:'ちいさな'},{surface:'本',reading:'ほん'},{surface:'光',reading:'ひかり'},{surface:'見つけます',reading:'みつけます'},{surface:'新しい',reading:'あたらしい'},{surface:'手掛かり',reading:'てがかり'}]:[];
   let value;
   if(prompt.includes('Connection test:'))value={ok:true};
   else if(prompt.includes('Plan a complete story'))value={title:japanese?'図書館の光':'The Library Light',synopsis:japanese?'旅人が本を見つけます。':'A traveller finds a book.',bible:'An adult traveller follows a mysterious book.',outline:Array(Number(prompt.match(/EXACTLY (\d+) strings/)[1])).fill('A new clue'),sample:prose,sampleReadings:readings,preferenceNotes:[]};
   else if(prompt.includes('Create two graded versions'))value={variants:['A2','C1'].map(level=>({level,text:prose,readings:[]}))};
   else if(prompt.includes('Act as a careful writing tutor')){
    const snapshot=JSON.parse(prompt.slice(prompt.lastIndexOf('\n')+1));
    value={summary:'A clear draft.',strengths:['A concrete scene.'],dimensions:['grammar','vocabulary','logic','fluency'].map(id=>({id,assessment:'Clear.',issues:[]})),correctedText:snapshot.text,practice:['Add one precise detail.'],polishSuggestions:[],taskFeedback:snapshot.exercise?{assessment:'The task is addressed.',met:['Clear observation.'],missing:[],nextStep:'Develop evidence.'}:null,scienceFeedback:snapshot.exercise?.science?{assessment:'The mechanism is clear.',accurate:['Uses an observation.'],reconsider:[],nextStep:'Test a prediction.'}:null};
   }else value={title:japanese?'新しい手掛かり':'A New Clue',text:prose,summary:'The traveller follows a clue.',memory:'The traveller has found the old library.',readings};
   const done=()=>fail?{ok:false,status:429}:{ok:true,json:async()=>google?{candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(bad?{title:'Broken'}:value)}]}}],usageMetadata:{totalTokenCount:55}}:{choices:[{finish_reason:'stop',message:{content:JSON.stringify(bad?{title:'Broken'}:value)}}],usage:{prompt_tokens:20,completion_tokens:35,total_tokens:55}}};
   if(global.__hold){global.__hold=false;return new Promise((resolve,reject)=>{global.__pending.push(()=>resolve(done()));opts.signal?.addEventListener('abort',()=>reject(Error('synthetic abort')),{once:true});});}
   return done();
  };
 });}
 const preset=language=>({language,level:language==='ja'?'N4':'B1',genre:'fantasy',words:500,totalChapters:4,preferences:'A traveller explores a library.'});
 try{
  await launch();
  // Recreate a legacy selected-source configuration with test-only ciphertext.
  const legacyCipher=await app.evaluate(({safeStorage})=>safeStorage.encryptString('test-legacy-key').toString('base64'));
  await app.close();app=null;
  const {DatabaseSync}=require('node:sqlite'),legacyDB=new DatabaseSync(path.join(dir,'library.sqlite'));
  legacyDB.prepare('UPDATE settings SET data=? WHERE key=?').run(JSON.stringify({provider:'vertex-express',model:'gemini-legacy',encryptedKey:legacyCipher}),'api');legacyDB.close();
  await launch();await hook();
  await page.evaluate(()=>{window.__inputTrace=[];for(const type of ['focusin','input','change'])document.addEventListener(type,e=>{if(e.target.closest?.('#settings-form'))window.__inputTrace.push({type,name:e.target.name,length:e.target.value?.length,inputType:e.inputType});});});
  let settings=await call('settings');assert.equal(settings.provider,'vertex-express');assert.equal(settings.model,'gemini-legacy');assert(settings.hasKey);assert(!settings.profiles.gemini.hasKey);
  await page.locator('[data-action=settings]').click();assert.equal(await page.locator('[name=apiKey]').inputValue(),'••••••••••••••••');
  await page.selectOption('[name=provider]','deepseek');assert.equal(await page.locator('[name=apiKey]').inputValue(),'');
  await page.fill('[name=apiKey]','test-deepseek');assert.equal(await page.locator('[name=apiKey]').inputValue(),'test-deepseek',JSON.stringify(await page.evaluate(()=>window.__inputTrace)));await page.fill('[name=model]','deepseek-test');assert.equal(await page.locator('[name=apiKey]').inputValue(),'test-deepseek',JSON.stringify(await page.evaluate(()=>window.__inputTrace)));
  await page.selectOption('[name=provider]','openai');await page.fill('[name=apiKey]','test-openai');await page.fill('[name=model]','openai-test');
  await page.selectOption('[name=provider]','deepseek');assert.equal(await page.locator('[name=apiKey]').inputValue(),'test-deepseek',JSON.stringify(await page.evaluate(()=>window.__inputTrace)));assert.equal(await page.locator('[name=model]').inputValue(),'deepseek-test');
  // Testing an unsaved profile uses its own key and never changes the saved default.
  await page.locator('[data-action=test-connection]').click();await page.locator('#ai-test-status[data-state=success]').waitFor();
  assert.equal((await call('settings')).provider,'vertex-express');assert(!(await call('settings')).profiles.deepseek.hasKey);assert.equal(await app.evaluate(()=>global.__requests.at(-1).provider),'deepseek');
  await page.locator('[data-action=save-settings]').click();assert((await call('settings')).hasKey);
  await page.selectOption('[name=provider]','openai');assert.equal(await page.locator('[name=apiKey]').inputValue(),'test-openai');
  await page.locator('[data-action=reset-ai-model]').click();assert.equal(await page.locator('[name=model]').inputValue(),'gpt-4.1-mini');
  await page.fill('[name=model]','openai-test');await page.locator('[data-action=save-settings]').click();
  assert.equal(await page.locator('[name=apiKey]').inputValue(),'••••••••••••••••');assert(!(await page.content()).includes('test-openai'));
  // Clearing, cancelling the clear, and saving affect only this service.
  await page.check('[name=clearKey]');assert(await page.locator('[name=apiKey]').isDisabled());await page.uncheck('[name=clearKey]');assert.equal(await page.locator('[name=apiKey]').inputValue(),'••••••••••••••••');
  await page.check('[name=clearKey]');await page.locator('[data-action=save-settings]').click();assert(!(await call('settings')).hasKey);assert((await call('settings')).profiles.deepseek.hasKey);
  await page.fill('[name=apiKey]','test-openai');await page.locator('[data-action=save-settings]').click();
  // Stale connection-test completion must not label a different configuration as tested.
  await app.evaluate(()=>global.__hold=true);await page.locator('[data-action=test-connection]').click();await page.waitForFunction(()=>document.querySelector('[data-action=test-connection]').disabled);
  await page.selectOption('[name=provider]','deepseek');await app.evaluate(()=>global.__pending.shift()());await page.waitForFunction(()=>!document.querySelector('[data-action=test-connection]').disabled);assert.equal(await page.locator('#ai-test-status').innerText(),'');
  // Error diagnostics are visible in the form; a subsequent successful test recovers.
  await app.evaluate(()=>global.__fail=true);await page.locator('[data-action=test-connection]').click();await page.locator('#ai-test-status[data-state=error]').waitFor();assert((await page.locator('#ai-test-status').textContent()).includes('配额'));
  await page.locator('[data-action=test-connection]').click();await page.locator('#ai-test-status[data-state=success]').waitFor();
  await page.locator('[data-action=close]').click();
  // Both providers run all existing desktop AI operations in English and Japanese.
  let englishBook;
  for(const provider of ['deepseek','openai'])for(const language of ['en','ja']){
   await call('save-settings',{provider});
   const preview=await call('preview',preset(language)),plan=await ended(preview.id);assert.equal(plan.provider,provider);assert(plan.result.plan.sample.includes(language==='ja'?'図書館':'library'));
   const book=await call('create',{jobId:preview.id});if(provider==='deepseek'&&language==='en')englishBook=book;
   const chapter=await call('generate',{id:book.id});await ended(chapter.id);const saved=(await call('library')).find(b=>b.id===book.id);assert.equal(saved.chapters.length,1);if(language==='ja')assert.equal(saved.chapters[0].readings[0].reading,'としょかん');
   const compare=await call('compare',{preset:preset('en'),scene:'A traveller finds a book in a quiet library.',levels:['A2','C1']});assert.equal((await ended(compare.id)).result.comparison.variants.length,2);
   const draft=await call('writing-new',{title:'My observation',language,text:language==='ja'?'図書館で本を読みました。窓のそばに小さな机があり、ゆっくり考えました。':'I found a book at the library. The old pages described a long journey.',goal:''});
   const review=await call('review-writing',{id:draft.id,version:draft.version});await ended(review.id);const stored=(await call('writing-reviews',{id:draft.id}))[0];assert.equal(stored.provider,provider);assert.equal(stored.dimensions.length,4);
  }
  // Batch snapshot remains DeepSeek after the user saves an OpenAI replacement.
  await call('save-settings',{provider:'deepseek'});await app.evaluate(()=>global.__hold=true);
  const batch=await call('generate-batch',{id:englishBook.id,count:3});await page.waitForFunction(()=>!!window.leaflight);
  await app.evaluate(()=>{global.__batchStart=global.__requests.length;});
  await call('save-settings',{provider:'deepseek',apiKey:'test-deepseek-replaced'});
  await call('save-settings',{provider:'openai',apiKey:'test-openai-replaced',model:'openai-replaced'});
  const queued=await call('preview',{...preset('en'),preferences:'A separate queued story.'});assert.equal((await call('job',{id:queued.id})).status,'queued');
  await call('save-settings',{provider:'openai',apiKey:'test-openai-later'});
  await app.evaluate(()=>global.__pending.shift()());await ended(batch.id);await ended(queued.id);
  const batchRequests=await app.evaluate(()=>global.__requests.slice(global.__batchStart-1));assert.equal(batchRequests.length,4);assert.equal(batchRequests[3].provider,'openai');assert.equal(batchRequests[3].key,'Bearer test-openai-replaced');assert(batchRequests.slice(0,3).every(r=>r.provider==='deepseek'&&r.key==='Bearer test-deepseek'&&r.model==='deepseek-test'));
  assert.equal((await call('library')).find(b=>b.id===englishBook.id).chapters.length,4);
  // Invalid output never archives an incomplete chapter. Explicit retry uses current settings.
  await app.evaluate(()=>global.__bad=true);const preview=await call('preview',preset('en'));await ended(preview.id,'failed');
  await call('save-settings',{provider:'deepseek'});const retry=await call('retry-job',{id:preview.id});await ended(retry.id);assert.equal((await call('job',{id:retry.id})).provider,'deepseek');
  // Cancel an in-flight task then release its stale successful response.
  await app.evaluate(()=>global.__hold=true);const cancelled=await call('preview',{...preset('en'),preferences:'A different library.'});await page.waitForFunction(async()=>{const r=await window.leaflight.call('jobs');return r.value.some(j=>j.status==='running');});await call('cancel',{id:cancelled.id});await ended(cancelled.id,'cancelled');await app.evaluate(()=>global.__pending.shift()());assert.equal((await call('job',{id:cancelled.id})).status,'cancelled');
  // Backups and task records exclude every test credential; source metadata remains.
  const backupPath=path.join(dir,'backup.json');await app.evaluate(({dialog},file)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:file});},backupPath);await call('backup');
  const serialized=JSON.stringify({settings:await call('settings'),jobs:await call('jobs'),backup:JSON.parse(fs.readFileSync(backupPath,'utf8'))});for(const secret of ['test-openai','test-deepseek','test-legacy-key'])assert(!serialized.includes(secret));
  await app.close();app=null;await launch();settings=await call('settings');assert(settings.profiles.openai.hasKey&&settings.profiles.deepseek.hasKey&&settings.profiles['vertex-express'].hasKey);assert.equal(settings.profiles.openai.model,'openai-replaced');assert((await call('library')).some(b=>b.id===englishBook.id&&b.chapters.length===4));
  fs.mkdirSync('artifacts/ai',{recursive:true});
  // Three languages and two existing theme families at the app's narrowest width.
  for(const language of ['zh','en','ja']){
   await call('save-settings',{uiLanguage:language});await page.reload();await page.locator('[data-action=settings]').click();
   await app.browserWindow(page).then(w=>w.evaluate(win=>win.setSize(960,760)));
   await page.selectOption('[name=provider]','openai');await page.locator('[name=model]').fill('model-with-a-long-manually-entered-name-for-layout-testing');
   for(const theme of ['paper','ocean']){await page.check(`[name=theme][value=${theme}]`);await page.locator('[data-action=save-settings]').scrollIntoViewIfNeeded();await page.screenshot({path:`artifacts/ai/settings-${language}-${theme}.png`});assert(await page.locator('#settings-form').evaluate(f=>f.scrollWidth<=f.clientWidth));}
   await page.locator('[name=model]').focus();await page.keyboard.press('Tab');await page.keyboard.press('Enter');assert.equal(await page.locator('[name=model]').inputValue(),'gpt-4.1-mini');
   await page.locator('[data-action=close]').click();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: isolated Electron UI; legacy migration, independent encrypted profiles, unsaved test/no mutation, stale test rejection, errors/recovery, English/Japanese plan/chapter/comparison/review on both providers, batch snapshots, cancellation/retry, restart/backup, three locales, narrow light/dark layouts. Controlled API responses only.');
 }finally{if(app)await app.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
