const {_electron}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {Store}=require('../electron/store.cjs'),{JobQueue}=require('../electron/jobs.cjs');
const demo=require('../electron/demo.cjs'),appearance=require('../electron/appearance.json');

// Measure rendered foregrounds against ancestor surfaces and gradient stops.
// Alpha and inherited opacity count, so pale text on a light button cannot pass.
const {auditText}=require('./contrast-audit.cjs');

(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'leaflight-contrast-'));let app;const errors=[],failures=[];
 fs.mkdirSync('artifacts',{recursive:true});const store=new Store(path.join(dir,'library.sqlite'));
 for(let i=0;i<4;i++){let b=store.create({language:'en',level:'B1',genre:'fantasy',words:1000,totalChapters:3,preferences:''},{...demo.plan,title:'Readable story '+(i+1)});for(const c of demo.chapters)b=store.append(b.id,c);}
 const text='I watched the rain fall outside. I opened my notebook and described the garden.';
 const draft=store.writing.create({title:'A garden in the rain',language:'en',text,goal:'',topicId:'en-ielts-library'});
 store.writing.record('contrast-review',draft,{summary:'The sequence is clear.',strengths:['Concrete details.'],dimensions:['grammar','vocabulary','logic','fluency'].map(id=>({id,assessment:'This sentence can be more precise.',issues:id==='grammar'?[{original:'I watched the rain fall outside.',replacement:'I watched rain falling outside.',reason:'Describe an ongoing action.',kind:'error'}]:[]})),correctedText:text,practice:['Describe a sound.'],taskFeedback:{assessment:'Describe the data.',met:[],missing:['Add an overview.'],nextStep:'Compare the main changes.'}},'en','mock');
 const queue=new JobQueue(store,async()=>{throw Error('Offline test: connection unavailable.');});queue.enqueue('preview',{},{title:'Generation failed',model:'mock'});await new Promise(r=>setImmediate(r));queue.shutdown();store.close();
 try{
  const env={...process.env,NODE_ENV:'test',LEAFLIGHT_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
  app=await _electron.launch({...(process.env.LEAFLIGHT_PACKAGED?{executablePath:process.env.LEAFLIGHT_PACKAGED,args:[]}:{args:[path.resolve('.')]}),env});
  const page=await app.firstWindow();page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});await page.locator('.title-row').waitFor();await page.addStyleTag({content:'.toast{visibility:hidden!important}'});
  await app.evaluate(()=>{global.fetch=async()=>{throw Error('Contrast QA must stay offline');};});
  let count=0;
  async function audit(theme,screen){const result=await page.evaluate(auditText);assert(result.checked>10);count+=result.checked;for(const failure of result.failures)failures.push({theme,screen,...failure});}
  for(const theme of appearance.themes){
   await page.locator('[data-action=settings]').click();await page.check(`input[name=theme][value=${theme.id}]`);await audit(theme.id,'settings');await page.locator('[data-action=close]').click();
   await page.locator('.start-guide').evaluate(el=>el.open=true);await audit(theme.id,'library');
   await page.locator('.continue-card .text-button').hover();await audit(theme.id,'library-hover');
   if(['paper','rose','sepia'].includes(theme.id)){await page.locator('.start-guide').evaluate(el=>el.open=false);await page.screenshot({path:`artifacts/contrast-library-${theme.id}.png`});}
   await page.locator('.title-row [data-action=new]').click();await page.locator('#story-advanced').evaluate(el=>el.open=true);await audit(theme.id,'create');await page.locator('[data-action=close]').click();
   await page.locator('.book-title').first().click();await audit(theme.id,'reader');await page.locator('[data-action=appearance]').click();await audit(theme.id,'typography');await page.locator('[data-action=close]').click();
   await page.locator('[data-action=writing]').click();await audit(theme.id,'writing');await page.locator('[data-action=inbox]').first().click();await audit(theme.id,'inbox');
   if(theme.id==='ocean')await page.screenshot({path:'artifacts/contrast-writing-ocean.png'});
   await page.locator('[data-action=close-inbox]').click();await page.locator('.sidebar [data-action=library]').click();
  }
  fs.writeFileSync('artifacts/contrast-failures.json',JSON.stringify(failures,null,2));
  assert.deepEqual(errors,[]);assert.equal(failures.length,0,JSON.stringify([...new Map(failures.map(f=>[f.theme+'/'+f.element,f])).values()].slice(0,40),null,2));
  console.log(`PASS: ${count} rendered text/field checks across all 10 themes, library/hover/settings/create/reader/typography/writing/inbox; contrast ≥4.5:1 including opacity and gradient stops. No API calls.`);
 }finally{if(app)await app.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
