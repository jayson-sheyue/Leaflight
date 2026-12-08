const {app,BrowserWindow,ipcMain,safeStorage,dialog,Menu,shell,nativeImage}=require('electron');
const path=require('node:path');const fs=require('node:fs');const {Store,validatePreset,validateReader}=require('./store.cjs');
const {generate,testConnection}=require('./ai.cjs');
const {planSchema,chapterSchema,planPrompt,chapterPrompt,comparisonSchema,comparisonPrompt}=require('./generation-contracts.cjs');const {epub}=require('./export.cjs');
const {analyze,adjustment,normalizeReadings,normalizeComparison}=require('./difficulty.cjs');
const {validateSnapshot,reviewSchema,reviewPrompt}=require('./writing.cjs');
const {catalog:scienceCatalog}=require('./science.cjs');
const {JobQueue}=require('./jobs.cjs');
const {batchPayload,runChapterBatch}=require('./chapter-batch.cjs');
const {listPoolStories,fetchRemotePool,poolStoryToBook,sanitizeForPool,validatePoolStory,publishToGitHub,transfer}=require('./pool.cjs');
const {AISettings}=require('./ai-settings.cjs');
const {coverage,completeReadings,WARNING:readingWarning}=require('./furigana.cjs');
const importLimits=require('./import-limits.json');
const appearance=require('./appearance.json');
const {printPDF,validateOptions:validatePDFOptions}=require('./notebook-pdf.cjs');
let pdfExporting=false;
const jobCredentials=new Map();
let store,win,jobs,aiSettings,connectionTesting=false,quitting=false;
function leaflightIcon(){const file=path.join(__dirname,'../build/icon.png');return fs.existsSync(file)?file:undefined;}
const poolDownloads=new Map();
async function poolActivity(type,title,payload,run){
 const now=new Date().toISOString(),id=require('node:crypto').randomUUID();
 const stage=type==='pool-share'?'正在准备分享包':'正在下载并校验作品';
 jobs.save({id,type,title,payload,status:'running',stage,revision:1,readRevision:0,createdAt:now,updatedAt:now,events:[{at:now,stage}]});jobs.publish();
 try{const result=await run();jobs.update(id,{status:'completed',stage:type==='pool-share'?'分享包已保存；请在投稿页上传 ZIP，收录结果会回复在投稿下。':'作品已保存到书架，可离线阅读。',result,resultBookId:result.bookId||null});return result;}
 catch(e){jobs.update(id,{status:'failed',stage:'操作未完成，可重试。',error:e.message});throw e;}
}
async function addPool(poolId){
 const existing=store.list().find(b=>b.poolId===poolId);if(existing)return existing;
 if(poolDownloads.has(poolId))return poolDownloads.get(poolId);
 const found=listPoolStories({cached:store.setting('poolCache',[])}).find(x=>x.poolId===poolId);
 if(!found)throw Error('共享书池中找不到这部作品。');
 const work=poolActivity('pool-download',found.title,{poolId},async()=>{
  let story;try{story=transfer.isCatalog(found)?validatePoolStory(await transfer.loadStory(found)):found;}catch{throw Error('作品下载或校验失败，请检查网络后重试。已有书籍不受影响。');}
  const book=store.addPoolBook(poolStoryToBook(story));return {bookId:book.id};
 }).then(r=>store.get(r.bookId)).finally(()=>poolDownloads.delete(poolId));poolDownloads.set(poolId,work);return work;
}
const localPreview=process.env.LEAFLIGHT_LOCAL_PREVIEW==='1';
if(process.env.NODE_ENV==='test'&&process.env.LEAFLIGHT_TEST_DATA)app.setPath('userData',process.env.LEAFLIGHT_TEST_DATA);
else if(localPreview){const previewPath=path.join(app.getPath('appData'),'Leaflight Local Preview');fs.mkdirSync(previewPath,{recursive:true});app.setPath('userData',previewPath);app.setPath('sessionData',previewPath);}
const dev=process.env.LEAFLIGHT_DEV_URL==='http://127.0.0.1:5173';
function githubToken(){const s=store.setting('api',{});if(s.encryptedGithubToken&&safeStorage.isEncryptionAvailable()){try{return safeStorage.decryptString(Buffer.from(s.encryptedGithubToken,'base64'));}catch{}}return '';}
async function annotateDocuments(job,documents,signal,stage=()=>{},usage={}){
 const auth=jobCredentials.get(job.id);if(!auth)throw Error('生成设置已失效，请重新提交任务。');
 let requestError;
 const result=await completeReadings(documents,async(prompt,schema,extraSignal)=>{try{const r=await generate({...auth,model:job.model,prompt,schema,signal:extraSignal,temperature:.1});for(const [k,v] of Object.entries(r.usage))if(Number.isFinite(v))usage[k]=(usage[k]||0)+v;return r.value;}catch(e){requestError=extraSignal.aborted&&!signal.aborted?Error('注音补全超时，正文已保留。'):e;throw requestError;}},signal,stage);
 if(Object.keys(usage).length)store.set('lastUsage',{...usage,provider:auth.provider,model:job.model});
 if(requestError&&job.type==='furigana')throw requestError;
 if(result.incomplete){const old=jobs.get(job.id).warnings||[];jobs.update(job.id,{warnings:[...new Set([...old,readingWarning,...(requestError?[requestError.message]:[])])]});}
 return result.documents;
}
async function runGeneration(prompt,schema,job,signal,stage=()=>{}){
 const auth=jobCredentials.get(job.id);if(!auth)throw Error('生成设置已失效，请重新提交任务。');
 const result=await generate({...auth,model:job.model,prompt,schema,signal,temperature:job.type==='review'?.2:.9});if(signal.aborted)throw Error('生成已取消。');
 store.set('lastUsage',{...result.usage,provider:auth.provider,model:job.model});
 const value=result.value,p=job.payload;
 const japanese=job.type==='preview'?p.language==='ja':job.type==='compare'?p.preset.language==='ja':['chapter','chapter-batch'].includes(job.type)&&store.get(job.bookId).preset.language==='ja';
 if(japanese){
  let docs=[];
  if(job.type==='preview'&&Array.isArray(value.outline)&&value.outline.length===p.totalChapters)docs=[{id:'sample',texts:[value.title,value.synopsis,value.sample],readings:value.sampleReadings}];
  if(['chapter','chapter-batch'].includes(job.type)&&typeof value.memory==='string'&&typeof value.text==='string'&&value.text.trim().length>=100)docs=[{id:'chapter',texts:[value.title,value.text],readings:value.readings}];
  if(job.type==='compare'&&Array.isArray(value.variants)&&value.variants.length===2)docs=value.variants.map((v,i)=>({id:String(i),texts:[v.text],readings:v.readings}));
  if(docs.length&&docs.every(d=>d.texts.every(t=>typeof t==='string'))){const repaired=await annotateDocuments(job,docs,signal,stage,{...result.usage});if(job.type==='preview')value.sampleReadings=repaired[0].readings;else if(job.type==='compare')repaired.forEach((d,i)=>value.variants[i].readings=d.readings);else value.readings=repaired[0].readings;}
 }
 return value;
}
function queueGeneration(type,payload,meta,auth){const summary=jobs.enqueue(type,payload,{...meta,model:auth.model,provider:auth.provider});if(!jobCredentials.has(summary.id))jobCredentials.set(summary.id,{apiKey:auth.apiKey,provider:auth.provider});return summary;}
function submit(type,payload){const auth=aiSettings.credentials();if(type==='furigana'){const target=store.readingTarget(payload.id,payload.chapterId);if(!coverage(target.texts,target.readings).uncoveredKanji)throw Error('注音已完整，无需补全。');if(jobs.hasBookWork(payload.id))throw Error('这部作品正在处理，请完成或取消当前任务后再补全注音。');return queueGeneration(type,{id:payload.id,chapterId:payload.chapterId},{bookId:payload.id,title:store.get(payload.id).title},auth);}if(type==='review'){store.writing.get(payload.snapshot.id);validateSnapshot(payload.snapshot);if(!['zh','en','ja'].includes(payload.feedbackLanguage))throw Error('写作数据无效。');return queueGeneration(type,payload,{draftId:payload.snapshot.id,title:payload.snapshot.title||'未命名草稿'},auth);}if(type==='preview')payload=validatePreset(payload);if(type==='chapter'||type==='chapter-batch'){const b=store.get(payload.id);if(b.chapters.length>=b.preset.totalChapters)throw Error('故事已完结。');if(type==='chapter-batch')payload=batchPayload(b,payload);return queueGeneration(type,payload,{bookId:b.id,title:b.title},auth);}if(type==='compare')validateComparison(payload);return queueGeneration(type,payload,{bookId:null,title:type==='preview'?payload.level+' · '+payload.genre:payload.levels.join(' / ')},auth);}
function validateComparison(p){validatePreset(p.preset);if(typeof p.scene!=='string'||p.scene.trim().length<10||p.scene.length>1500||!Array.isArray(p.levels)||p.levels.length!==2||p.levels[0]===p.levels[1])throw Error('难度对照参数无效。');for(const level of p.levels)validatePreset({...p.preset,level});}
async function executeJob(job,signal,stage){const p=job.payload;
 if(job.type==='furigana'){const target=store.readingTarget(p.id,p.chapterId),repaired=await annotateDocuments(job,[target],signal,stage);if(signal.aborted)throw Error('生成已取消。');store.saveReadings(p.id,p.chapterId,target.texts,repaired[0].readings,job.id);return {bookId:p.id,chapterId:p.chapterId};}
 if(job.type==='review'){const value=await runGeneration(reviewPrompt(p.snapshot,p.feedbackLanguage),reviewSchema,job,signal,stage);stage('正在检查并保存写作评审');if(signal.aborted)throw Error('生成已取消。');const review=store.writing.record(job.id,p.snapshot,value,p.feedbackLanguage,job.model,job.provider);return {draftId:review.draftId,reviewId:review.id};}
 if(job.type==='preview'){const plan=await runGeneration(planPrompt(p),planSchema,job,signal,stage);stage('正在检查试读与难度');if(typeof plan.title!=='string'||typeof plan.synopsis!=='string'||typeof plan.bible!=='string'||typeof plan.sample!=='string'||!Array.isArray(plan.outline)||plan.outline.length!==p.totalChapters||!plan.outline.every(x=>typeof x==='string'))throw Error('规划返回不完整，请重试。');if(plan.preferenceNotes!==undefined&&(!Array.isArray(plan.preferenceNotes)||plan.preferenceNotes.length>12||!plan.preferenceNotes.every(x=>typeof x==='string'&&x.length<=1600)))throw Error('规划返回不完整，请重试。');plan.sampleReadings=normalizeReadings(plan.sampleReadings);plan.sampleDifficulty=analyze(plan.sample,p,0,plan.sampleReadings);if(signal.aborted)throw Error('生成已取消。');return {preset:p,plan};}
 if(job.type==='chapter-batch')return runChapterBatch(store,job,signal,stage,(prompt,_job,_signal)=>runGeneration(prompt,chapterSchema,_job,_signal,stage));
 if(job.type==='chapter'){const b=store.get(p.id);if(b.chapters.length>=b.preset.totalChapters)throw Error('故事已完结。');const result=await runGeneration(chapterPrompt(b),chapterSchema,job,signal,stage);stage('正在检查并归档章节');if(signal.aborted)throw Error('生成已取消。');const saved=store.append(b.id,result,job.id);return {bookId:saved.id,chapterId:saved.chapters.at(-1).id};}
 if(job.type==='compare'){const result=await runGeneration(comparisonPrompt(p.preset,p.scene,p.levels),comparisonSchema,job,signal,stage);stage('正在检查难度对照');if(!Array.isArray(result.variants)||result.variants.length!==2||!result.variants.every((x,i)=>x.level===p.levels[i]&&typeof x.text==='string'&&x.text.trim().length>50&&x.text.length<15000))throw Error('规划返回不完整，请重试。');const comparison=normalizeComparison({language:p.preset.language||'en',scene:p.scene,createdAt:new Date().toISOString(),variants:result.variants});if(signal.aborted)throw Error('生成已取消。');store.set('lastComparison',comparison);return {comparison,preset:p.preset};}
 throw Error('不支持此操作。');
}
function settings(){return {...aiSettings.public(),localPreview,uiLanguage:store.setting('uiLanguage','zh'),poolNickname:store.setting('poolNickname',''),reader:store.setting('reader',{}),presets:store.setting('presets',[]),lastUsage:store.setting('lastUsage',null)};}
function demo(){const old=store.list().find(b=>b.demo);if(old)return old;const p={level:'B1',genre:'fantasy',words:500,totalChapters:3,preferences:'A gentle mystery in a coastal town.'};const d=require('./demo.cjs');let b=store.create(p,d.plan);for(const c of d.chapters)b=store.append(b.id,c);b.demo=true;return store.put(b);}
async function handle(command,p={}){switch(command){
 case 'science-source':{const source=scienceCatalog.sources.find(s=>s.id===p.id);if(!source)throw Error('找不到这份科学课程依据。');await shell.openExternal(source.url);return true;}
 case 'writing-list':return store.writing.list();
 case 'writing-trash':return store.writing.trash();
 case 'writing-recover':return store.writing.recover(p.id);
 case 'writing-delete':{if(jobs.hasDraftWork(p.id))throw Error('这篇草稿正在评审，请先在消息盒子取消相关任务。');const d=store.writing.get(p.id,true);const result=await dialog.showMessageBox(win,{type:'warning',title:uiText('永久删除这篇草稿？'),message:uiText('永久删除这篇草稿？'),detail:(d.title||uiText('未命名草稿'))+'\n\n'+uiText('将永久删除正文、题目、评审历史及相关任务记录，无法在应用内恢复。需要保留的稿件请使用归档。'),buttons:[uiText('取消'),uiText('永久删除')],defaultId:0,cancelId:0,noLink:true});if(result.response!==1)return false;if(jobs.hasDraftWork(p.id))throw Error('这篇草稿正在评审，请先在消息盒子取消相关任务。');store.writing.remove(p.id);jobs.publish();return true;}

 case 'writing-new':return store.writing.create(p);
 case 'writing-save':return store.writing.save(p);
 case 'writing-archive':return store.writing.archive(p.id,!!p.archived);
 case 'writing-reviews':return store.writing.reviews(p.id);
 case 'writing-review':return store.writing.review(p.id);
 case 'review-writing':{const snapshot=store.writing.get(p.id);if(p.version!==snapshot.version)throw Error('草稿已在别处更新，请重新打开后再编辑。');return submit('review',{snapshot,feedbackLanguage:store.setting('uiLanguage','zh')});}
 case 'writing-export':{const d=store.writing.get(p.id);const result=await dialog.showSaveDialog(win,{title:dialogText('export'),buttonLabel:dialogText('save'),defaultPath:(d.title.replace(/[<>:"/\\|?*\x00-\x1f]/g,'').slice(0,80)||'writing')+'.txt',filters:[{name:'Text',extensions:['txt']}]});if(result.canceled)return false;fs.writeFileSync(result.filePath,d.text);return true;}
 case 'trash':return store.listTrash();
 case 'delete-book':if(jobs.hasBookWork(p.id))throw Error('这部作品正在生成，请先在消息盒子取消相关任务。');return store.remove(p.id);
 case 'recover-book':return store.recover(p.id);
 case 'library':return store.list();
 case 'import-story':{const book=store.importStory(p);return book;}
 case 'settings':return settings();
 case 'save-settings':{if(p.uiLanguage!==undefined&&!['zh','en','ja'].includes(p.uiLanguage))throw Error('界面语言无效。');aiSettings.save(p);if(p.uiLanguage){store.set('uiLanguage',p.uiLanguage);buildMenu();}return settings();}
 case 'test-connection':{if(connectionTesting)throw Error('连接测试正在进行，请等待完成。');const auth=aiSettings.credentials(p);connectionTesting=true;try{return await testConnection(auth);}finally{connectionTesting=false;}}
 case 'save-reader':validateReader(p);store.set('reader',p);return p;
 case 'save-presets':if(!Array.isArray(p)||p.length>100)throw Error('预设数量无效。');for(const x of p){if(typeof x.name!=='string'||x.name.length>80)throw Error('预设名称无效。');validatePreset(x.preset);}p=p.map(x=>({...x,preset:validatePreset(x.preset)}));store.set('presets',p);return p;
 case 'preview':return submit('preview',p);
 case 'generate':return submit('chapter',p);
 case 'generate-batch':return submit('chapter-batch',p);
 case 'compare':return submit('compare',p);
 case 'repair-readings':return submit('furigana',p);
 case 'create':{const job=jobs.get(p.jobId);if(job.type!=='preview'||job.status!=='completed')throw Error('请先生成试读。');if(job.resultBookId)return store.get(job.resultBookId);store.db.exec('BEGIN IMMEDIATE');try{const b=store.create(job.result.preset,job.result.plan);jobs.update(job.id,{resultBookId:b.id,readRevision:job.revision+1});store.db.exec('COMMIT');return b;}catch(error){store.db.exec('ROLLBACK');throw error;}}
 case 'jobs':return jobs.list();
 case 'job':return jobs.get(p.id);
 case 'jobs-read':return jobs.read(p.items||[]);
 case 'cancel':return jobs.cancel(p.id);
 case 'retry-job':{const job=jobs.get(p.id);if(job.type==='pool-download')return addPool(job.payload.poolId);if(job.type==='pool-share')return handle('pool-share-browser',job.payload);if(!['failed','cancelled','interrupted'].includes(job.status))throw Error('此任务暂不能重试。');return submit(job.type,job.payload);}
 case 'difficulty':{const b=store.get(p.id);if(p.chapterId==='sample')return {report:analyze(b.sample,b.preset,0,b.sampleReadings),feedback:null,adjustment:adjustment(b)};const c=b.chapters.find(c=>c.id===p.chapterId);if(!c)throw Error('找不到这部作品。');return {report:analyze(c.text,b.preset,c.calibrationUsed||0,c.readings),feedback:(b.feedback||[]).find(x=>x.chapterId===c.id)?.rating||null,adjustment:adjustment(b)};}
 case 'feedback':return store.feedback(p.id,p.chapterId,p.rating);
 case 'comparison':return normalizeComparison(store.setting('lastComparison',null));
 case 'progress':return store.progress(p.id,p.progress);
 case 'annotation-save':return store.saveAnnotation(p.id,p.note);
 case 'annotation-delete':return store.deleteAnnotation(p.id,p.noteId,p.revision);
 case 'export-pdf':{
  if(pdfExporting)throw Error('PDF 导出正在进行，请稍候。');
  validatePDFOptions(p);const b=store.get(p.id);pdfExporting=true;let temporary;
  try{const result=await dialog.showSaveDialog(win,{title:uiText(p.mode==='book'?'导出阅读 PDF':'导出笔记 PDF'),buttonLabel:dialogText('save'),defaultPath:`${b.title.replace(/[<>:"/\\|?*\x00-\x1f]/g,'').slice(0,80)||'story'}-${p.mode}.pdf`,filters:[{name:'PDF',extensions:['pdf']}]});if(result.canceled||!result.filePath)return false;const bytes=await printPDF(BrowserWindow,b,p);temporary=result.filePath+'.'+require('node:crypto').randomUUID()+'.tmp';fs.writeFileSync(temporary,bytes,{flag:'wx'});fs.renameSync(temporary,result.filePath);temporary=null;return true;}finally{if(temporary)try{fs.unlinkSync(temporary);}catch{}pdfExporting=false;}
 }
 case 'bookmark':return store.bookmark(p.id,p.progress);
 case 'remove-bookmarks':return store.removeBookmarks(p.id,p.ids);
 case 'reanchor':return store.reanchor(p.id,p.marks);
 case 'export':{const b=store.get(p.id);if(!['txt','epub'].includes(p.format))throw Error('无效的导出格式。');const result=await dialog.showSaveDialog(win,{title:dialogText('export'),buttonLabel:dialogText('save'),defaultPath:`${b.title.replace(/[<>:"/\\|?*\x00-\x1f]/g,'').slice(0,80)||'story'}.${p.format}`,filters:[{name:p.format.toUpperCase(),extensions:[p.format]}]});if(result.canceled)return false;const bytes=p.format==='epub'?epub(b):`${b.title}\n${b.source==='import'?'Imported to Leaflight':'AI generated with Leaflight'}\n\n${b.synopsis}\n\n${b.chapters.map(c=>`${c.title}\n\n${c.text}`).join('\n\n\n')}`;fs.writeFileSync(result.filePath,bytes);return true;}
 case 'backup':{const r=await dialog.showSaveDialog(win,{title:dialogText('backup'),buttonLabel:dialogText('save'),defaultPath:'Leaflight-backup.json',filters:[{name:'Leaflight backup',extensions:['json']}]});if(r.canceled)return false;fs.writeFileSync(r.filePath,JSON.stringify(store.backup(),null,2));return true;}
 case 'restore':{const r=await dialog.showOpenDialog(win,{title:dialogText('restore'),buttonLabel:dialogText('open'),properties:['openFile'],filters:[{name:'Leaflight backup',extensions:['json']}]});if(r.canceled)return false;if(fs.statSync(r.filePaths[0]).size>importLimits.maxBackupBytes)throw Error('备份文件超过 128 MiB，请分批迁移作品。');const result=store.restore(JSON.parse(fs.readFileSync(r.filePaths[0],'utf8')));buildMenu();return result;}
 case 'pool-list':return {stories:listPoolStories({cached:store.setting('poolCache',[])}),syncedAt:store.setting('poolSyncedAt',null)};
 case 'pool-sync':{const res=await fetchRemotePool({cached:store.setting('poolCache',[]),fetchImpl:global.fetch});store.set('poolCache',res.stories);if(res.online)store.set('poolSyncedAt',res.syncedAt);else res.syncedAt=store.setting('poolSyncedAt',null);return res;}
 case 'pool-add':return addPool(p.poolId);
 case 'pool-share-issue':{const b=store.get(p.id);if(typeof p.sharedBy==='string'&&p.sharedBy.trim())store.set('poolNickname',p.sharedBy.trim().slice(0,60));const apiConf=store.setting('api',{model:'gemini-2.5-flash'});let token=githubToken();if(p.clearGithubToken){delete apiConf.encryptedGithubToken;store.set('api',apiConf);token='';}else if(typeof p.githubToken==='string'&&p.githubToken.trim()&&!/^[•●*]{4,}$/u.test(p.githubToken.trim())){token=p.githubToken.trim();if(safeStorage.isEncryptionAvailable()){apiConf.encryptedGithubToken=safeStorage.encryptString(token).toString('base64');store.set('api',apiConf);}}const res=await publishToGitHub(b,{sharedBy:p.sharedBy,note:p.note,token,fetchImpl:global.fetch});store.set('poolCache',listPoolStories({cached:[res.story,...store.setting('poolCache',[])]}));return {...res,settings:settings()};}
 case 'pool-share-page':{const j=jobs.get(p.id);if(j.type==='pool-share'&&j.result?.url)await shell.openExternal(j.result.url);return true;}
 case 'pool-share-browser':{const b=store.get(p.id);if(typeof p.sharedBy==='string')store.set('poolNickname',p.sharedBy.trim().slice(0,60));const pkg=sanitizeForPool(b,{sharedBy:p.sharedBy,note:p.note});
 const r=await dialog.showSaveDialog(win,{title:uiText('保存分享包'),buttonLabel:dialogText('save'),defaultPath:pkg.story.poolId+'.leaflight-share.zip',filters:[{name:'Leaflight share package',extensions:['zip']}]});if(r.canceled)return false;
 return poolActivity('pool-share',b.title,{id:b.id,sharedBy:p.sharedBy},async()=>{let bytes;try{bytes=await transfer.createShareZip(pkg.exportPayload);}catch(e){if(e.message==='share-too-large')throw Error('分享包超出大小限制，请减少本次分享的章节。');throw e;}const temp=r.filePath+'.leaflight-tmp';try{fs.writeFileSync(temp,bytes);fs.renameSync(temp,r.filePath);}finally{fs.rmSync(temp,{force:true});}const post=transfer.submission(pkg.story);shell.showItemInFolder(r.filePath);await shell.openExternal(post.url);return {url:post.url};});}
 case 'pool-export':{const b=store.get(p.id);if(typeof p.sharedBy==='string'&&p.sharedBy.trim())store.set('poolNickname',p.sharedBy.trim().slice(0,60));const pkg=sanitizeForPool(b,{sharedBy:p.sharedBy,note:p.note});const r=await dialog.showSaveDialog(win,{title:dialogText('export'),buttonLabel:dialogText('save'),defaultPath:`${b.title.replace(/[<>:"/\\|?*\x00-\x1f]/g,'').slice(0,80)||'story'}.leaflight-story.json`,filters:[{name:'Leaflight Shared Story',extensions:['json']}]});if(r.canceled)return false;fs.writeFileSync(r.filePath,JSON.stringify(pkg.exportPayload,null,2));store.set('poolCache',listPoolStories({cached:[pkg.story,...store.setting('poolCache',[])]}));return true;}
 case 'pool-import':{const r=await dialog.showOpenDialog(win,{title:dialogText('open'),buttonLabel:dialogText('open'),properties:['openFile'],filters:[{name:'Leaflight Shared Story',extensions:['json','zip']}]});if(r.canceled)return false;if(fs.statSync(r.filePaths[0]).size>transfer.MAX_STORY)throw Error('分享文件超过 30 MB。');const bytes=fs.readFileSync(r.filePaths[0]);const story=validatePoolStory(r.filePaths[0].toLowerCase().endsWith('.zip')?transfer.readShareZip(bytes):JSON.parse(bytes.toString('utf8')));store.set('poolCache',listPoolStories({cached:[story,...store.setting('poolCache',[])]}));const book=store.addPoolBook(poolStoryToBook(story));return {book,story,stories:listPoolStories({cached:store.setting('poolCache',[])})};}
 case 'window-focus':return presentFocus(!!p.active);
 case 'demo':return demo();
 default:throw Error('不支持此操作。');
}}
app.whenReady().then(()=>{const icon=leaflightIcon();if(icon&&process.platform==='darwin'&&app.dock)app.dock.setIcon(nativeImage.createFromPath(icon));store=new Store(path.join(app.getPath('userData'),'library.sqlite'));aiSettings=new AISettings(store,safeStorage);if(!store.setting('presets',null))store.set('presets',[{name:'睡前轻奇幻 · B1',preset:{level:'B1',genre:'fantasy',words:1000,totalChapters:20,preferences:'A warm adventure for adult readers. Natural clear English, few rare words, gentle suspense.'}},{name:'轻松日常 · A2',preset:{level:'A2',genre:'slice of life',words:500,totalChapters:5,preferences:'An engaging everyday story for adults. Short sentences and practical vocabulary.'}},{name:'周末悬疑 · B2',preset:{level:'B2',genre:'mystery',words:2000,totalChapters:10,preferences:'A fair-play mystery with an adult protagonist and a satisfying resolution.'}}]);if(!store.setting('language-update-v2',false)){const presets=store.setting('presets',[]);store.set('presets',[...presets,{name:'海边日常 · 日文 N4',preset:{language:'ja',level:'N4',genre:'slice of life',words:800,totalChapters:5,preferences:'海辺の町を舞台にした、大人が楽しめる温かい物語。自然で読みやすい日本語。'}},{name:'不思议之旅 · 日文 N2',preset:{language:'ja',level:'N2',genre:'fantasy',words:3000,totalChapters:10,preferences:'大人の主人公が旅する幻想的な物語。人物の成長と一貫した世界観を大切に。'}}]);store.set('language-update-v2',true);}jobs=new JobQueue(store,executeJob,list=>{for(const j of list)if(!['queued','running','cancelling'].includes(j.status))jobCredentials.delete(j.id);if(win&&!win.isDestroyed())win.webContents.send('jobs-updated',list);});buildMenu();ipcMain.handle('leaflight',async(event,command,p)=>{if(event.sender!==win?.webContents||event.senderFrame!==win.webContents.mainFrame)throw Error('Untrusted sender');try{return {ok:true,value:await handle(command,p)};}catch(e){return {ok:false,error:e.message||'操作失败，请重试。'};}});ipcMain.on('close-ready',event=>{if(event.sender===win?.webContents){win.destroy();if(quitting||process.platform!=='darwin')app.quit();}});createWindow();app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});});
function createWindow(){const icon=leaflightIcon();win=new BrowserWindow({width:1360,height:900,minWidth:960,minHeight:680,title:'Leaflight',fullscreenable:true,backgroundColor:(appearance.themes.find(t=>t.id===store.setting('reader',{})?.theme)||appearance.themes.find(t=>t.id===appearance.defaultTheme)).bg,...(icon?{icon}:{}),webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});win.on('leave-full-screen',()=>{if(!win||win.isDestroyed()||win.__focusSync||!win.__focusPresentation)return;win.__focusPresentation=false;win.setMenuBarVisibility(true);if(process.platform!=='darwin')win.setAutoHideMenuBar(false);if(process.platform==='darwin'&&typeof win.setWindowButtonVisibility==='function')win.setWindowButtonVisibility(true);win.webContents.send('focus-ended');});win.webContents.on('context-menu',(_event,params)=>{if(!win||win.isDestroyed())return;const labels=menuLabels(store.setting('uiLanguage','zh'));const item=(role,index,extra={})=>({role,label:labels[index],...extra});const hasText=Boolean(params.selectionText&&params.selectionText.length);const template=params.isEditable?[item('undo',6,{enabled:params.editFlags.canUndo}),item('redo',7,{enabled:params.editFlags.canRedo}),{type:'separator'},item('cut',8,{enabled:params.editFlags.canCut}),item('copy',9,{enabled:params.editFlags.canCopy}),item('paste',10,{enabled:params.editFlags.canPaste}),item('selectAll',11,{enabled:params.editFlags.canSelectAll})]:hasText?[item('copy',9),item('selectAll',11)]:[item('selectAll',11)];Menu.buildFromTemplate(template).popup({window:win});});let closing=false;win.on('close',event=>{if(closing)return;event.preventDefault();closing=true;win.webContents.send('prepare-close');const closingWindow=win;setTimeout(()=>{if(!closingWindow.isDestroyed())closingWindow.destroy();if(quitting)app.quit();},2500).unref();});win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',(event,url)=>{if(url!==(dev?'http://127.0.0.1:5173/':`file://${path.join(__dirname,'../dist/index.html')}`))event.preventDefault();});if(dev)win.loadURL('http://127.0.0.1:5173');else win.loadFile(path.join(__dirname,'../dist/index.html'));}
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
app.on('before-quit',()=>{quitting=true;jobs?.shutdown();});

function presentFocus(active){
 if(!win||win.isDestroyed())return false;
 active=!!active;win.__focusPresentation=active;
 const native=process.env.LEAFLIGHT_SKIP_NATIVE_FOCUS!=='1';
 win.__focusSync=true;
 try{
  win.setMenuBarVisibility(!active);
  if(process.platform!=='darwin')win.setAutoHideMenuBar(active);
  if(native){
   if(process.platform==='darwin'){win.setSimpleFullScreen(active);if(typeof win.setWindowButtonVisibility==='function')win.setWindowButtonVisibility(!active);}
   else win.setFullScreen(active);
  }
 }finally{win.__focusSync=false;}
 return {active,native};
}
function menuLabels(locale){
 return {zh:['关于 Leaflight','隐藏 Leaflight','隐藏其他','显示全部','退出 Leaflight','编辑','撤销','重做','剪切','复制','粘贴','全选','显示','实际大小','放大','缩小','切换全屏','窗口','最小化','关闭窗口'],en:['About Leaflight','Hide Leaflight','Hide Others','Show All','Quit Leaflight','Edit','Undo','Redo','Cut','Copy','Paste','Select All','View','Actual Size','Zoom In','Zoom Out','Toggle Full Screen','Window','Minimize','Close Window'],ja:['Leaflight について','Leaflight を隠す','ほかを隠す','すべてを表示','Leaflight を終了','編集','取り消す','やり直す','切り取り','コピー','ペースト','すべてを選択','表示','実際のサイズ','拡大','縮小','フルスクリーン切り替え','ウインドウ','最小化','ウインドウを閉じる']}[locale]||['关于 Leaflight','隐藏 Leaflight','隐藏其他','显示全部','退出 Leaflight','编辑','撤销','重做','剪切','复制','粘贴','全选','显示','实际大小','放大','缩小','切换全屏','窗口','最小化','关闭窗口'];
}
function buildMenu(){
 const labels=menuLabels(store.setting('uiLanguage','zh'));
 const item=(role,index)=>({role,label:labels[index]});
 Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Leaflight',submenu:[item('about',0),{type:'separator'},item('hide',1),item('hideOthers',2),item('unhide',3),{type:'separator'},item('quit',4)]},{label:labels[5],submenu:[item('undo',6),item('redo',7),{type:'separator'},item('cut',8),item('copy',9),item('paste',10),item('selectAll',11)]},{label:labels[12],submenu:[item('resetZoom',13),item('zoomIn',14),item('zoomOut',15),item('togglefullscreen',16)]},{label:labels[17],submenu:[item('minimize',18),item('close',19)]}]));
}

function uiText(key){const locale=store.setting('uiLanguage','zh');return locale==='zh'?key:{...require('./messages.json'),...require('./pool-copy.json'),...require('./notebook-copy.json')}[key]?.[locale]||key;}
function dialogText(key){const locale=store.setting('uiLanguage','zh');return {zh:{export:'导出作品',backup:'导出备份',restore:'导入备份',save:'保存',open:'打开'},en:{export:'Export story',backup:'Export backup',restore:'Import backup',save:'Save',open:'Open'},ja:{export:'作品を書き出す',backup:'バックアップを書き出す',restore:'バックアップを読み込む',save:'保存',open:'開く'}}[locale][key];}
