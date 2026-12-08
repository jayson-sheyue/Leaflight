const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const {Store,validatePreset}=require('../electron/store.cjs');const {generate,chapterPrompt,planPrompt,planSchema}=require('../electron/gemini.cjs');const {epub}=require('../electron/export.cjs');const {unzipSync,strFromU8}=require('fflate');const demo=require('../electron/demo.cjs');
const preset={level:'B1',genre:'fantasy',words:500,totalChapters:3,preferences:'Adult protagonist'};
function tempStore(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'leaflight-test-'));const store=new Store(path.join(dir,'test.sqlite'));t.after(()=>{store.close();fs.rmSync(dir,{recursive:true,force:true});});return store;}
test('archives three chapters, persists position across reopening, refuses a fourth',t=>{const store=tempStore(t);let b=store.create(preset,demo.plan);demo.chapters.forEach(c=>{b=store.append(b.id,c)});store.progress(b.id,{chapter:1,fraction:.6});store.bookmark(b.id,{chapter:1,fraction:.6});const second=new Store(store.db.location());assert.equal(second.get(b.id).progress.fraction,.6);assert.equal(second.get(b.id).bookmarks.length,1);second.close();assert.throws(()=>store.append(b.id,demo.chapters[0]),/完结/);});
test('invalid generation never partially writes a chapter or continuity memory',t=>{const s=tempStore(t);const b=s.create(preset,demo.plan);assert.throws(()=>s.append(b.id,{title:'Broken',text:'x',summary:'x',memory:'corrupt'}),/不完整/);assert.equal(s.get(b.id).chapters.length,0);assert.equal(s.get(b.id).memory,'');assert.throws(()=>s.progress(b.id,{chapter:0,fraction:NaN}),/无效/);});
test('backup excludes secrets and restore rejects malformed books atomically',t=>{const s=tempStore(t);const b=s.create(preset,demo.plan);s.set('api',{encryptedKey:'secret'});const backup=s.backup();assert(!JSON.stringify(backup).includes('secret'));assert.throws(()=>s.restore({...backup,books:[b,{id:'bad'}]}));assert.equal(s.list().length,1);assert.equal(s.restore(backup).length,1);const other=tempStore(t);other.restore(backup);assert.equal(other.list()[0].title,b.title);});
test('prompt includes proficiency, outline, latest prose, continuity and ending constraints',t=>{const s=tempStore(t);let b=s.create(preset,demo.plan);b=s.append(b.id,demo.chapters[0]);b=s.append(b.id,demo.chapters[1]);const prompt=chapterPrompt(b);for(const text of ['CEFR B1','FINAL chapter',b.memory,b.chapters[1].text,b.outline[2]])assert(prompt.includes(text));assert(planPrompt(preset).includes('EXACTLY 3'));assert.throws(()=>validatePreset({...preset,words:0}));});
test('Gemini sends key in header, parses valid JSON and captures usage',async()=>{const result=await generate({apiKey:'test-only',model:'gemini-test',prompt:'test',schema:planSchema,fetchImpl:async(url,opts)=>{assert(!url.includes('test-only'));assert.equal(opts.headers['x-goog-api-key'],'test-only');assert.equal(JSON.parse(opts.body).generationConfig.responseMimeType,'application/json');return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(demo.plan)}]}}],usageMetadata:{totalTokenCount:42}})};}});assert.equal(result.value.title,demo.plan.title);assert.equal(result.usage.totalTokenCount,42);});
test('truncated, blocked, malformed and rate-limited responses are rejected',async()=>{const base={apiKey:'test',model:'test',prompt:'test',schema:planSchema};for(const data of [{candidates:[{finishReason:'MAX_TOKENS'}]},{promptFeedback:{blockReason:'SAFETY'}},{candidates:[{finishReason:'STOP',content:{parts:[{text:'not json'}]}}]}])await assert.rejects(()=>generate({...base,fetchImpl:async()=>({ok:true,json:async()=>data})}));await assert.rejects(()=>generate({...base,fetchImpl:async()=>({ok:false,status:429})}),/配额/);});
test('cancellation ends generation without a result',async()=>{const controller=new AbortController();controller.abort();await assert.rejects(()=>generate({apiKey:'test',model:'test',prompt:'test',schema:planSchema,signal:controller.signal,fetchImpl:async()=>{throw Error('abort')}}),/取消/);});
test('EPUB zip has required metadata, navigation and escaped full chapter text',t=>{const s=tempStore(t);let b=s.create(preset,demo.plan);for(const c of demo.chapters)b=s.append(b.id,c);b.title='Light & <Sea>';const bytes=epub(b);const files=unzipSync(bytes);assert.equal(strFromU8(files.mimetype),'application/epub+zip');assert(strFromU8(files['OEBPS/content.opf']).includes('Light &amp; &lt;Sea&gt;'));assert(strFromU8(files['OEBPS/nav.xhtml']).includes('chapter-3.xhtml'));assert(strFromU8(files['OEBPS/chapter-3.xhtml']).includes('THE END')===false);assert(strFromU8(files['OEBPS/chapter-3.xhtml']).includes('There were other maps to make.'));assert.equal(bytes.readUInt16LE(8),0);});

test('legacy English presets stay valid; Japanese uses independent JLPT levels and character targets',t=>{
 assert.equal(validatePreset(preset).language,'en');
 const ja={...preset,language:'ja',level:'N4',words:1600};assert.equal(validatePreset(ja).language,'ja');
 for(const level of ['N5','N4','N3','N2','N1'])assert.equal(validatePreset({...ja,level}).level,level);
 assert.throws(()=>validatePreset({...ja,level:'B1'}));assert.throws(()=>validatePreset({...preset,language:'en',level:'N3'}));assert.throws(()=>validatePreset({...ja,language:'zh'}));
 const s=tempStore(t);const book=s.create(ja,demo.plan);assert.equal(s.get(book.id).preset.language,'ja');
});
test('Japanese generation prompts keep every field Japanese, including continuity and final chapter',t=>{
 const p={...preset,language:'ja',level:'N3',words:1600};const prompt=planPrompt(p);
 for(const part of ['Japanese fiction','JLPT N3','1600 Japanese characters','300–500 Japanese character','ALL fields','in Japanese'])assert(prompt.includes(part),part);
 assert(!prompt.includes('English words'));assert(!prompt.includes('Target CEFR'));
 const s=tempStore(t);let b=s.create(p,demo.plan);for(const c of demo.chapters.slice(0,2))b=s.append(b.id,c);const next=chapterPrompt(b);assert(next.includes('FINAL chapter'));assert(next.includes('400 Japanese characters'));assert(next.includes(b.memory));
});
test('Japanese EPUB uses Japanese metadata, XHTML language and preserves Unicode titles',t=>{
 const s=tempStore(t);let b=s.create({...preset,language:'ja',level:'N4',words:800},{...demo.plan,title:'海辺の灯り'});b=s.append(b.id,{...demo.chapters[0],title:'第一章・海辺',text:'静かな町の朝。海の向こうで、小さな灯りが揺れていた。'.repeat(30)});
 const files=unzipSync(epub(b));assert(strFromU8(files['OEBPS/content.opf']).includes('<dc:language>ja</dc:language>'));assert(strFromU8(files['OEBPS/chapter-1.xhtml']).includes('lang="ja"'));assert(strFromU8(files['OEBPS/nav.xhtml']).includes('目次'));assert(strFromU8(files['OEBPS/content.opf']).includes('海辺の灯り'));
});
test('all appearance choices survive backup/restore along with UI and story languages',t=>{
 const {themes,fonts}=require('../electron/appearance.json');const {validateReader}=require('../electron/store.cjs');assert.equal(themes.length,10);assert.equal(fonts.length,12);
 for(const theme of themes)for(const font of fonts)validateReader({theme:theme.id,font:font.id,size:22,line:1.8,width:720,mode:'pages'});
 const s=tempStore(t);s.create({...preset,language:'ja',level:'N4',words:800},demo.plan);const appearance={theme:'ocean',font:'hiragino-mincho',size:22,line:1.8,width:720,mode:'pages'};s.set('reader',appearance);s.set('uiLanguage','ja');const other=tempStore(t);other.restore(s.backup());assert.deepEqual(other.setting('reader'),appearance);assert.equal(other.setting('uiLanguage'),'ja');assert.equal(other.list()[0].preset.language,'ja');
 const legacy={...s.backup()};delete legacy.uiLanguage;legacy.reader={theme:'paper',font:'serif',size:20,line:1.85,width:720,mode:'scroll'};assert.doesNotThrow(()=>other.restore(legacy));
});
test('translation catalogs cover every literal UI key and match interpolation placeholders',()=>{
 const ts=require('typescript');const messages={...require('../electron/messages.json'),...require('../electron/pool-copy.json'),...require('../electron/import-copy.json'),...require('../electron/notebook-copy.json')};const source=ts.createSourceFile('main.ts',fs.readFileSync(path.join(__dirname,'../src/main.ts'),'utf8'),ts.ScriptTarget.Latest,true);const missing=[];
 function visit(n){if(ts.isCallExpression(n)&&n.expression.getText(source)==='t'&&ts.isStringLiteral(n.arguments[0])&&!messages[n.arguments[0].text])missing.push(n.arguments[0].text);ts.forEachChild(n,visit);}visit(source);for(const file of ['writing.ts','science.ts','materials.ts','ai-settings.ts','notebook.ts']){const extra=ts.createSourceFile(file,fs.readFileSync(path.join(__dirname,'../src',file),'utf8'),ts.ScriptTarget.Latest,true);function visitExtra(n){if(ts.isCallExpression(n)&&n.expression.getText(extra)==='t'&&ts.isStringLiteral(n.arguments[0])&&!messages[n.arguments[0].text])missing.push(n.arguments[0].text);ts.forEachChild(n,visitExtra);}visitExtra(extra);}assert.deepEqual(missing,[]);
 for(const [key,value] of Object.entries(messages)){const params=x=>(x.match(/\{\w+\}/g)||[]).sort();for(const locale of ['en','ja']){assert(value[locale]?.trim(),key);assert.deepEqual(params(key),params(value[locale]),`${locale}: ${key}`);}}
});
test('community story pool sanitizes personal data, deduplicates library imports, and syncs/publishes via GitHub',async t=>{
 const {sanitizeForPool,poolStoryToBook,extractStoryFromIssue,listPoolStories,fetchRemotePool,publishToGitHub,formatIssueBody}=require('../electron/pool.cjs');
 const s=tempStore(t);
 const initial=listPoolStories({cached:[]});
 assert(initial.length>=4);
 assert(initial.some(x=>x.preset.language==='en'));
 assert(initial.some(x=>x.preset.language==='ja'&&x.chapters[0].readings?.length>0));

 let b=s.create(preset,demo.plan);
 assert.throws(()=>sanitizeForPool(b,{sharedBy:'Jayson'}),/至少 1 个完整章节/);
 for(const c of demo.chapters)b=s.append(b.id,c);
 s.progress(b.id,{chapter:2,fraction:.75});
 s.bookmark(b.id,{chapter:1,fraction:.5});
 const pkg=sanitizeForPool(s.get(b.id),{sharedBy:'Jayson',note:'Great B1 story'});
 const shared=pkg.story;
 assert.equal(shared.sharedBy,'Jayson');
 assert.equal(shared.chapters.length,3);
 assert(!('progress' in shared)&&!('bookmarks' in shared)&&!('feedback' in shared));

 const issueBody=formatIssueBody(shared);
 const parsedFromIssue=extractStoryFromIssue({body:issueBody,user:{login:'octocat'},created_at:'2026-04-20T00:00:00Z'});
 assert.equal(parsedFromIssue.poolId,shared.poolId);
 assert.equal(parsedFromIssue.title,shared.title);

 const added1=s.addPoolBook(poolStoryToBook(shared));
 const added2=s.addPoolBook(poolStoryToBook(shared));
 assert.equal(added1.id,added2.id);
 assert.equal(added1.source,'pool');
 assert.equal(added1.poolId,shared.poolId);
 assert.equal(added1.sharedBy,'Jayson');
 const other=tempStore(t);
 other.restore(s.backup());
 assert.equal(other.get(added1.id).poolId,shared.poolId);

 const synced=await fetchRemotePool({cached:[],fetchImpl:async url=>{
  if(String(url).includes('index.json'))return {ok:true,json:async()=>({version:1,stories:[shared]})};
  if(String(url).includes('/issues'))return {ok:true,json:async()=>([{body:issueBody,user:{login:'octocat'}}])};
  return {ok:false,status:404};
 }});
 assert(synced.stories.some(x=>x.poolId===shared.poolId));
 assert(synced.syncedAt);

 let postedUrl='',postedHeaders={},postedBody={};
 const published=await publishToGitHub(s.get(b.id),{sharedBy:'Jayson',note:'Recommend',token:'ghp_test_token',fetchImpl:async(url,opts)=>{
  postedUrl=String(url);postedHeaders=opts.headers;postedBody=JSON.parse(opts.body);
  return {ok:true,json:async()=>({html_url:'https://github.com/jayson-sheyue/Leaflight/issues/99',number:99})};
 }});
 assert(postedUrl.endsWith('/repos/jayson-sheyue/Leaflight/issues'));
 assert.equal(postedHeaders.Authorization,'Bearer ghp_test_token');
 assert.deepEqual(postedBody.labels,['story-pool']);
 assert.equal(published.number,99);
});
