// Only the existing, disposable LeaflightTablet emulator. No personal device or credentials.
const {_android}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const cp=require('node:child_process'),os=require('node:os');
const {book,backup}=require('./notebook-fixture.cjs');
(async()=>{
 const devices=await _android.devices(),d=devices.find(x=>x.serial()==='emulator-5580');assert(d);assert.equal((await d.shell('getprop ro.boot.qemu.avd_name')).toString().trim(),'LeaflightTablet');
 const pkg='local.leaflight.reader',apk=path.resolve(__dirname,'../build/Leaflight-Reader-'+require('../version.json').version+'-debug.apk'),out=path.resolve('artifacts/android-notebook');fs.mkdirSync(out,{recursive:true});let page;const errors=[];
 async function connect(){page=await (await d.webView({pkg},{timeout:60000})).page();page.on('pageerror',e=>errors.push(e.message));await page.locator('.shelf-header').waitFor();}
 async function open(){await page.locator(`[data-action=open][data-id=${book.id}]`).first().click();await page.waitForFunction(()=>!!document.querySelector('#progress')?.textContent);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
 async function read(){return page.evaluate(async id=>{const db=await new Promise(r=>{const q=indexedDB.open('leaflight-reader');q.onsuccess=()=>r(q.result);});const b=await new Promise(r=>{const q=db.transaction('books').objectStore('books').get(id);q.onsuccess=()=>r(q.result);});db.close();return b;},book.id);}
 async function select(start,end){await page.evaluate(({start,end})=>{const p=document.querySelector('#prose p'),w=document.createTreeWalker(p,NodeFilter.SHOW_TEXT),nodes=[];while(w.nextNode())if(!w.currentNode.parentElement.closest('rt'))nodes.push(w.currentNode);const at=i=>{for(const n of nodes){if(i<=n.length)return [n,i];i-=n.length;}throw Error('offset');};const r=document.createRange();r.setStart(...at(start));r.setEnd(...at(end));getSelection().removeAllRanges();getSelection().addRange(r);document.dispatchEvent(new Event('selectionchange'));},{start,end});await page.locator('.selection-tools').waitFor({state:'visible'});}
 async function save(text){await page.locator('#note-form [name=comment]').fill(text);await page.locator('#note-form [name=tags]').fill('mobile, 日本語');await page.locator('#note-form [type=submit]').click();await page.locator('#note-form').waitFor({state:'detached'});}
 async function xml(){await d.shell('am force-stop com.microsoft.playwright.androiddriver');await d.shell('uiautomator dump /sdcard/leaflight-notebook-ui.xml');return (await d.shell('cat /sdcard/leaflight-notebook-ui.xml')).toString();}
 async function systemTap(predicate,label){for(let n=0;n<12;n++){const layout=await xml(),node=(layout.match(/<node [^>]+>/g)||[]).find(n=>predicate(n)&&n.includes('enabled="true"'));if(node){const b=node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);assert(b);await d.shell(`input tap ${Math.round((+b[1]+ +b[3])/2)} ${Math.round((+b[2]+ +b[4])/2)}`);return;}await new Promise(r=>setTimeout(r,200));}throw Error('Missing system control '+label);}
 async function savePDF(name){
  const layout=await xml();fs.writeFileSync(path.join(out,'print-layout.xml'),layout);
  if(!layout.includes('Save as PDF')){await systemTap(n=>n.includes('destination_spinner'),'destination');await systemTap(n=>n.includes('text="Save as PDF"'),'Save as PDF');}
  await systemTap(n=>n.includes('resource-id="com.android.printspooler:id/print_button"'),'PDF save button');
  await systemTap(n=>n.includes('package="com.google.android.documentsui"')&&n.includes('class="android.widget.EditText"'),'filename');
  await d.shell('input keycombination 113 29');await d.shell('input text '+name);
  await systemTap(n=>n.includes('resource-id="android:id/button1"')&&n.includes('package="com.google.android.documentsui"'),'save document');
  for(let i=0;i<80;i++){const result=(await d.shell('ls /sdcard/Download/'+name+'.pdf 2>/dev/null')).toString();if(result.includes(name)){const target=path.join(out,name+'.pdf');cp.execFileSync(path.join(process.env.ANDROID_SDK_ROOT||path.join(os.homedir(),'Library/Android/sdk'),'platform-tools/adb'),['-s',d.serial(),'pull','/sdcard/Download/'+name+'.pdf',target],{stdio:'pipe'});const bytes=fs.readFileSync(target);if(bytes.length>1000&&bytes.subarray(0,5).equals(Buffer.from('%PDF-'))&&bytes.subarray(-40).includes(Buffer.from('%%EOF'))){console.log('PASS saved system PDF '+name+' ('+bytes.length+' bytes)');return;}}await new Promise(r=>setTimeout(r,200));}throw Error('Saved PDF not found');
 }
 try{
  await d.shell('rm -f /sdcard/Download/Leaflight-notebook-native.pdf /sdcard/Download/Leaflight-reading-native.pdf');
  await d.shell('am force-stop com.google.android.documentsui');await d.shell('am force-stop com.android.printspooler');await d.shell('am force-stop '+pkg);await d.shell('am start -W -n '+pkg+'/.MainActivity');await connect();
  if(process.env.READER_NOTEBOOK_PDF_ONLY){await d.shell('am force-stop '+pkg);await d.installApk(apk);await d.shell('am start -W -n '+pkg+'/.MainActivity');await connect();assert.equal((await read()).annotations.length,5);await open();await page.locator('.reader-header [data-action=notebook]').click();await page.selectOption('[data-note-filter=kind]','vocabulary');}else{
  // Seed only a synthetic fixture in the old app. Leave unrelated emulator books/settings intact.
  await page.evaluate(async incoming=>{const db=await new Promise(r=>{const q=indexedDB.open('leaflight-reader');q.onsuccess=()=>r(q.result);});await new Promise((resolve,reject)=>{const tx=db.transaction('books','readwrite');tx.objectStore('books').put(incoming);tx.oncomplete=resolve;tx.onerror=reject;});db.close();},{...book,annotations:undefined});
  await d.shell('am force-stop '+pkg);await d.installApk(apk);await d.shell('am force-stop com.google.android.documentsui');await d.shell('am start -W -n '+pkg+'/.MainActivity');await connect();assert.equal((await read()).chapters.length,2);console.log('PASS upgrade and retained synthetic book');
  await d.push(Buffer.from(JSON.stringify(backup)),'/sdcard/Download/Leaflight-notebook-test.json');
  // The native file picker is covered by the reader suite; select a synthetic backup here too.
  await page.locator('[data-action=import]').first().click();await systemTap(n=>n.includes('content-desc="Show roots"'),'Show roots');await systemTap(n=>n.includes('text="Downloads"')&&n.includes('resource-id="android:id/title"'),'Downloads');await systemTap(n=>n.includes('text="Leaflight-notebook-test.json"'),'fixture');
  await page.waitForFunction(()=>document.querySelector('#toast')?.textContent.includes('导入完成'));assert.equal((await read()).annotations[0].id,'desktop-note');await open();assert(await page.evaluate(()=>!!CSS.highlights));console.log('PASS native SAF import of desktop annotations');
  // Real long press on an English word (Android shell coordinates are physical pixels).
  await page.locator('[data-action=contents]').click();await page.locator('[data-action=chapter][data-index="1"]').click();await page.waitForTimeout(250);
  const position=await page.evaluate(()=>{const p=document.querySelector('#prose p'),n=p.firstChild,r=document.createRange(),start=n.textContent.indexOf('traveller');r.setStart(n,start);r.setEnd(n,start+9);const q=r.getBoundingClientRect();return {x:q.x+q.width/2,y:q.y+q.height/2,scale:devicePixelRatio,innerHeight,top:screen.height-innerHeight};});
  const x=Math.round(position.x*position.scale),y=Math.round((position.y+24)*position.scale);const left=await page.locator('#reader-scroll').evaluate(e=>e.scrollLeft);await d.shell(`input swipe ${x} ${y} ${x} ${y} 900`);
  await page.locator('.selection-tools').waitFor({state:'visible',timeout:8000});assert.equal(await page.locator('#reader-scroll').evaluate(e=>e.scrollLeft),left);
  await page.locator('[data-note-kind=highlight]').click();await save('Native long-press comment.');console.log('PASS native long press and comment save');
  await page.locator('[data-action=contents]').click();await page.locator('[data-action=chapter][data-index="0"]').click();await page.waitForTimeout(200);
  await select(11,14);await page.locator('[data-note-kind=vocabulary]').click();assert.equal(await page.locator('#note-form blockquote').textContent(),'図書館');await save('図書館 = library.');
  await select(0,24);await page.locator('[data-note-kind=sentence]').click();await save('Native sentence collection.');
  await page.locator('.reader-header [data-action=notebook]').click();await page.locator('[data-note-action=new]').click();await save('Native whole-book reflection.');assert.equal((await read()).annotations.length,5);
  await d.shell('settings put secure show_ime_with_hard_keyboard 1');const fullHeight=await page.evaluate(()=>screen.height);await page.selectOption('[data-note-filter=kind]','vocabulary');await page.locator('[data-note-action=edit]').click();await page.locator('#note-form [name=comment]').fill('Updated mobile definition.');const box=await page.locator('#note-form textarea').boundingBox(),scale=await page.evaluate(()=>devicePixelRatio);await d.shell(`input tap ${Math.round((box.x+20)*scale)} ${Math.round((box.y+44)*scale)}`);await page.waitForFunction(height=>visualViewport.height<height-100,fullHeight,{timeout:5000});fs.writeFileSync(path.join(out,'native-editor-keyboard.png'),await d.screenshot());await page.locator('#note-form [type=submit]').click();await page.locator('#note-form').waitFor({state:'detached'});
  await page.screenshot({path:path.join(out,'native-notebook.png')});
  }
  // Cancel one system print job, then export both modes through Android Save-as-PDF.
  await page.locator('[data-note-action=pdf]').click();assert((await xml()).includes('com.android.printspooler'));await d.shell('input keyevent 4');await page.waitForTimeout(300);
  await page.locator('[data-note-action=pdf]').click();await savePDF('Leaflight-notebook-native');
  await page.locator('button[data-note-action=close]').click();await page.locator('[data-action=contents]').click();await page.locator('[data-action=reading-pdf]').click();await savePDF('Leaflight-reading-native');
  await page.locator('[data-action=close]').click();await page.locator('[data-action=focus]').first().click();
  // Android's first-use fullscreen tutorial owns Back until acknowledged.
  if((await xml()).includes('immersive_cling_title'))await systemTap(n=>n.includes('resource-id="com.android.systemui:id/ok"'),'fullscreen tutorial');
  // System-dialog acknowledgement can outlast the temporary reading controls.
  if(!await page.locator('.focus-notebook').isVisible())await page.locator('#reader-scroll').click({position:{x:8,y:8}});
  await page.locator('.focus-notebook').click();await d.shell('input keyevent 4');await page.waitForSelector('.book-notebook',{state:'detached'});assert(await page.locator('body').evaluate(e=>e.classList.contains('focused')));await d.shell('input keyevent 4');await page.waitForFunction(()=>!document.body.classList.contains('focused'));
  await page.waitForSelector('.book-notebook',{state:'detached'});await page.locator('.reader-header [data-action=notebook]').click();await d.shell('settings put system accelerometer_rotation 0');await d.shell('settings put system user_rotation 1');await page.waitForFunction(()=>innerWidth>innerHeight);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await d.shell('input keyevent 4');await d.shell('settings put system user_rotation 0');
  const saved=await read();await d.shell('am force-stop '+pkg);await d.installApk(apk);await d.shell('am force-stop com.google.android.documentsui');await d.shell('am start -W -n '+pkg+'/.MainActivity');await connect();assert.deepEqual((await read()).annotations,saved.annotations);assert.deepEqual(errors,[]);cp.execFileSync('python3',[path.resolve(__dirname,'notebook-pdf-check.py')],{stdio:'inherit'});
  console.log('PASS: Android APK upgrade retains data, desktop note migration, native long press, four note types, keyboard, filtering/editing, real PDF save/cancel, Back/fullscreen/rotation, signed reinstall.');
 }finally{await d.shell('am force-stop com.microsoft.playwright.androiddriver').catch(()=>{});await d.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
