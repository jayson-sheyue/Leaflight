const {_electron}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {Store}=require('../electron/store.cjs'),{JobQueue}=require('../electron/jobs.cjs');
const {testCredentialArgs}=require('./mac-keychain.cjs'),demo=require('../electron/demo.cjs');

(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'leaflight-ui-hierarchy-'));let app;
 const store=new Store(path.join(dir,'library.sqlite'));
 let book=store.create({language:'ja',level:'N4',genre:'fantasy',words:800,totalChapters:6,preferences:''},{...demo.plan,title:'星を渡る舟',outline:['一','二','三','四','五','六']});
 for(let i=0;i<2;i++)book=store.append(book.id,{...demo.chapters[i],title:'図書館の物語',text:'小さな図書館で、新しい物語を読みました。'.repeat(60),readings:[]});
 const queue=new JobQueue(store,async()=>{}),now=new Date().toISOString();
 for(let i=0;i<5;i++)queue.save({id:'layout-job-'+i,type:'chapter-batch',status:'failed',title:'星を渡る舟 · 続きの物語',model:'deepseek-v4-pro-a-long-model-name',provider:'deepseek',bookId:book.id,payload:{id:book.id,start:0,end:5},progress:{completed:2,total:5},result:{bookId:book.id,chapterId:book.chapters[0].id},stage:'生成失败，请查看详情',error:'Offline test: connection unavailable.',revision:2,readRevision:0,createdAt:now,updatedAt:now,events:[{at:now,stage:'等待执行'},{at:now,stage:'生成失败，请查看详情'}]});
 queue.shutdown();store.close();fs.mkdirSync('artifacts',{recursive:true});
 try{
  const env={...process.env,NODE_ENV:'test',LEAFLIGHT_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
  app=await _electron.launch({...(process.env.LEAFLIGHT_PACKAGED?{executablePath:process.env.LEAFLIGHT_PACKAGED,args:testCredentialArgs}:{args:[path.resolve('.'),...testCredentialArgs]}),env});
  const page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await app.evaluate(()=>{global.fetch=async()=>{throw Error('UI hierarchy QA must stay offline');};});
  await page.locator('.book-title').first().click();await page.locator('#prose').waitFor();
  async function call(channel,payload){const r=await page.evaluate(async({channel,payload})=>window.leaflight.call(channel,payload),{channel,payload});assert(r.ok,r.error);return r.value;}
  const win=await app.browserWindow(page);
  for(const width of [1360,1120,960]){
   await win.evaluate((w,width)=>w.setSize(width,900),width);
   const before=await page.locator('.reader-pane').boundingBox();
   await page.locator('.sidebar [data-action=inbox]').click();
   const after=await page.locator('.reader-pane').boundingBox();assert.deepEqual(after,before,'drawer must overlay without resizing the prose');
   assert(await page.locator('.toc').isVisible());
   const metrics=await page.locator('.job-card').first().evaluate(card=>{
    const actions=card.querySelector('.job-actions'),note=card.querySelector('.retry-config');
    return {wrapped:getComputedStyle(actions).flexWrap,nested:actions.contains(note),noteFont:getComputedStyle(note).fontSize,noteBottom:note.getBoundingClientRect().bottom,actionsTop:actions.getBoundingClientRect().top,buttons:[...actions.querySelectorAll('button')].map(b=>({width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height,top:b.getBoundingClientRect().top})),background:getComputedStyle(document.querySelector('.inbox')).backgroundColor,overflow:document.documentElement.scrollWidth>innerWidth};
   });
   assert.equal(metrics.wrapped,'wrap');assert.equal(metrics.nested,false);assert.equal(metrics.noteFont,'11px');assert(metrics.noteBottom<=metrics.actionsTop);
   assert(metrics.buttons.every(b=>b.width>=90&&b.height<=55),JSON.stringify(metrics));assert.equal(metrics.buttons[0].top,metrics.buttons[1].top);
   assert(!metrics.background.startsWith('rgba('),'drawer must be fully opaque');assert.equal(metrics.overflow,false);
   assert.equal(await page.locator('[role=progressbar]').first().getAttribute('aria-valuenow'),'40');
   const ratio=await page.locator('.job-progress-track').first().evaluate(el=>el.firstElementChild.getBoundingClientRect().width/el.getBoundingClientRect().width);assert(Math.abs(ratio-.4)<.01);
   await page.locator('[data-action=close-inbox]').click();
  }
  await win.evaluate(w=>w.setSize(1360,900));
  for(const [locale,theme] of [['zh','paper'],['en','sepia'],['ja','night']]){
   await call('save-settings',{uiLanguage:locale});await page.reload();await page.locator('.title-row').waitFor();await page.locator('[data-action=settings]').click();await page.check(`input[name=theme][value=${theme}]`);await page.locator('[data-action=close]').click();await page.locator('.book-title').first().click();
   assert(await page.locator('.reader-control-group [data-action=appearance]').isVisible());
   for(const action of ['difficulty','share-pool','export'])assert(await page.locator(`.reader-secondary-actions [data-action=${action}][aria-label][title]`).isVisible());
   assert(await page.locator('.furigana-controls').isVisible());
   await page.screenshot({path:`artifacts/ui-reader-${locale}-${theme}.png`});
   await page.locator('.sidebar [data-action=inbox]').click();
   const card=page.locator('[data-job=layout-job-0]');await card.locator('summary').click();await card.locator('summary').focus();
   const scroll=await page.locator('.inbox-list').evaluate(el=>el.scrollTop);await card.locator('summary').evaluate(el=>window.__oldSummary=el);
   // Deliver a background notification with persisted job data, as the queue does.
   const next=await call('jobs-read',{items:(await call('jobs')).map(j=>({id:j.id,revision:j.revision}))});
   await app.evaluate(({BrowserWindow},next)=>BrowserWindow.getAllWindows()[0].webContents.send('jobs-updated',next),next);
   await page.waitForFunction(()=>!window.__oldSummary.isConnected&&!document.querySelector('.job-card.unread'));
   assert(await card.locator('details').evaluate(el=>el.open));assert(await card.locator('summary').evaluate(el=>el===document.activeElement));
   assert.equal(await page.locator('.inbox-list').evaluate(el=>el.scrollTop),scroll);
   for(const button of await card.locator('.job-actions button').all()){const b=await button.boundingBox();assert(b.width>=90&&b.height<65,'translated actions must remain usable');}
   await page.screenshot({path:`artifacts/ui-inbox-${locale}-${theme}.png`});
   await card.locator('[data-action=view-job]').click();assert.equal(await page.locator('.inbox').count(),0);assert(await page.locator('#prose').isVisible());
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: opaque overlay without reader resizing at 1360/1120/960, retry layout, batch progress, translated controls, disclosure/focus/scroll preservation and partial-result navigation. No API calls.');
 }finally{if(app)await app.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
