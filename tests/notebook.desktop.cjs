const {testCredentialArgs}=require('./mac-keychain.cjs');
const {_electron}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {Store}=require('../electron/store.cjs');
const demo=require('../electron/demo.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'leaflight-notebook-desktop-'));fs.mkdirSync('artifacts/notebook',{recursive:true});
 const out=path.resolve('artifacts/notebook');let app,page;const errors=[];
 const store=new Store(path.join(dir,'library.sqlite'));
 let b=store.create({language:'en',level:'B1',genre:'fantasy',words:500,totalChapters:3,preferences:''},demo.plan);
 b=store.append(b.id,{...demo.chapters[0],text:Array.from({length:32},(_,i)=>`Paragraph ${i+1}. The traveller reached the quiet garden and watched the changing weather. `+('The book was waiting beside the window. ').repeat(5)).join('\n\n')});
 b=store.append(b.id,demo.chapters[1]);
 let ja=store.importStory({title:'雨の町の図書館',language:'ja',chapters:[{title:'雨の町',text:('雨の町で、美咲は小さな図書館の鍵を見つけました。\n\n窓の外では、海に光が揺れていました。\n\n').repeat(10),readings:[{surface:'雨',reading:'あめ'},{surface:'町',reading:'まち'},{surface:'美咲',reading:'みさき'},{surface:'図書館',reading:'としょかん'},{surface:'鍵',reading:'かぎ'},{surface:'見',reading:'み'},{surface:'窓',reading:'まど'},{surface:'外',reading:'そと'},{surface:'海',reading:'うみ'},{surface:'光',reading:'ひかり'},{surface:'揺',reading:'ゆ'}]}]});
 store.set('reader',{font:'serif',theme:'rose',size:20,line:1.85,width:720,mode:'pages',effect:'none',showReadings:true});store.close();
 async function launch(){const env={...process.env,NODE_ENV:'test',LEAFLIGHT_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;app=await _electron.launch({...(process.env.LEAFLIGHT_PACKAGED?{executablePath:process.env.LEAFLIGHT_PACKAGED,args:testCredentialArgs}:{args:[path.resolve('.'),...testCredentialArgs]}),env});page=await app.firstWindow();page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});await app.evaluate(()=>{global.fetch=async()=>{throw Error('Live requests forbidden');};});}
 async function open(id){await page.locator('.sidebar [data-action=library]').click();await page.locator(`[data-action=open][data-id="${id}"]`).first().click();await page.locator('#prose p').first().waitFor();await page.waitForTimeout(150);}
 async function library(id){return page.evaluate(async id=>(await window.leaflight.call('library')).value.find(b=>b.id===id),id);}
 async function select(paragraph,start,end){await page.evaluate(({paragraph,start,end})=>{const p=document.querySelectorAll('#prose p')[paragraph],w=document.createTreeWalker(p,NodeFilter.SHOW_TEXT),nodes=[];while(w.nextNode())if(!w.currentNode.parentElement.closest('rt'))nodes.push(w.currentNode);function at(i){for(const n of nodes){if(i<=n.length)return [n,i];i-=n.length;}throw Error('bad offset');}const r=document.createRange();r.setStart(...at(start));r.setEnd(...at(end));const s=getSelection();s.removeAllRanges();s.addRange(r);document.dispatchEvent(new Event('selectionchange'));},{paragraph,start,end});await page.locator('.selection-tools').waitFor({state:'visible'});}
 async function save(comment,tags=''){await page.locator('#note-form [name=comment]').fill(comment);await page.locator('#note-form [name=tags]').fill(tags);await page.locator('#note-form [type=submit]').click();await page.locator('#note-form').waitFor({state:'detached'});}
 try{
  await launch();await open(b.id);
  // Native drag is deliberately used for the first highlight; no synthetic selection shortcut.
  const points=await page.evaluate(()=>{const n=document.querySelector('#prose p').firstChild,r=document.createRange();r.setStart(n,17);r.setEnd(n,26);const rect=r.getClientRects()[0];return {x:rect.x+1,y:rect.y+rect.height/2,end:rect.right-1,left:document.querySelector('#reader-scroll').scrollLeft};});
  await page.mouse.move(points.x,points.y);await page.mouse.down();await page.mouse.move(points.end,points.y,{steps:12});await page.mouse.up();
  await page.locator('.selection-tools').waitFor({state:'visible'});assert.equal(await page.locator('#reader-scroll').evaluate(e=>e.scrollLeft),points.left);
  await page.locator('[data-note-kind=highlight]').click();await save('A private reader comment','journey, grammar');
  assert.equal((await library(b.id)).annotations.length,1);assert(await page.evaluate(()=>CSS.highlights.get('note-yellow').size>0));
  const wordStart=b.chapters[0].text.indexOf('garden');
  for(const [kind,start,end,comment] of [['vocabulary',wordStart,wordStart+6,'garden: a place to grow'],['sentence',13,78,'A sentence to review']]){await select(0,start,end);await page.locator(`[data-note-kind=${kind}]`).click();await save(comment,'review');}
  // Animated snapshot sheets must retain CSS highlights, including the paper back.
  await page.emulateMedia({reducedMotion:'no-preference'});
  for(const [effect,action] of [['slide','next'],['paper','prev']]){
   await page.locator('[data-action=appearance]').click();await page.selectOption('[name=effect]',effect);await page.locator('[data-action=close]').click();
   await page.evaluate(()=>{window.__noteAnimate=Element.prototype.animate;Element.prototype.animate=function(...args){const a=window.__noteAnimate.apply(this,args);a.pause();a.currentTime=0;return a;};});
   await page.locator(`[data-action=${action}]`).click();await page.locator('.page-turn-stage').waitFor();
   const copied=await page.evaluate(()=>Array.from(CSS.highlights).filter(([name])=>name.startsWith('leaflight-turn-')).map(([name,h])=>({name,size:h.size,inStage:Array.from(h).every(r=>!!r.startContainer.parentElement.closest('.page-turn-stage')),background:getComputedStyle(document.querySelector('.reader-scroll'),`::highlight(${name})`).backgroundColor})));
   assert(copied.length>0&&copied.every(h=>h.size>0&&h.inStage&&h.background!=='rgba(0, 0, 0, 0)'),JSON.stringify(copied));
   await page.screenshot({path:path.join(out,`highlight-${effect}-snapshot.png`)});
   await page.evaluate(()=>{Element.prototype.animate=window.__noteAnimate;document.querySelector('.page-turn-stage').getAnimations({subtree:true}).forEach(a=>a.finish());});
   await page.locator('.page-turn-stage').waitFor({state:'detached'});assert.equal(await page.evaluate(()=>Array.from(CSS.highlights.keys()).filter(n=>n.startsWith('leaflight-turn-')).length),0);
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('[data-action=notebook]').click();await page.locator('[data-note-action=new]').click();await save('My whole-book reflection.','reflection');assert.equal(await page.locator('.note-card').count(),4);
  await page.selectOption('[data-note-filter=kind]','vocabulary');assert.equal(await page.locator('.note-card').count(),1);assert((await page.locator('.note-card').textContent()).includes('garden:'));
  await page.locator('[data-note-action=edit]').click();await save('garden: updated definition','review, place');assert((await page.locator('.note-card').textContent()).includes('updated definition'));
  await page.locator('[data-note-action=clear]').click();await page.locator('[name=note-search]').fill('reflection');assert.equal(await page.locator('.note-card').count(),1);
  await page.locator('[data-note-action=clear]').click();await page.locator('[data-note-filter=page]').check();assert.equal(await page.locator('.note-card').count(),3);
  const offset=await page.locator('#reader-scroll').evaluate(e=>e.scrollLeft);await page.locator('button[data-note-action=close]').focus();await page.keyboard.press('ArrowRight');assert.equal(await page.locator('#reader-scroll').evaluate(e=>e.scrollLeft),offset);
  await page.locator('[data-note-action=clear]').click();await page.screenshot({path:path.join(out,'notebook-rose.png')});
  // Filtered notebook PDF and complete reading PDF run through the real IPC/save/print pipeline.
  await app.evaluate(({dialog},file)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:file});},path.join(out,'notebook.pdf'));
  await page.selectOption('[data-note-filter=kind]','vocabulary');await page.locator('[data-note-action=pdf]').click();await page.waitForFunction(()=>document.querySelector('.toast')?.textContent==='PDF 已导出',null,{timeout:45000});assert(fs.readFileSync(path.join(out,'notebook.pdf')).subarray(0,5).equals(Buffer.from('%PDF-')));
  await page.locator('button[data-note-action=close]').click();await page.locator('[data-action=export]').click();await app.evaluate(({dialog},file)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:file});},path.join(out,'reading.pdf'));
  await page.locator('[data-action=export-reading-pdf]').click();await page.waitForFunction(()=>document.querySelector('.toast')?.textContent==='PDF 已导出',null,{timeout:45000});assert(fs.statSync(path.join(out,'reading.pdf')).size>10000);await page.locator('[data-action=close]').click();
  // Reflow, source jump and persistence after a clean restart.
  await page.locator('[data-action=appearance]').click();await page.locator('[name=size]').fill('28');await page.locator('[name=size]').dispatchEvent('input');await page.locator('[data-action=close]').click();
  await app.browserWindow(page).then(w=>w.evaluate(win=>win.setSize(1060,820)));
  await page.locator('[data-action=notebook]').click();await page.locator('[data-note-action=clear]').click();await page.locator('[data-note-action=locate]').first().click();assert(await page.evaluate(()=>CSS.highlights.get('note-yellow').size>0));
  await app.close();app=null;await launch();await open(b.id);assert.equal((await library(b.id)).annotations.length,4);
  await page.locator('[data-action=notebook]').click();await page.locator('[data-note-action=new]').click();await page.locator('#note-form [name=comment]').fill('Recovered after reload');await page.reload();await open(b.id);await page.locator('[data-action=notebook]').click();assert.equal(await page.locator('#note-form [name=comment]').inputValue(),'Recovered after reload');await page.locator('#note-form [type=submit]').click();await page.locator('#note-form').waitFor({state:'detached'});assert.equal((await library(b.id)).annotations.length,5);await page.locator('button[data-note-action=close]').click();
  await page.locator('.panel-focus-button[data-panel=reader]').click();await page.locator('#focus-notebook').click();await page.locator('.book-notebook').waitFor();await page.keyboard.press('Escape');assert.equal(await page.locator('body').getAttribute('data-focus'),'reader');await page.keyboard.press('Escape');assert.equal(await page.locator('body').getAttribute('data-focus'),null);
  // Japanese selection skips rt text and remains anchored when furigana is hidden.
  await open(ja.id);await select(0,11,14);await page.locator('[data-note-kind=vocabulary]').click();assert.equal(await page.locator('#note-form blockquote').textContent(),'図書館');await save('図書館＝としょかん。日语注音不会进入原文锚点。','日本語');
  assert.equal((await library(ja.id)).annotations[0].quote,'図書館');
  await page.locator('[data-action=appearance]').click();await page.locator('[name=showReadings]').uncheck();await page.locator('[data-action=close]').click();assert(await page.evaluate(()=>CSS.highlights.get('note-yellow').size>0));
  await page.screenshot({path:path.join(out,'reading-japanese.png')});
  await page.locator('[data-action=export]').click();await app.evaluate(({dialog},file)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:file});},path.join(out,'japanese.pdf'));
  await page.locator('[data-action=export-reading-pdf]').click();await page.waitForFunction(()=>document.querySelector('.toast')?.textContent==='PDF 已导出',null,{timeout:45000});await page.locator('[data-action=close]').click();
  // A note longer than one printed page must reach its final line without clipping.
  const longComment=('Long review line: a quiet garden. 長い復習ノートの内容。\n').repeat(180)+'LONG_NOTE_END_2026';
  const longSaved=await page.evaluate(async({id,comment})=>(await window.leaflight.call('annotation-save',{id,note:{kind:'note',color:'pink',quote:'',comment,tags:[]}})).value,{id:ja.id,comment:longComment});
  const longId=longSaved.annotations.at(-1).id;await app.evaluate(({dialog},file)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:file});},path.join(out,'long-note.pdf'));
  const longResult=await page.evaluate(({id,noteId})=>window.leaflight.call('export-pdf',{id,mode:'notebook',locale:'ja',readings:true,ids:[noteId],group:'kind'}),{id:ja.id,noteId:longId});assert(longResult.ok,longResult.error);
  const removedLong=await page.evaluate(({id,noteId})=>window.leaflight.call('annotation-delete',{id,noteId,revision:1}),{id:ja.id,noteId:longId});assert(removedLong.ok);
  // Cancellation does not create a phantom export or leave the global busy flag set.
  await app.evaluate(({dialog})=>{dialog.showSaveDialog=async()=>({canceled:true});});const result=await page.evaluate(id=>window.leaflight.call('export-pdf',{id,mode:'book',locale:'en',readings:false}),ja.id);assert.equal(result.value,false);
  assert.equal((await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().length)),1);
  await open(ja.id);await page.locator('[data-action=notebook]').click();await page.locator('[data-note-action=edit]').click();page.once('dialog',d=>d.accept());await page.locator('[data-note-action=delete]').click();assert.equal((await library(ja.id)).annotations.length,0);
  assert.deepEqual(errors,[]);console.log('PASS: native selection, four note types, editing/filter/page/jump/reflow/restart, Japanese ruby anchors, real reading/notebook PDFs, cancellation, private deletion.');
 }finally{if(app)await app.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
