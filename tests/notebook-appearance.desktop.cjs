const {testCredentialArgs}=require('./mac-keychain.cjs'),{_electron}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Store}=require('../electron/store.cjs'),demo=require('../electron/demo.cjs'),appearance=require('../electron/appearance.json');
const {auditText}=require('./contrast-audit.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'leaflight-notebook-themes-'));let app;const errors=[],failures=[];
 const store=new Store(path.join(dir,'library.sqlite'));let b=store.create({language:'en',level:'B1',genre:'fantasy',words:500,totalChapters:3,preferences:''},demo.plan);b=store.append(b.id,demo.chapters[0]);
 for(const [i,kind] of ['highlight','vocabulary','sentence','note'].entries())b=store.saveAnnotation(b.id,{kind,color:['yellow','green','blue','pink'][i],chapterId:b.chapters[0].id,quote:b.chapters[0].text.slice(0,35),start:{paragraph:0,index:0},end:{paragraph:0,index:35},comment:'A saved note with details. 町の図書館。',tags:['reading','日本語']});store.close();
 const results=[];
 try{
  const env={...process.env,NODE_ENV:'test',LEAFLIGHT_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;app=await _electron.launch({...(process.env.LEAFLIGHT_PACKAGED?{executablePath:process.env.LEAFLIGHT_PACKAGED,args:testCredentialArgs}:{args:[path.resolve('.'),...testCredentialArgs]}),env});const page=await app.firstWindow();page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});
  await app.evaluate(()=>{global.fetch=async()=>{throw Error('No live requests');};});
  for(const locale of ['zh','en','ja'])for(const theme of appearance.themes){
   await page.evaluate(async({locale,theme})=>{await window.leaflight.call('save-settings',{uiLanguage:locale});await window.leaflight.call('save-reader',{font:'serif',theme,size:20,line:1.85,width:720,mode:'pages',effect:'none',showReadings:true});},{locale,theme:theme.id});
   await page.reload();await page.locator('.book-title').first().click();await app.browserWindow(page).then(w=>w.evaluate(win=>win.setSize(960,820)));
   await page.locator('[data-action=notebook]').click();await page.locator('.note-card').first().waitFor();
   assert(await page.locator('#app').evaluate(el=>el.inert),'background must be inert');
   await page.keyboard.press('Shift+Tab');assert(await page.evaluate(()=>!!document.activeElement.closest('.book-notebook')),'focus escaped notebook');
   for(const state of ['notebook','editor']){
    if(state==='editor')await page.locator('[data-note-action=edit]').first().click();
    const result=await page.evaluate(auditText);results.push({locale,theme:theme.id,state,checked:result.checked,minimum:result.minimum});failures.push(...result.failures.map(f=>({...f,locale,theme:theme.id,state})));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'window overflows');
    const box=await page.locator(state==='editor'?'.note-editor':'.book-notebook').boundingBox();assert(box.x>=0&&box.x+box.width<=960&&box.y>=0&&box.y+box.height<=820,JSON.stringify(box));
   }
   await page.keyboard.press('Escape');await page.keyboard.press('Escape');assert.equal(await page.locator('#app').evaluate(el=>el.inert),false);
  }
  fs.writeFileSync('artifacts/notebook/appearance.json',JSON.stringify({results,failures},null,2));assert.deepEqual(failures,[]);assert.deepEqual(errors,[]);
  console.log('PASS: notebook/editor text contrast ≥4.5:1 in all 10 themes × 3 UI languages, 960px fit, inert background and keyboard focus.');
 }finally{if(app)await app.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
