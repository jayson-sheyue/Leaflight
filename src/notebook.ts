import {colors,kinds,resolveAnnotation,paragraphs,offsetOf,type Annotation,type Anchor,type NoteBook} from '../electron/annotations.mjs';
import {t,uiLanguage} from './i18n';
import './notebook.css';

const esc=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const names={highlight:'高光',vocabulary:'词汇',sentence:'句子',note:'笔记'};
const colorNames={yellow:'琥珀',green:'苔绿',blue:'雾蓝',pink:'蔷薇'};
type SelectionSource={chapterId:string;quote:string;start:Anchor;end:Anchor};
type Options={book:()=>NoteBook|undefined;chapter:()=>number;api:(cmd:string,p?:unknown)=>Promise<any>;updated:(book:any)=>void;jump:(chapter:number,anchor:Anchor)=>void;page:(note:Annotation)=>number|null;currentPage:()=>number;toast:(s:string)=>void};

function baseNodes(p:Element){const out:Text[]=[];const w=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);while(w.nextNode()){const node=w.currentNode as Text;if(!node.parentElement?.closest('rt'))out.push(node);}return out;}
function point(p:Element,index:number){const nodes=baseNodes(p);for(const n of nodes){if(index<=n.length)return {node:n,index};index-=n.length;}const n=nodes.at(-1);return n?{node:n,index:n.length}:null;}
function sourcePoint(prose:Element,node:Node,index:number):Anchor|null{
 const p=(node.nodeType===Node.ELEMENT_NODE?node as Element:node.parentElement)?.closest('p');
 if(!p||!prose.contains(p)||p.closest('rt'))return null;
 const r=document.createRange();r.selectNodeContents(p);try{r.setEnd(node,index);}catch{return null;}
 const fragment=r.cloneContents();fragment.querySelectorAll('rt').forEach(x=>x.remove());
 return {paragraph:Array.from(prose.querySelectorAll('p')).indexOf(p),index:fragment.textContent?.length||0};
}
function rangesFor(prose:Element,start:Anchor,end:Anchor){
 const ps=prose.querySelectorAll('p'),ranges:Range[]=[];
 for(let i=start.paragraph;i<=Math.min(end.paragraph,ps.length-1);i++){
  const p=ps[i];if(!p)continue;let at=0;
  for(const n of baseNodes(p)){const lo=Math.max(0,(i===start.paragraph?start.index:0)-at),hi=Math.min(n.length,(i===end.paragraph?end.index:Infinity)-at);if(hi>lo){const r=document.createRange();r.setStart(n,lo);r.setEnd(n,hi);ranges.push(r);}at+=n.length;}
 }
 return ranges;
}

export class BookNotebook {
 private host=document.createElement('div');
 private toolbar=document.createElement('div');
 private controller?:AbortController;
 private source?:SelectionSource;
 private bookId='';
 private opened=false;
 private editing?:Partial<Annotation>;
 private editInitial='';
 private busy=false;
 private exporting=false;
 private returnFocus?:HTMLElement;
 private filters={kind:'',chapter:'',tag:'',search:'',page:false,group:'chapter'};
 constructor(private o:Options){
  this.host.className='notebook-host';document.body.append(this.host);
  this.toolbar.className='selection-tools';this.toolbar.hidden=true;this.toolbar.setAttribute('role','toolbar');this.toolbar.setAttribute('aria-label',t('本书笔记'));document.body.append(this.toolbar);
  this.host.addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-note-action]');if(b)void this.action(b.dataset.noteAction!,b).catch(e=>o.toast(e.message));});
  document.addEventListener('click',e=>{if(!(e.target as Element).closest('#prose,.selection-tools'))this.toolbar.hidden=true;},true);
  this.toolbar.addEventListener('pointerdown',e=>e.preventDefault());
  this.toolbar.addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-note-kind]');if(b)this.editor({kind:b.dataset.noteKind as Annotation['kind'],color:'yellow',comment:'',tags:[],...this.source});});
  this.host.addEventListener('input',e=>{if((e.target as Element).closest('#note-form'))this.keepDraft();else if((e.target as Element).matches('[name=note-search]')){this.filters.search=(e.target as HTMLInputElement).value;this.list();}});
  this.host.addEventListener('change',e=>{const el=e.target as HTMLInputElement;if(el.closest('#note-form')){this.keepDraft();return;}if(el.dataset.noteFilter){(this.filters as any)[el.dataset.noteFilter]=el.type==='checkbox'?el.checked:el.value;this.list();}});
  window.addEventListener('resize',()=>{requestAnimationFrame(()=>{if(this.opened&&!this.editing)this.list();});});
  this.host.addEventListener('submit',e=>{if((e.target as Element).id==='note-form'){e.preventDefault();void this.save().catch(e=>o.toast(e.message));}});
  document.addEventListener('keydown',e=>{
   if(!this.opened&&!this.editing)return;
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();void this.action(this.editing?'cancel-edit':'close',this.host).catch(e=>o.toast(e.message));return;}
   // Reading shortcuts must not turn a page underneath a notebook dialog.
   if(['ArrowLeft','ArrowRight','PageUp','PageDown'].includes(e.key))e.stopPropagation();
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'&&this.editing){e.preventDefault();e.stopImmediatePropagation();void this.save().catch(e=>o.toast(e.message));}
   if(e.key==='Tab')this.trap(e);
  },true);
 }
 mount(){
  this.controller?.abort();this.controller=new AbortController();const signal=this.controller.signal;
  const book=this.o.book();if(!book){this.close();this.clearHighlights();return;}
  if(this.bookId!==book.id){this.close();this.filters={kind:'',chapter:'',tag:'',search:'',page:false,group:'chapter'};this.bookId=book.id;}
  this.paint();this.toolbar.hidden=true;
  const update=()=>this.selection();document.addEventListener('selectionchange',update,{signal});
  const prose=document.querySelector('#prose');
  prose?.addEventListener('pointerup',()=>{setTimeout(update,0);},{signal});
  prose?.addEventListener('click',e=>{
   if(window.getSelection()?.toString())return;
   const event=e as MouseEvent,doc=document as Document&{caretRangeFromPoint(x:number,y:number):Range|null};const r=doc.caretRangeFromPoint(event.clientX,event.clientY);if(!r)return;
   const p=sourcePoint(prose,r.startContainer,r.startOffset),chapter=book.chapters[this.o.chapter()];if(!p||!chapter)return;
   const offset=offsetOf(chapter.text,p),matches=(this.o.book()?.annotations||[]).filter(n=>n.chapterId===chapter.id).filter(n=>{const a=resolveAnnotation(chapter,n);return a&&offset>=a.from&&offset<a.to;});
   if(matches.length===1)this.editor(matches[0]);else if(matches.length>1){this.filters.chapter=chapter.id;this.open();}
  },{signal});
  document.querySelector('#reader-scroll')?.addEventListener('scroll',()=>{this.toolbar.hidden=true;},{signal,passive:true});
  if(this.opened&&!this.editing)this.draw();
 }
 detach(){this.controller?.abort();this.toolbar.hidden=true;this.clearHighlights();}
 leave(){this.detach();this.close();this.bookId='';}
 private selection(){
  if(this.opened||this.editing||document.querySelector('.modal-overlay')){this.toolbar.hidden=true;return;}
  const s=window.getSelection(),prose=document.querySelector('#prose'),book=this.o.book(),chapter=book?.chapters[this.o.chapter()];
  if(!s?.rangeCount||s.isCollapsed||!prose||!chapter){this.toolbar.hidden=true;return;}
  const r=s.getRangeAt(0),start=sourcePoint(prose,r.startContainer,r.startOffset),end=sourcePoint(prose,r.endContainer,r.endOffset);
  if(!start||!end){this.toolbar.hidden=true;return;}
  const a=offsetOf(chapter.text,start),b=offsetOf(chapter.text,end),quote=paragraphs(chapter.text).join('\n\n').slice(a,b);
  if(a<0||b<=a||!quote.trim()){this.toolbar.hidden=true;return;}
  this.source={chapterId:chapter.id,start,end,quote};
  this.toolbar.innerHTML=(['highlight','note','vocabulary','sentence'] as const).map(kind=>`<button class="ghost" data-note-kind="${kind}">${t(kind==='note'?'加备注':kind==='vocabulary'?'收藏词汇':kind==='sentence'?'收藏句子':'高光')}</button>`).join('');
  const rect=Array.from(r.getClientRects()).find(r=>r.right>0&&r.left<innerWidth&&r.bottom>0&&r.top<innerHeight);if(!rect){this.toolbar.hidden=true;return;}
  this.toolbar.hidden=false;const width=this.toolbar.offsetWidth;this.toolbar.style.left=Math.max(12,Math.min(innerWidth-width-12,rect.left))+'px';this.toolbar.style.top=Math.max(12,Math.min(innerHeight-this.toolbar.offsetHeight-12,rect.top-this.toolbar.offsetHeight-10))+'px';
 }
 private clearHighlights(){const h=(CSS as any).highlights;colors.forEach(c=>h?.delete('note-'+c));}
 paint(){
  this.clearHighlights();const book=this.o.book(),chapter=book?.chapters[this.o.chapter()],prose=document.querySelector('#prose');if(!chapter||!prose)return;
  const registry=(CSS as any).highlights,HighlightCtor=(window as any).Highlight;if(!registry||!HighlightCtor)return;
  for(const color of colors){const ranges:Range[]=[];for(const note of book?.annotations||[]){if(note.color!==color||note.chapterId!==chapter.id)continue;const a=resolveAnnotation(chapter,note);if(a)ranges.push(...rangesFor(prose,a.start,a.end));}registry.set('note-'+color,new HighlightCtor(...ranges));}
  const button=document.querySelector('[data-action=notebook]');if(button)button.setAttribute('title',`${t('本书笔记')} · ${book?.annotations?.length||0}`);
 }
 open(){this.returnFocus=document.activeElement as HTMLElement;const app=document.querySelector<HTMLElement>('#app');if(app)app.inert=true;this.opened=true;this.toolbar.hidden=true;window.getSelection()?.removeAllRanges();this.draw();const draft=this.draft();if(draft)this.editor(draft);else this.host.querySelector<HTMLElement>('button[data-note-action=close]')?.focus();}
 persistDraft(){if(this.editing)this.keepDraft();}
 back(){if(this.editing){void this.action('cancel-edit',this.host).catch(e=>this.o.toast(e.message));return true;}if(this.opened){this.close();return true;}if(!this.toolbar.hidden){this.toolbar.hidden=true;window.getSelection()?.removeAllRanges();return true;}return false;}
 private close(){this.host.innerHTML='';this.opened=false;this.editing=undefined;const app=document.querySelector<HTMLElement>('#app');if(app)app.inert=false;this.returnFocus?.isConnected&&this.returnFocus.focus();}
 private draftKey(){return 'leaflight-note-draft-'+this.bookId;}
 private draft():Partial<Annotation>|null{try{return JSON.parse(localStorage.getItem(this.draftKey())||'null');}catch{return null;}}
 private keepDraft(){try{localStorage.setItem(this.draftKey(),JSON.stringify(this.formData()));}catch{/* Explicit save still writes to the library. */}}
 private formData(){
  const f=this.host.querySelector<HTMLFormElement>('#note-form');if(!f)return this.editing!;const d=new FormData(f);
  const chapterId=this.editing?.quote?this.editing.chapterId:String(d.get('chapter')||'')||undefined;
  return {...this.editing,kind:String(d.get('kind')) as Annotation['kind'],color:String(d.get('color')) as Annotation['color'],comment:String(d.get('comment')||''),tags:[...new Set(String(d.get('tags')||'').split(/[,，、]/).map(x=>x.trim()).filter(Boolean))],chapterId};
 }
 private dirty(){return !!this.editing&&JSON.stringify(this.formData())!==this.editInitial;}
 private editor(note:Partial<Annotation>){
  if(note.quote&&note.quote.length>20000){this.o.toast(t('选中文字过长，请缩小到 20000 字以内。'));return;}
  this.returnFocus=document.activeElement as HTMLElement;const app=document.querySelector<HTMLElement>('#app');if(app)app.inert=true;this.editing={...note};this.toolbar.hidden=true;window.getSelection()?.removeAllRanges();
  const book=this.o.book()!;
  this.host.innerHTML=`<div class="notebook-scrim"></div><section class="note-editor" role="dialog" aria-modal="true" aria-labelledby="note-editor-title"><header><div><div class="eyebrow">${t('LEAFLIGHT · 笔记')}</div><h2 id="note-editor-title">${t(note.id?'编辑笔记':'新建笔记')}</h2></div><button class="ghost" data-note-action="cancel-edit" aria-label="${t('关闭笔记')}">×</button></header><form id="note-form">${note.quote?`<blockquote>${esc(note.quote)}</blockquote>`:''}<div class="note-fields"><label>${t('分类')}<select name="kind">${kinds.filter(k=>note.quote||k==='note').map(k=>`<option value="${k}" ${note.kind===k?'selected':''}>${t(names[k])}</option>`).join('')}</select></label><label>${t('颜色')}<select name="color">${colors.map(c=>`<option value="${c}" ${note.color===c?'selected':''}>${t(colorNames[c])}</option>`).join('')}</select></label></div>${note.quote?'':`<label>${t('笔记归属')}<select name="chapter"><option value="">${t('整本书')}</option>${book.chapters.map(c=>`<option value="${esc(c.id)}" ${note.chapterId===c.id?'selected':''}>${esc(c.title)}</option>`).join('')}</select></label>`}<label>${t('备注 / 释义')}<textarea name="comment" maxlength="12000" rows="6" ${note.quote?'':'required'}>${esc(note.comment)}</textarea></label><label>${t('标签（逗号分隔）')}<input name="tags" value="${esc(note.tags?.join(', '))}" maxlength="500" aria-describedby="note-tag-hint"></label><small id="note-tag-hint">${t('最多 12 个标签，每个 40 字。')}</small><footer>${note.id?`<button type="button" class="ghost danger" data-note-action="delete" data-note-id="${esc(note.id)}">${t('删除')}</button>`:''}<button type="button" class="secondary" data-note-action="cancel-edit">${t('取消')}</button><button type="submit" class="primary">${t('保存')}</button></footer></form></section>`;
  this.editInitial=JSON.stringify(this.formData());this.host.querySelector<HTMLTextAreaElement>('textarea')?.focus();
 }
 private async save(){
  if(this.busy)return;const f=this.host.querySelector<HTMLFormElement>('#note-form');if(!f?.reportValidity())return;const note=this.formData();
  if(!note.quote&&!note.comment?.trim())throw Error(t('请先填写笔记。'));
  if(note.tags!.length>12||note.tags!.some(x=>x.length>40))throw Error(t('最多 12 个标签，每个 40 字。'));
  this.busy=true;this.setBusy(true);
  try{const book=await this.o.api('annotation-save',{id:this.bookId,note:{...note,expectedRevision:note.revision}});this.o.updated(book);localStorage.removeItem(this.draftKey());this.editing=undefined;this.paint();this.o.toast(t('笔记已保存'));if(this.opened)this.draw();else this.close();}
  finally{this.busy=false;this.setBusy(false);}
 }
 async flush(){if(this.dirty()){this.keepDraft();try{await this.save();}catch{/* The draft remains available when reopening this book's notebook. */}}}
 private setBusy(busy:boolean){this.host.querySelectorAll<HTMLButtonElement>('#note-form button').forEach(b=>b.disabled=busy);this.host.querySelector('#note-form')?.setAttribute('aria-busy',String(busy));}
 private filtered(){const b=this.o.book();return (b?.annotations||[]).filter(n=>(!this.filters.kind||n.kind===this.filters.kind)&&(!this.filters.chapter||n.chapterId===this.filters.chapter)&&(!this.filters.tag||n.tags.includes(this.filters.tag))&&(!this.filters.search||(n.quote+' '+n.comment+' '+n.tags.join(' ')).toLocaleLowerCase().includes(this.filters.search.toLocaleLowerCase()))&&(!this.filters.page||(n.chapterId===b?.chapters[this.o.chapter()]?.id&&this.o.page(n)===this.o.currentPage())));}
 private draw(){
  const b=this.o.book();if(!b)return;this.editing=undefined;
  const tags=[...new Set((b.annotations||[]).flatMap(n=>n.tags))].sort();if(this.filters.tag&&!tags.includes(this.filters.tag))this.filters.tag='';
  this.host.innerHTML=`<div class="notebook-scrim" data-note-action="close"></div><aside class="book-notebook" role="dialog" aria-modal="true" aria-labelledby="notebook-title"><header><div><div class="eyebrow">${t('阅读 · 收藏 · 思考')}</div><h2 id="notebook-title">${t('本书笔记')}</h2><p>${esc(b.title)}</p></div><button class="ghost" data-note-action="close" aria-label="${t('关闭笔记')}">×</button></header><div class="notebook-tools"><button class="primary" data-note-action="new">＋ ${t('新建笔记')}</button><button class="secondary" data-note-action="pdf">${t('导出笔记 PDF')}</button></div><p class="notebook-hint">${t('笔记仅保存在本机，随书房备份迁移，不会分享到公共书池。')}</p><div class="notebook-filters" role="group" aria-label="${t('笔记筛选')}"><input name="note-search" aria-label="${t('搜索笔记、原文或标签')}" placeholder="${t('搜索笔记、原文或标签')}" value="${esc(this.filters.search)}"><div><select data-note-filter="kind" aria-label="${t('分类')}"><option value="">${t('全部类型')}</option>${kinds.map(k=>`<option value="${k}" ${this.filters.kind===k?'selected':''}>${t(names[k])}</option>`).join('')}</select><select data-note-filter="chapter" aria-label="${t('章节')}"><option value="">${t('全部章节')}</option><option value="book" ${this.filters.chapter==='book'?'selected':''}>${t('整本书')}</option>${b.chapters.map(c=>`<option value="${esc(c.id)}" ${c.id===this.filters.chapter?'selected':''}>${esc(c.title)}</option>`).join('')}</select></div><div><select data-note-filter="tag" aria-label="${t('标签（逗号分隔）')}"><option value="">${t('全部标签')}</option>${tags.map(x=>`<option ${x===this.filters.tag?'selected':''}>${esc(x)}</option>`).join('')}</select><select data-note-filter="group" aria-label="${t('分组方式')}"><option value="chapter" ${this.filters.group==='chapter'?'selected':''}>${t('按章节')}</option><option value="kind" ${this.filters.group==='kind'?'selected':''}>${t('按类型')}</option></select></div><label class="note-inline"><input type="checkbox" data-note-filter="page" ${this.filters.page?'checked':''}>${t('仅当前页')}</label><button class="ghost" data-note-action="clear">${t('清除筛选')}</button></div><small class="notebook-hint">${t('页码随窗口与排版变化；PDF 将重新分页。')}</small><div class="notebook-list" aria-live="polite"></div><div class="notebook-export-hint"><p>${t('笔记 PDF 使用当前筛选与分组。')}</p><label class="note-inline"><input type="checkbox" name="pdf-readings" checked>${t('包含日语振假名')}</label></div></aside>`;
  this.list();this.host.querySelector<HTMLElement>('button[data-note-action=close]')?.focus();
 }
 private list(){
  const host=this.host.querySelector('.notebook-list'),book=this.o.book();if(!host||!book)return;
  let notes=this.filtered();
  // A book-level filter has no chapter ID.
  if(this.filters.chapter==='book')notes=(book.annotations||[]).filter(n=>!n.chapterId&&(!this.filters.kind||n.kind===this.filters.kind)&&(!this.filters.tag||n.tags.includes(this.filters.tag))&&(!this.filters.search||(n.comment+' '+n.tags.join(' ')).toLowerCase().includes(this.filters.search.toLowerCase()))&&!this.filters.page);
  const groups=new Map<string,Annotation[]>();
  for(const n of [...notes].sort((a,b)=>book.chapters.findIndex(c=>c.id===a.chapterId)-book.chapters.findIndex(c=>c.id===b.chapterId)||(a.start?.paragraph??Infinity)-(b.start?.paragraph??Infinity)||(a.start?.index??0)-(b.start?.index??0)||a.createdAt.localeCompare(b.createdAt))){const key=this.filters.group==='kind'?t(names[n.kind]):book.chapters.find(c=>c.id===n.chapterId)?.title||t('整本书');groups.set(key,[...(groups.get(key)||[]),n]);}
  host.innerHTML=notes.length?Array.from(groups,([label,list])=>`<section class="note-group"><h3>${esc(label)} <small>${list.length}</small></h3>${list.map(n=>{
   const c=book.chapters.findIndex(c=>c.id===n.chapterId),resolved=n.quote&&resolveAnnotation(book.chapters[c],n),page=resolved?this.o.page(n):null;
   return `<article class="note-card" data-note-id="${esc(n.id)}" data-color="${n.color}"><div class="note-meta"><span>${t(names[n.kind])}</span><time datetime="${esc(n.updatedAt)}">${new Date(n.updatedAt).toLocaleDateString(uiLanguage)}</time></div>${n.quote?`<blockquote>${esc(n.quote)}</blockquote>`:''}${n.comment?`<p class="note-comment">${esc(n.comment)}</p>`:''}<div class="note-tags">${n.tags.map(x=>`<span>#${esc(x)}</span>`).join('')}</div>${n.quote&&!resolved?`<p class="note-warning">${t('当前位置无法匹配原文；笔记仍已保留。')}</p>`:''}<footer>${page?`<button class="ghost" data-note-action="locate" data-note-id="${esc(n.id)}" title="${t('返回原文')}">${t('第 {number} 章 · 第 {page} 页',{number:c+1,page})} ↗</button>`:`<small>${n.chapterId?esc(book.chapters[c]?.title||t('原文')):t('整本书')}</small>`}<button class="ghost" data-note-action="edit" data-note-id="${esc(n.id)}">${t('编辑')}</button></footer></article>`;
  }).join('')}</section>`).join(''):`<div class="notebook-empty"><h3>${t((book.annotations||[]).length?'没有符合筛选条件的笔记。':'尚无笔记')}</h3><p>${t('选中文字，即可高光、加备注或收藏词句。')}</p></div>`;
 }
 private trap(e:KeyboardEvent){const nodes=Array.from(this.host.querySelectorAll<HTMLElement>('button,input,textarea,select')).filter(x=>!x.hasAttribute('disabled')&&x.getClientRects().length);if(!nodes.length)return;const first=nodes[0],last=nodes.at(-1)!;if(!this.host.contains(document.activeElement)||(!e.shiftKey&&document.activeElement===last)){e.preventDefault();first.focus();}else if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}}
 private async action(action:string,target:HTMLElement){
  if(this.busy)return;
  const note=this.o.book()?.annotations?.find(n=>n.id===target.dataset.noteId);
  switch(action){
   case 'close':this.close();break;
   case 'cancel-edit':if(!this.dirty()||window.confirm(t('有未保存的修改，放弃修改？'))){localStorage.removeItem(this.draftKey());this.editing=undefined;if(this.opened)this.draw();else this.close();}break;
   case 'new':this.editor({kind:'note',color:'yellow',quote:'',comment:'',tags:[]});break;
   case 'edit':if(note)this.editor(note);break;
   case 'delete':if(note&&window.confirm(t('删除这条笔记？此操作无法撤销。'))){this.o.updated(await this.o.api('annotation-delete',{id:this.bookId,noteId:note.id,revision:note.revision}));localStorage.removeItem(this.draftKey());this.editing=undefined;this.paint();if(this.opened)this.draw();else this.close();this.o.toast(t('笔记已删除'));}break;
   case 'locate':{if(!note)break;const book=this.o.book()!,i=book.chapters.findIndex(c=>c.id===note.chapterId),a=resolveAnnotation(book.chapters[i],note);if(a){this.close();this.o.jump(i,a.start);}break;}
   case 'clear':this.filters={kind:'',chapter:'',tag:'',search:'',page:false,group:'chapter'};this.draw();break;
   case 'pdf':await this.exportPDF('notebook',this.host.querySelector<HTMLInputElement>('[name=pdf-readings]')?.checked!==false,true);break;
  }
 }
 async exportPDF(mode:'book'|'notebook',readings=true,filtered=false){
  if(this.exporting){this.o.toast(t('PDF 导出正在进行，请稍候。'));return;}
  const book=this.o.book();if(!book)return;if(mode==='book'&&!book.chapters.length)throw Error(t('请先生成或导入章节。'));
  // The list is authoritative for the whole-book pseudo-chapter filter as well.
  const ids=filtered?Array.from(this.host.querySelectorAll<HTMLElement>('.note-card')).map(x=>x.dataset.noteId!):undefined;
  if(mode==='notebook'&&!(ids?ids.length:book.annotations?.length))throw Error(t('没有可导出的笔记。'));
  this.exporting=true;this.o.toast(t('导出中…'));this.host.querySelector('[data-note-action=pdf]')?.setAttribute('aria-busy','true');
  try{if(await this.o.api('export-pdf',{id:book.id,mode,readings,locale:uiLanguage,ids,group:filtered?this.filters.group:'chapter'}))this.o.toast(t('PDF 已导出'));}
  finally{this.exporting=false;this.host.querySelector('[data-note-action=pdf]')?.removeAttribute('aria-busy');}
 }
}
