const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Store}=require('../electron/store.cjs');
const {saveAnnotation,resolveAnnotation,validateAnnotations,offsetOf,anchorAt}=require('../electron/annotations.mjs');
const {renderPDFHtml}=require('../electron/notebook-pdf.cjs');
const {sanitizeForPool}=require('../electron/pool.cjs');
const demo=require('../electron/demo.cjs');
const preset={language:'en',level:'B1',genre:'fantasy',words:500,totalChapters:3,preferences:''};
function store(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'leaflight-notes-')),s=new Store(path.join(dir,'library.sqlite'));t.after(()=>{s.close();fs.rmSync(dir,{recursive:true,force:true});});return s;}
function book(s){const b=s.create(preset,demo.plan);return s.append(b.id,{...demo.chapters[0],text:'The traveller arrived. The quiet garden waited.\n\n美咲は図書館に行きました。🌹\n\n'+demo.chapters[0].text});}
function selection(b){return {kind:'highlight',color:'yellow',chapterId:b.chapters[0].id,quote:'traveller',start:{paragraph:0,index:4},end:{paragraph:0,index:13},comment:'A personal thought',tags:['journey']};}
test('annotations persist independently of stale progress, generated chapters and ruby repair; backup/trash round trip',t=>{
 const s=store(t),b=book(s);const saved=s.saveAnnotation(b.id,selection(b)),note=saved.annotations[0];
 s.progress(b.id,{chapter:0,fraction:.5});s.append(b.id,demo.chapters[1]);
 assert.equal(s.get(b.id).annotations[0].id,note.id);assert.equal(s.get(b.id).progress.fraction,.5);
 const other=store(t);other.restore(s.backup());assert.deepEqual(other.get(b.id).annotations,[note]);
 s.remove(b.id);const trash=store(t);trash.restore(s.backup());trash.recover(b.id);assert.deepEqual(trash.get(b.id).annotations,[note]);
 const reopened=new Store(s.db.location());assert.deepEqual(reopened.listTrash()[0].annotations,[note]);reopened.close();
});
test('comment edits retain anchors, enforce revisions and reject stale delete/recreate',t=>{
 const s=store(t),b=book(s),saved=s.saveAnnotation(b.id,selection(b)),n=saved.annotations[0];
 const next=s.saveAnnotation(b.id,{...n,comment:'Updated',quote:'invented',expectedRevision:1}).annotations[0];assert.equal(next.quote,'traveller');assert.equal(next.revision,2);
 assert.throws(()=>s.saveAnnotation(b.id,{...n,expectedRevision:1}),/已变化/);assert.throws(()=>s.deleteAnnotation(b.id,n.id,1),/已变化/);
 assert.equal(s.deleteAnnotation(b.id,n.id,2).annotations.length,0);assert.throws(()=>s.saveAnnotation(b.id,{...next,expectedRevision:2}),/已变化/);
});
test('cross-paragraph Japanese/emoji offsets are UTF-16 based and recover only unique context',()=>{
 const text='雨の町。🌹\n\n図書館へ行く。',chapter={id:'c',text},quote='町。🌹\n\n図書館';
 const b={chapters:[chapter]},n=saveAnnotation(b,{kind:'sentence',color:'pink',chapterId:'c',quote,start:{paragraph:0,index:2},end:{paragraph:1,index:3},comment:'',tags:[]},'n',new Date().toISOString()).annotations[0];
 assert.equal(resolveAnnotation(chapter,n).from,2);const changed={...chapter,text:'序文。\n\n'+text};assert.equal(resolveAnnotation(changed,n).start.paragraph,1);
 assert.equal(resolveAnnotation({text:'x traveller x traveller'},{quote:'traveller',start:{paragraph:0,index:0},end:{paragraph:0,index:9}}),null);
 for(let i=0;i<7;i++)assert.equal(offsetOf(text,anchorAt(text,i)),i);
});
test('invalid selection, tags and imported annotations cannot partially change the library',t=>{
 const s=store(t),b=book(s);assert.throws(()=>s.saveAnnotation(b.id,{...selection(b),quote:'wrong'}),/原文/);assert.throws(()=>s.saveAnnotation(b.id,{...selection(b),tags:['x'.repeat(41)]}),/无效/);
 s.saveAnnotation(b.id,selection(b));const data=s.backup();data.books[0].annotations[0].kind='script';const other=store(t);assert.throws(()=>other.restore(data),/无效/);assert.equal(other.list().length,0);
 const old=s.backup();delete old.books[0].annotations;assert.doesNotThrow(()=>other.restore(old));assert.equal(other.get(b.id).annotations,undefined);
 assert.throws(()=>validateAnnotations([null]),/无效/);
});
test('public sharing omits all private comments and saved words',t=>{
 const s=store(t),b=book(s),saved=s.saveAnnotation(b.id,selection(b));const pkg=sanitizeForPool(saved,{sharedBy:'Reader'});assert(!JSON.stringify(pkg).includes('A personal thought'));assert(!JSON.stringify(pkg).includes('annotations'));
});
test('reading and notebook PDF HTML preserve ruby, overlapping marks and escapes; filters are enforced',t=>{
 const s=store(t),b=book(s);b.chapters[0].readings=[{surface:'図書館',reading:'としょかん'}];s.put(b);let saved=s.saveAnnotation(b.id,selection(b));
 saved=s.saveAnnotation(b.id,{...selection(b),kind:'vocabulary',color:'blue',quote:'traveller arrived',end:{paragraph:0,index:21},comment:'<script>private</script>',tags:[]});
 const opts={mode:'book',locale:'en',readings:true,group:'chapter'},html=renderPDFHtml(saved,opts);assert(html.includes('<ruby>図書館<rt>としょかん</rt></ruby>'));assert(html.includes('class="blue"'));assert(html.includes('&lt;script&gt;private&lt;/script&gt;'));assert(!html.includes('<script>'));assert(html.includes('Chapter notes'));assert(html.includes('note-'+saved.annotations[0].id));
 const notebook=renderPDFHtml(saved,{...opts,mode:'notebook',ids:[saved.annotations[0].id],group:'kind'});assert(notebook.includes('A personal thought'));assert(!notebook.includes('private'));
 assert.throws(()=>renderPDFHtml(saved,{...opts,mode:'notebook',ids:[]}),/没有/);assert(!renderPDFHtml(saved,{...opts,readings:false}).includes('<rt>'));
});

test('orphaned quotes remain editable without attaching them to unrelated text',()=>{
 const initial={chapters:[{id:'chapter',text:'A quiet garden.'}]},now=new Date().toISOString();const saved=saveAnnotation(initial,{kind:'highlight',color:'yellow',quote:'quiet',chapterId:'chapter',start:{paragraph:0,index:2},end:{paragraph:0,index:7},comment:'old',tags:[]},'note',now);
 const orphan={...saved,chapters:[]},note=orphan.annotations[0];assert.equal(resolveAnnotation(undefined,note),null);const edited=saveAnnotation(orphan,{...note,expectedRevision:1,comment:'still mine'},'unused',now);assert.equal(edited.annotations[0].comment,'still mine');assert.equal(edited.annotations[0].chapterId,'chapter');assert.throws(()=>validateAnnotations([{...note,start:{paragraph:1e12,index:0}}]),/无效/);
});
