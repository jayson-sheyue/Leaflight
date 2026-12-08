import './web-bridge';
import {BookNotebook} from './notebook';
import {resolveAnnotation,type Annotation} from '../electron/annotations.mjs';
import {AIConfigEditor,activeAI,providerName,type Provider} from './ai-settings';
import {readStoryFile,storyImportError} from './book-import';
import './style.css';
import './atmosphere.css';
import {PanelFocus,focusButton,type FocusPanel} from './panel-focus';
import {ReaderTransition,type TurnEffect} from './page-transitions';
import {captureAnchor,restoreAnchor,captureTextAnchor,anchorRange,placeOfRange,type TextAnchor} from './reading-anchor';
import {getScience,scienceChooser,sciencePanel,scienceTitle,scienceSubjectTitle,scienceCatalog,type Science} from './science';
import {WritingDesk} from './writing';
import appearance from '../electron/appearance.json';
import { t, setLocale, uiLanguage, localizeError } from './i18n';
type Job={warnings?:string[];provider?:Provider;model?:string;progress?:{completed:number;total:number;from:number;to:number};draftId?:string;bookId?:string;id:string;type:string;title:string;status:string;stage:string;revision:number;unread:boolean;updatedAt:string;error?:string;resultBookId?:string;events?:{at:string;stage:string}[]};
type Preset = {
    science?:Science;
    language?: 'en' | 'ja';
    level: string;
    genre: string;
    words: number;
    totalChapters: number;
    preferences: string;
};
type Reading={surface:string;reading:string};
type Difficulty={version:number;language:string;level:string;calibration:number;enough:boolean;units:number;sentences:number;averageSentenceLength:number;longSentenceRatio:number;kanjiRatio:number;longWordRatio:number;complexRatio:number;uncoveredKanji:number;target:{sentence:number[];longSentence:number};warnings:string[]};
type Comparison={language:string;scene:string;variants:{level:string;text:string;readings:Reading[];report:Difficulty}[]};
type Chapter = {
    readings?:Reading[];
    calibrationUsed?:number;
    id: string;
    title: string;
    text: string;
    summary: string;
};
type Position = {
    chapter: number;
    fraction: number;
    paragraph?: number;
    index?: number;
};
type Book = {
    annotations?: Annotation[];
    source?: 'import' | 'pool';
    poolId?: string;
    sharedBy?: string;
    id: string;
    title: string;
    synopsis: string;
    preset: Preset;
    chapters: Chapter[];
    sample: string;
    sampleReadings?:Reading[];
    feedback?:{chapterId:string;rating:string;date:string}[];
    progress: Position;
    bookmarks: ({
        id: string;
    } & Position)[];
    demo?: boolean;
    updatedAt: string;
};
type PoolStory = {
    version: number;
    poolId: string;
    title: string;
    synopsis: string;
    preset: Preset;
    sample: string;
    sampleReadings?: Reading[];
    chapters?: Chapter[];
    chapterCount?:number;
    sharedBy: string;
    sharedAt: string;
    featured?: boolean;
};
type Reader = {
    effect?:TurnEffect;
    showReadings?:boolean;
    font: string;
    size: number;
    line: number;
    width: number;
    theme: string;
    mode: string;
};
type Settings = {
    localPreview?: boolean;
    uiLanguage: 'zh' | 'en' | 'ja';
    model: string;
    provider?: Provider;
    profiles?: Partial<Record<Provider,{model:string;hasKey:boolean}>>;
    apiGenerationAvailable?: boolean;
    hasKey: boolean;
    hasGithubToken?: boolean;
    poolNickname?: string;
    encryptionAvailable: boolean;
    presets: {
        name: string;
        preset: Preset;
    }[];
    reader: Partial<Reader>;
    lastUsage?: {
        totalTokenCount?: number;provider?:Provider;model?:string;
    };
};
declare global {
    interface Window {
        leaflight?: {
            onJobs?(handler:(jobs:Job[])=>void):()=>void;
            onFocusEnded?(handler:()=>void):()=>void;
            onClose?(handler: () => Promise<void>): void;
            call(command: string, payload?: unknown): Promise<{
                ok: boolean;
                value: any;
                error?: string;
            }>;
        };
    }
}
const root = document.querySelector<HTMLDivElement>('#app')!;
const aiConfig=new AIConfigEditor();
const KEY_MASK='••••••••••••••••';
let jobs:Job[]=[],inboxOpen=false,previewJobId='';
let books: Book[] = [], settings: Settings, reader: Reader = { effect:'none',showReadings:true,font: 'serif', size: 20, line: 1.85, width: 720, theme: appearance.defaultTheme, mode: 'scroll' };
let selected: string | null = null, chapter = 0, view: 'library' | 'reader' | 'writing' = 'library', modal = '', plan: any = null, search = '', filter = 'all';
let difficultyData:{report:Difficulty;feedback:string|null;adjustment:number}|null=null;
let difficultyContext:'preview'|'chapter'|'saved-preview'='chapter';
let comparison:Comparison|null=null;
let trashedBooks:(Book&{deletedAt:string})[]=[];
let pendingDelete:string|null=null;
let poolStories:PoolStory[]=[],poolSyncedAt:string|null=null,poolLangFilter:'all'|'en'|'ja'='all',poolLevelFilter='all',poolSyncing=false,shareBookId='',githubTokenDirty=false;
let turning=false,turnToken=0,pageTransition:ReaderTransition|null=null;
let readerObserver:ResizeObserver|null=null;
let compareScene='', compareLevels:string[]=[];
let draftPreset: Preset | null = null;
let storyScience:Science|null=null;
let fraction = 0, progressTimer: ReturnType<typeof setTimeout> | undefined, readerTimer: ReturnType<typeof setTimeout> | undefined, toastTimer: ReturnType<typeof setTimeout> | undefined, bookmarkTimer: ReturnType<typeof setTimeout> | undefined, reanchorTimer: ReturnType<typeof setTimeout> | undefined;
let pendingAnchor: TextAnchor | null = null;
let layoutReadingAnchor:Range|null=null,layoutRevision=0;
const bookmarkPlaces = new Map<string, { page: number; pages: number; fraction: number }>();
let savePending: Promise<unknown> = Promise.resolve(), restoreFrame = 0, restoring = false;
const writer=new WritingDesk(api,toast,()=>{if(view==='writing')render();});
let notePageKey='';const notePages=new Map<string,number>();const measuredNoteChapters=new Set<string>();
function notePage(note:Annotation){
 const b=current(),live=document.querySelector<HTMLElement>('#reader-scroll');if(!b||!live)return null;
 const key=JSON.stringify([b.id,reader,live.clientWidth,live.clientHeight,b.chapters.map(c=>[c.id,c.text.length,c.readings?.length]),b.annotations?.map(n=>[n.id,n.revision])]);
 if(key!==notePageKey){notePageKey=key;notePages.clear();measuredNoteChapters.clear();}
 if(note.chapterId&&!measuredNoteChapters.has(note.chapterId)){const i=b.chapters.findIndex(c=>c.id===note.chapterId);if(i>=0)withChapterLayout(b,i,scroller=>{for(const n of b.annotations||[]){if(n.chapterId!==note.chapterId)continue;const a=resolveAnnotation(b.chapters[i],n);const r=a&&anchorRange(scroller,a.start);if(r)notePages.set(n.id,placeOfRange(scroller,r,reader.mode).page);}});measuredNoteChapters.add(note.chapterId);}
 return notePages.get(note.id)??null;
}
const notebook=new BookNotebook({book:()=>view==='reader'?current():undefined,chapter:()=>chapter,api,updated:updateBook,jump:(index,anchor)=>{void changeChapter(index,0,anchor).catch(e=>toast(e.message));},page:notePage,currentPage:()=>{const el=document.querySelector<HTMLElement>('#reader-scroll');return el&&reader.mode==='pages'?Math.round(el.scrollLeft/Math.max(1,el.clientWidth))+1:1;},toast});

const panels=new PanelFocus(()=>{
 const el=view==='reader'?document.querySelector<HTMLElement>('#reader-scroll'):null;
 const anchor=el?(!turning&&layoutReadingAnchor?.startContainer.isConnected?layoutReadingAnchor:captureAnchor(el)):null;
 layoutReadingAnchor=anchor;const revision=++layoutRevision;
 if(el){cancelTurn();cancelAnimationFrame(restoreFrame);restoring=true;}
 return ()=>{
  if(!el||!el.isConnected)return;
  applyReader();if(anchor)restoreAnchor(el,anchor,reader.mode);snapPage(el);
  const {extent,offset}=metrics();fraction=clampedFraction(offset,extent);showProgress();queueProgress();
  clearTimeout(bookmarkTimer);relocateBookmarks();
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(revision===layoutRevision){restoring=false;if(!panels.active)layoutReadingAnchor=null;}}));
 };
});
const genreNames: Record<string, string> = { fantasy: t("奇幻"), mystery: t("悬疑"), 'science fiction': t("科幻"), adventure: t("冒险"), 'slice of life': t("日常"), romance: t("爱情") };
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const count = (s: string, language = 'en') => language === 'ja' ? Array.from(s.replace(/\s/gu, '')).length : (s.match(/\b[\w’'-]+\b/g) || []).length;
function rubyText(text:string,readings:Reading[]=[]){
 const mapping=new Map(readings.map(x=>[x.surface,x.reading]));
 const keys=[...mapping.keys()].filter(Boolean).sort((a,b)=>b.length-a.length);
 if(!keys.length)return esc(text);
 const escapeRegex=(x:string)=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const regex=new RegExp(keys.map(escapeRegex).join('|'),'gu');
 let output='',start=0;for(const match of text.matchAll(regex)){output+=esc(text.slice(start,match.index));output+=`<ruby>${esc(match[0])}<rt>${esc(mapping.get(match[0]))}</rt></ruby>`;start=match.index!+match[0].length;}return output+esc(text.slice(start));
}
const furiganaFee='日语内容会检查全部汉字；每次试读、每章或每组对照若缺注音，最多追加一次补全调用，可能增加 API 费用。补全失败保留正文，可手动继续。';
function furiganaNote(language?:string){return language==='ja'&&settings.apiGenerationAvailable!==false?`<p class="generation-note">${t(furiganaFee)}</p>`:'';}
function missingReadings(texts:string[],readings:Reading[]=[]){return texts.reduce((n,text)=>{const fragment=document.createElement('template');fragment.innerHTML=rubyText(text,readings);fragment.content.querySelectorAll('ruby').forEach(el=>el.remove());return n+(fragment.content.textContent?.match(/[\p{Script=Han}々〆]/gu)||[]).length;},0);}
function furiganaControls(b:Book){
 if(b.preset.language!=='ja'||settings.apiGenerationAvailable===false)return '';
 const c=b.chapters[chapter],texts=c?[c.title,c.text]:[b.title,b.synopsis,b.sample],pairs=c?c.readings:b.sampleReadings;
 const missing=missingReadings(texts,pairs);if(!missing)return '';
 const busy=jobs.some(j=>j.bookId===b.id&&liveJob(j));
 return `<section class="furigana-controls"><p>${t('仍有 {count} 个汉字未配套注音。',{count:missing})}</p><button class="secondary full" data-action="repair-readings" data-chapter-id="${esc(c?.id||'sample')}" ${busy?'disabled':''}>${t('补全当前篇章注音')}</button><small>${t('使用当前模型补全注音，可能产生 API 费用；正文、书签与阅读进度保持不变。')}</small></section>`;
}
function calibrationLabel(value:number){return t(value<0?'后续生成：更易读':value>0?'后续生成：更有挑战':'后续生成：基础规则');}
function difficultyBody(r:Difficulty){const warnings:Record<string,string>={'long-average':'平均句长偏长，可能增加理解负担。','short-average':'平均句长偏短，可能缺少目标等级的表达变化。','long-sentences':'长句比例偏高，请留意多层修饰和指代。','kanji-density':'汉字密度偏高，低等级阅读可能吃力。','advanced-patterns':'检测到部分较高级语法或书面表达。','literary-words':'检测到部分文学性或低频用词线索。','limited-variation':'复杂表达线索较少，高等级区分度可能不足。','missing-readings':'部分汉字没有配套注音。'};
 return `<div class="difficulty-label">${t('目标等级')} <strong>${esc(r.level)}</strong><span class="tag">${t('工程参考，非官方测级')}</span></div><div class="difficulty-metrics"><div><strong>${r.averageSentenceLength}</strong><small>${t('平均句长')} · ${unit(r.language)}</small></div><div><strong>${r.longSentenceRatio}%</strong><small>${t('长句比例')}</small></div><div><strong>${r.language==='ja'?r.kanjiRatio:r.longWordRatio}%</strong><small>${t(r.language==='ja'?'汉字占比':'长词占比（≥9字母）')}</small></div></div><p class="muted">${t('本级参考平均句长：{min}–{max} {unit}；超过 {long} {unit} 记为长句。',{min:r.target.sentence[0],max:r.target.sentence[1],unit:unit(r.language),long:r.target.longSentence})}</p><ul class="difficulty-warnings">${!r.enough?`<li>${t('文本样本较短，暂不足以判断句式分布。')}</li>`:!r.warnings.length?`<li>${t('本地检查未发现明显偏离；不代表词汇、语法与叙事难度已经达标。')}</li>`:''}${r.warnings.map(code=>`<li>${t(warnings[code]||'请结合实际阅读体验判断。')}</li>`).join('')}</ul><p class="generation-note">${t('检查仅依据句长、字形比例和有限表达线索；不覆盖完整词表，也不能认证 CEFR 或 JLPT 等级。')}</p>`;
}
function comparisonBody(){const preset=draftPreset||{language:'en',level:'B1',genre:'fantasy',words:1000,totalChapters:10,preferences:''};const language=preset.language||'en';if(!compareLevels.length)compareLevels=language==='ja'?['N5','N1']:['A2','C1'];return `<p class="modal-subtitle">${t('选级前的小样试读：用同一段短场景体验两个目标等级，再凭阅读感受手动选择小说难度。')}</p><p class="generation-note">${t('这是辅助选级的一次短体验，可按需重测；不生成整部小说的两个难度版本，也不会自动测定你的语言等级或修改创作设置。')}</p>${settings.apiGenerationAvailable===false?'':activeAI(settings)}${furiganaNote(language)}<form id="comparison-form"><label>${t('同一段情节')}<textarea name="scene" minlength="10" maxlength="1500" rows="3" required placeholder="${t('例如：一个人走进房间，发现自己的钥匙不见了，最后在外套口袋里找到。')}">${esc(compareScene)}</textarea></label><div class="form-grid"><label>${t('试读等级 A')}<select name="levelA">${levelOptions(language,compareLevels[0])}</select></label><label>${t('试读等级 B')}<select name="levelB">${levelOptions(language,compareLevels[1])}</select></label></div>${button('run-comparison',icon('spark')+' '+t('生成选级试读'),'primary')}</form><p class="muted">${t('每次试读会联网调用一次当前所选的 AI 服务，可能产生 API 费用。最近一次结果保存在本机，可离线回看；小说难度请返回创作设置手动选择。')}</p>${comparison&&comparison.language===language?`<p class="comparison-scene">${t('已生成情节')}：${esc(comparison.scene)}</p><div class="comparison-grid">${comparison.variants.map(v=>`<section class="comparison-variant"><h3>${esc(v.level)}</h3><div class="comparison-prose" lang="${language}">${v.text.split(/\n\s*\n/).map(x=>`<p>${rubyText(x,v.readings)}</p>`).join('')}</div>${difficultyBody(v.report)}</section>`).join('')}</div>`:''}`;}
function genreLabel(id: string) { return t(genreNames[id] || id); }
function unit(language?: string) { return t(language === 'ja' ? '字' : '词'); }
function lengthLabel(p: Preset) { return t('{count} {unit} / 章', { count: p.words.toLocaleString(), unit: unit(p.language) }); }
function blendHex(a: string, b: string, t: number) { const pa = a.slice(1).match(/../g)!.map(h => parseInt(h, 16)), pb = b.slice(1).match(/../g)!.map(h => parseInt(h, 16)); return '#' + pa.map((v, i) => Math.round(v * t + pb[i] * (1 - t)).toString(16).padStart(2, '0')).join(''); }
function applyTheme() { const theme = appearance.themes.find(x => x.id === reader.theme) || appearance.themes.find(x => x.id === appearance.defaultTheme)!; document.body.dataset.theme = theme.id; for (const key of ['bg', 'surface', 'ink', 'muted', 'border', 'accent', 'soft'] as const)
    document.body.style.setProperty('--' + key, theme[key]);
    document.body.style.setProperty('--bg-2', theme.bg2 || theme.soft);
    document.body.style.setProperty('--bg-3', theme.bg3 || theme.surface);
    document.body.style.setProperty('--pop', theme.pop || theme.accent);
    document.body.style.setProperty('--pop-ink', theme.popInk || theme.surface);
    document.body.style.setProperty('--reader-paper', blendHex(theme.bg, theme.surface, 0.85));
    document.body.style.setProperty('--reader-paper-2', blendHex(theme.bg2 || theme.soft, theme.surface, 0.85));
    document.body.style.setProperty('--reader-paper-3', blendHex(theme.bg3 || theme.surface, theme.surface, 0.85)); }
function levelOptions(language: string, selectedLevel?: string) { return (language === 'ja' ? ['N5', 'N4', 'N3', 'N2', 'N1'] : ['A2', 'B1', 'B2', 'C1']).map(x => `<option value="${x}" ${x === (selectedLevel || (language === 'ja' ? 'N3' : 'B1')) ? 'selected' : ''}>${x}</option>`).join(''); }
function lengthOptions(language: string, selectedWords?: number) { const values = language === 'ja' ? [800, 1600, 3000, 5000] : [500, 1000, 2000]; if (selectedWords && !values.includes(selectedWords))
    values.push(selectedWords); return values.sort((a, b) => a - b).map(x => `<option value="${x}" ${x === (selectedWords || (language === 'ja' ? 1600 : 1000)) ? 'selected' : ''}>${x.toLocaleString()} ${unit(language)}</option>`).join(''); }
function refreshStoryGuide(){const note=document.querySelector<HTMLElement>('#furigana-generation-note');if(note)note.hidden=formPreset().language!=='ja'||settings.apiGenerationAvailable===false;const summary=document.querySelector('.science-customize>summary');if(summary)summary.textContent=t('自选知识主线与进阶')+(storyScience?' · '+scienceTitle(storyScience):'');const host=document.querySelector('#story-summary');if(host){const p=formPreset();host.textContent=t('{level} · {genre} · 每章 {length} · 共 {count} 章',{level:p.level,genre:genreLabel(p.genre),length:p.words+' '+unit(p.language),count:p.totalChapters});}}
function fillPreset(p: Preset) { const f = document.querySelector<HTMLFormElement>('#story-form')!; const language = p.language || 'en'; (f.elements.namedItem('language') as HTMLSelectElement).value = language; (f.elements.namedItem('level') as HTMLSelectElement).innerHTML = levelOptions(language, p.level); (f.elements.namedItem('words') as HTMLSelectElement).innerHTML = lengthOptions(language, p.words); for (const [k, v] of Object.entries(p)) {
    const el = f.elements.namedItem(k) as HTMLInputElement;
    if (el)
        el.value = String(v);
} storyScience=p.science||null;document.querySelector('#science-form-host')!.innerHTML=scienceChooser(storyScience,language as 'en'|'ja'); refreshStoryGuide(); }
async function api<T = any>(cmd: string, p?: unknown): Promise<T> { if (!window.leaflight)
    throw Error(t("请在 Leaflight 桌面应用中打开。运行 npm run dev 启动。")); const r = await window.leaflight.call(cmd, p); if (!r.ok)
    throw Error(r.error || t("操作失败")); return r.value; }
let storyImporting=false;
async function importStoryFile(file:File){
 if(storyImporting)return;storyImporting=true;document.querySelectorAll<HTMLButtonElement>('[data-action="import-story"]').forEach(b=>{b.disabled=true;b.setAttribute('aria-busy','true');});toast(t('导入中…'));
 try{const parsed=await readStoryFile(file);await api('import-story',parsed);books=await api('library');if(view==='library')render();toast(t('作品已导入书架'));}
 catch(error){toast(t(storyImportError(error)));}
 finally{storyImporting=false;document.querySelectorAll<HTMLButtonElement>('[data-action="import-story"]').forEach(b=>{b.disabled=false;b.removeAttribute('aria-busy');});}
}
function toast(message: string) { document.querySelector('.toast')?.remove(); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = localizeError(message); document.body.append(t); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 5000); }
function current() { return books.find(b => b.id === selected)!; }
function updateBook(b: Book) { const i = books.findIndex(x => x.id === b.id); if (i < 0)
    books.unshift(b);
else
    books[i] = b; }
function icon(name: string) { const paths: Record<string, string> = { pen:'<path d="m4 16 12-12 4 4-12 12-5 1Z"/><path d="m13 7 4 4M4 16l4 4"/>', inbox:'<path d="M4 4h16v16H4Z"/><path d="M4 13h5l1 3h4l1-3h5M8 8h8"/>', pool:'<circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>', share:'<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13"/>', leaf: '<path d="M19 4C8 3 3 8 5 14c2 7 12 5 14-10Z"/><path d="m5 21 9-12"/>', book: '<path d="M3 5c4-2 7-1 9 1 2-2 5-3 9-1v14c-4-2-7-1-9 1-2-2-5-3-9-1Z"/><path d="M12 6v14"/>', plus: '<path d="M12 5v14M5 12h14"/>', settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>', arrow: '<path d="m5 12 14 0m-5-5 5 5-5 5"/>', back: '<path d="M19 12H5m5-5-5 5 5 5"/>', spark: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z"/>', mark: '<path d="M6 3h12v18l-6-4-6 4Z"/>', search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>', download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>' }; return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.book}</svg>`; }
function button(action: string, text: string, cls = 'secondary') { return `<button class="${cls}" data-action="${action}"${action==='import-story'&&storyImporting?' disabled aria-busy="true"':''}>${text}</button>`; }
const liveJob=(j:Job)=>['queued','running','cancelling'].includes(j.status);
function chapterGenerationControls(b:Book){const active=jobs.find(j=>j.bookId===b.id&&liveJob(j));return active?`<button class="secondary full" data-action="inbox">${active.progress?t('已保存 {done}/{total} 章',{done:active.progress.completed,total:active.progress.total}):t('后台生成中 · 查看进度')}</button>${active.type==='chapter-batch'&&['queued','running'].includes(active.status)?`<button class="secondary full" data-action="cancel-job" data-id="${esc(active.id)}">${t('停止生成')}</button>`:''}`:b.chapters.length<b.preset.totalChapters?`<div class="chapter-actions">${furiganaNote(b.preset.language)}${settings.apiGenerationAvailable===false?'':activeAI(settings)}${button('generate',icon('spark')+' '+t('生成下一章'),'primary full')}${b.preset.totalChapters-b.chapters.length>1?button('batch-options',t('连续生成多章'),'secondary full'):''}</div>`:`<div class="finished">✧ ${t('这个故事，已圆满落幕。')}</div>`;}
function generationControls(b:Book){return chapterGenerationControls(b)+furiganaControls(b);}
function jobCard(j:Job){
 const statusNames:Record<string,string>={queued:'排队中',running:'生成中',cancelling:'取消中',completed:'已完成',failed:'失败',cancelled:'已取消',interrupted:'已中断'};
 const kind=j.type==='pool-download'?'书池下载':j.type==='pool-share'?'分享包投稿':j.type==='preview'?'故事试读':j.type==='chapter-batch'?'连续生成':j.type==='chapter'?'章节生成':j.type==='review'?'写作评审':j.type==='furigana'?'注音补全':'难度对照';
 const retry=['failed','cancelled','interrupted'].includes(j.status);
 const canView=j.status==='completed'||j.type==='chapter-batch'&&(j.progress?.completed||0)>0;
 const progress=j.progress?Math.max(0,Math.min(100,j.progress.total>0?j.progress.completed/j.progress.total*100:0)):0;
 const progressLabel=j.progress?t('已保存 {done}/{total} 章',{done:j.progress.completed,total:j.progress.total}):'';
 return `<article class="job-card ${j.unread?'unread':''}" data-job="${esc(j.id)}">
  <div class="job-heading"><strong>${t(kind)}</strong><span class="job-status ${esc(j.status)}">${t(statusNames[j.status]||j.status)}</span></div>
  <h3>${esc(j.title)}</h3>
  <div class="job-meta">${j.model?`<span class="job-model" title="${esc(j.model)}">${j.provider?esc(providerName(j.provider))+' · ':''}${esc(j.model)}</span>`:''}<time datetime="${esc(j.updatedAt)}">${new Date(j.updatedAt).toLocaleString(uiLanguage,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time></div>
  <p class="job-stage">${esc(localizeError(j.stage))}</p>
  ${j.progress?`<p class="batch-progress">${progressLabel}</p><div class="job-progress-track" role="progressbar" aria-label="${t('连续生成')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress)}" aria-valuetext="${esc(progressLabel)}"><div class="job-progress-fill" style="width:${progress}%"></div></div>`:''}
  ${j.warnings?.length?`<ul class="job-warnings">${j.warnings.map(w=>`<li>${esc(localizeError(w))}</li>`).join('')}</ul>`:''}
  ${j.error?`<p class="job-error">${esc(localizeError(j.error))}</p>`:''}
  <footer class="job-footer">
   ${retry&&j.model?`<p class="retry-config">${t('重试使用当前设置：{service} · {model}，可能再次产生 API 费用。',{service:esc(providerName(settings.provider||'gemini')),model:esc(settings.model)})}</p>`:''}
   <div class="job-actions">
    ${canView?`<button class="${retry?'secondary':'primary'}" data-action="view-job" data-id="${esc(j.id)}">${t(j.type==='pool-share'?'打开投稿页':j.type==='chapter-batch'?'阅读已生成章节':j.type==='chapter'?'阅读新章':'查看结果')}</button>`:''}
    ${retry?`<button class="primary" data-action="retry-job" data-id="${esc(j.id)}">${t(j.type==='chapter-batch'?'继续未完成章节':'重试')}</button>`:''}
    ${['queued','running'].includes(j.status)&&!j.type.startsWith('pool-')?`<button class="text-button ghost" data-action="cancel-job" data-id="${esc(j.id)}">${t(j.type==='chapter-batch'?'停止生成':'取消任务')}</button>`:''}
   </div>
   ${j.events?.length?`<details class="job-history"><summary>${t('状态记录')}</summary><ol class="job-events">${j.events.map(e=>`<li><time>${new Date(e.at).toLocaleTimeString(uiLanguage,{hour:'2-digit',minute:'2-digit'})}</time> ${esc(localizeError(e.stage))}</li>`).join('')}</ol></details>`:''}
  </footer>
 </article>`;
}
function renderInbox(){
 document.body.classList.toggle('messages-open',inboxOpen);const toggle=document.querySelector('.sidebar [data-action=inbox]');toggle?.classList.toggle('active',inboxOpen);toggle?.setAttribute('aria-expanded',String(inboxOpen));
 const badge=document.querySelector('#job-badge');if(badge){const unread=jobs.filter(j=>j.unread).length;badge.textContent=unread?String(unread):jobs.some(liveJob)?'•':'';}
 const host=document.querySelector('#inbox-host');if(!host)return;
 const scroll=host.querySelector('.inbox-list')?.scrollTop||0;
 const expanded=new Set(Array.from(host.querySelectorAll('.job-card:has(details[open])')).map(el=>(el as HTMLElement).dataset.job));
 const focused=document.activeElement as HTMLElement|null,focusedAction=focused?.closest('.inbox')?focused.dataset.action:null,focusedJob=focused?.dataset.id;
 const focusedHistory=focused?.matches('.job-history>summary')?focused.closest<HTMLElement>('.job-card')?.dataset.job:null;
 host.innerHTML=inboxOpen?`<div class="inbox-scrim" aria-hidden="true"></div><aside class="inbox" aria-label="${t('消息盒子')}"><header><div><h2>${t('消息盒子')}</h2><small>${t('任务在后台继续，结果保存在本机。')}</small></div><button class="close ghost" data-action="close-inbox" aria-label="${t('关闭消息盒子')}">×</button></header><div class="inbox-toolbar"><span role="status" aria-live="polite">${t('{count} 个进行中',{count:jobs.filter(liveJob).length})}</span>${button('read-jobs',t('全部标为已读'),'text-button ghost')}</div><div class="inbox-list">${jobs.length?jobs.map(jobCard).join(''):`<div class="inbox-empty">✧<p>${t('还没有生成任务。')}</p><small>${t('试读、章节、难度对照和写作评审的进度会出现在这里。')}</small></div>`}</div></aside>`:'';
 for(const card of host.querySelectorAll<HTMLElement>('.job-card')){if(expanded.has(card.dataset.job)){const details=card.querySelector('details');if(details)details.open=true;}if(card.dataset.job===focusedHistory)card.querySelector<HTMLElement>('summary')?.focus({preventScroll:true});}
 const list=host.querySelector('.inbox-list');if(list)list.scrollTop=scroll;
 if(focusedAction){const next=Array.from(host.querySelectorAll<HTMLElement>('[data-action]')).find(el=>el.dataset.action===focusedAction&&el.dataset.id===focusedJob);next?.focus({preventScroll:true});}
 const controls=document.querySelector('.generation-controls');if(controls&&current())controls.innerHTML=generationControls(current());
}
async function submitted(){modal='';renderModal();jobs=await api('jobs');renderInbox();toast(t('已加入后台任务，可继续阅读。'));}
async function refreshLibrary(){
 const old=current(),oldChapter=old?.chapters[chapter];const signature=JSON.stringify(oldChapter?.readings||old?.sampleReadings||[]);const scroller=view==='reader'?document.querySelector<HTMLElement>('#reader-scroll'):null;const anchor=scroller?captureTextAnchor(scroller):null;
 const fresh=await api<Book[]>('library');const local=current();if(view==='reader'&&local){const b=fresh.find(b=>b.id===local.id);if(b)b.progress={...local.progress};}books=fresh;
 if(view==='library'){
  const input=document.querySelector<HTMLInputElement>('#search'),focused=document.activeElement===input,pos=input?.selectionStart||0;
  document.querySelector('.workspace')!.innerHTML=library();if(focused){const next=document.querySelector<HTMLInputElement>('#search');next?.focus();next?.setSelectionRange(pos,pos);}
 }else if(view==='reader'&&current()){
  // Refresh only navigation; keep the live prose DOM, selection and scroll position.
  const template=document.createElement('template');template.innerHTML=readerView();const toc=template.content.querySelector('.toc');if(toc)document.querySelector('.toc')?.replaceWith(toc);const now=current(),after=JSON.stringify(now.chapters[chapter]?.readings||now.sampleReadings||[]);if(scroller&&signature!==after&&old?.id===now.id){cancelTurn();layoutReadingAnchor=null;const prose=document.querySelector('#prose');if(prose)prose.innerHTML=readerProse(now);restorePosition(fraction,anchor);clearTimeout(bookmarkTimer);bookmarkTimer=setTimeout(relocateBookmarks,80);}
 }
}
async function receiveJobs(next:Job[]){const completed=next.some(j=>j.status==='completed'&&!jobs.some(old=>old.id===j.id&&old.status==='completed'));const savedChapter=next.some(j=>(j.progress?.completed||0)>(jobs.find(old=>old.id===j.id)?.progress?.completed||0));jobs=next;renderInbox();await writer.onJobs(next);if(completed||savedChapter)await refreshLibrary();}

function render() { notebook.detach();if(view!=='reader')notebook.leave();writer.aiSettings=settings; if(view!=='reader'){cancelTurn();swipeCleanup?.();readerObserver?.disconnect();}applyTheme(); root.innerHTML = `<aside class="sidebar"><div class="brand">${icon('leaf')}<span>Leaflight<span class="brand-sub">${t("YOUR PRIVATE STORY ROOM")}</span></span></div><div class="nav-caption">${t("我的书房")}</div><button class="nav ${view === 'library' ? 'active' : ''}" data-action="library">${icon('book')}<span>${t("故事书架")}</span><span class="nav-count">${books.length}</span></button><button class="nav" data-action="new">${icon('spark')}<span>${t("创作新故事")}</span></button><button class="nav ${modal==='pool'?'active':''}" data-action="pool">${icon('pool')}<span>${t("共享书池")}</span></button><button class="nav ${view==='writing'?'active':''}" data-action="writing">${icon('pen')}<span>${t('我的写作')}</span></button><button class="nav" data-action="inbox" aria-expanded="${inboxOpen}">${icon('inbox')}<span>${t('消息盒子')}</span><span class="nav-count" id="job-badge"></span></button><div class="sidebar-note"><span class="tiny-star">✧</span><p>${t("一个属于你的世界，")}<br>${t("一页恰好的故事。")}</p><small>${t("按你的节奏，慢慢读。")}</small></div><div class="sidebar-bottom"><div class="local-state"><i></i> ${t(settings.localPreview?"本地验收版 · 独立数据":"本地书房 · 离线可读")}</div><button class="nav" data-action="settings">${icon('settings')}<span>${t("系统设置")}</span></button></div></aside><main class="workspace">${view === 'library' ? library() : view==='writing'?writer.html():readerView()}</main><div id="inbox-host"></div><div id="modal-host"></div>`;panels.sync(view==='reader'?['reader']:view==='writing'&&writer.current()?['editor',...(writer.reviews.length?['review' as const]:[])]:[]);renderInbox(); if (view === 'reader')
    mountReader(); if (modal)
    renderModal(); }
function library() { const shown = books.filter(b => (filter === 'all' || (filter === 'complete' ? b.chapters.length >= b.preset.totalChapters : b.chapters.length < b.preset.totalChapters)) && (b.title + ' ' + b.synopsis).toLowerCase().includes(search.toLowerCase())); const recent = [...books].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).find(b => b.chapters.length > 0); return `<header class="topbar"><span>${t("书房")} <span class="slash">/</span> ${t("故事书架")}</span><span class="quiet">${icon('leaf')} ${t("A little reading, every day.")}</span></header><section class="library-content"><div class="eyebrow">${t("STORIES MADE FOR YOU")}</div><div class="title-row"><div><h1>${t("让故事，适合此刻的你。")}</h1><p class="subtitle">${t("喜欢的题材，刚好的难度。下一段旅程，从这里开始。")}</p></div>${button('new', icon('plus') + ` ${t("新建故事")}`, 'primary')}</div><details class="start-guide" ${!books.length?'open':''}><summary>${t('从这里开始 · 阅读与写作指南')}</summary><div class="start-guide-grid"><article><h3>${t('先体验阅读')}</h3><p>${t('打开三章离线示例，试试字体、主题和翻页，无需 API Key。')}</p><div class="button-row">${button('guide-demo',t('体验离线阅读'),'text-button')}${button('pool',t('浏览共享书池'),'text-button')}</div></article><article><h3>${t('创作专属读物')}</h3><p>${t('选方向 → 看试读 → 加入书架 → 生成章节。首次生成前在设置中填写 Key。')}</p>${button('guide-new',t('开始创作流程'),'text-button')}</article><article><h3>${t('练习自己的表达')}</h3><p>${t('选题读材料，独立写作，再提交 AI 评审。草稿自动保存在本机。')}</p>${button('guide-writing',t('进入写作练习'),'text-button')}</article></div></details><div class="feature-row"><div class="continue-card"><div class="eyebrow">${recent ? t("PICK UP WHERE YOU LEFT OFF") : t("YOUR NEXT CHAPTER")}</div><h2>${recent ? esc(recent.title) : t("好故事，从一点好奇开始。")}</h2><p>${recent ? `${esc(recent.source==='import'?t('难度未评定'):recent.preset.level)} · ${esc(recent.source==='import'?t('已导入作品'):genreLabel(recent.preset.genre))} · ${t('已归档 {count} 章', { count: recent.chapters.length })}` : t("为自己创造一部小说，让阅读成为期待。")}</p>${recent ? `<button class="text-button" data-action="open" data-id="${esc(recent.id)}">${t("继续阅读")} ${icon('arrow')}</button>` : button('new', `${t("设定我的第一个故事")} ` + icon('arrow'), 'text-button')}<div class="orb orb-one"></div><div class="orb orb-two"></div><div class="line-art">✧</div></div><div class="daily-card"><div class="mini-icon">${icon('book')}</div><h3>${t("生成一次，随时阅读")}</h3><p>${t("故事与进度保存在这台电脑。")}<br>${t("断开网络，也能翻开下一页。")}</p><div class="pill">${t("LOCAL FIRST")}</div></div></div><div class="shelf-toolbar"><div class="tabs">${[['all', t("全部故事")], ['ongoing', t("连载中")], ['complete', t("已完结")]].map(([v, label]) => `<button class="tab ${filter === v ? 'selected' : ''}" data-action="filter" data-filter="${v}">${t(label)}</button>`).join('')}</div><div class="shelf-actions">${button('pool',icon('pool')+' '+t('共享书池'),'secondary')}${button('import-story',t('导入 TXT / EPUB'),'secondary')}${button('trash',t('回收站'),'text-button')}<input id="story-import-file" type="file" accept=".txt,.epub,text/plain,application/epub+zip" hidden><label class="search">${icon('search')}<input id="search" aria-label="${t("搜索故事")}" placeholder="${t("搜索我的故事…")}" value="${esc(search)}"></label></div></div><div class="book-grid">${shown.map((b, i) => bookCard(b, i)).join('')}${!search && filter !== 'complete' ? `<button class="new-card" data-action="new"><div class="new-circle">${icon('plus')}</div><h3>${t("让想象，长成故事")}</h3><p>${t("选择语言水平和题材")}<br>${t("开启一段专属连载")}</p></button>` : ''}</div>${!shown.length ? `<div class="empty-note">${books.length ? t("还没有符合条件的作品。") : t("还没有故事？可以先打开免费离线示例，体验阅读。")} ${!books.length ? `${button('demo', t("打开三章示例"), 'text-button')}${button('pool', t("浏览共享书池"), 'text-button')}` : ''}</div>` : ''}<footer>${t("CRAFTED BY AI. ENJOYED AT YOUR PACE.")} <span>✧</span></footer></section>`; }
function bookCard(b: Book, i: number) { const done = b.chapters.length >= b.preset.totalChapters; return `<article class="book-card"><button class="cover cover-${i % 8}" data-action="open" data-id="${esc(b.id)}"><div class="cover-top">${b.source==='import'?t('已导入作品'):b.source==='pool'?t('COMMUNITY STORY'):t("LEAFLIGHT ORIGINAL")} <span>${esc(b.source==='import'?t('难度未评定'):b.preset.level)} · ${(b.preset.language || 'en').toUpperCase()}</span></div><div class="cover-art">${['✧', '☽', '❋', '◈', '✦', '◎', '△', '❖'][i % 8]}<div class="cover-ring"></div></div><div class="cover-title">${esc(b.title)}</div><div class="cover-bottom">${b.source==='import'?t('已导入作品'):`${esc(b.preset.genre.toUpperCase())} / ${b.demo ? t("OFFLINE SAMPLE") : b.source==='pool' ? t('COMMUNITY STORY') : t("AI FICTION")}`}</div></button><div class="book-meta"><span class="genre">${esc(b.source==='import'?t('已导入作品'):genreLabel(b.preset.genre))}</span><span>${done ? t("已完结") : t("连载中")} · ${t('{current}/{total} 章', { current: b.chapters.length, total: b.preset.totalChapters })}</span></div><button class="book-title" data-action="open" data-id="${esc(b.id)}">${esc(b.title)}</button><p class="book-synopsis">${esc(b.synopsis)}</p><div class="book-card-bottom"><span>${b.source==='import'?t('已导入作品'):b.demo ? t("离线示例 · 非 API 生成") : b.source==='pool' ? t('由 {author} 分享', { author: b.sharedBy || 'Community Reader' }) : lengthLabel(b.preset)}</span><div class="book-actions">${b.chapters.length?`<button class="delete-book ghost" data-action="share-pool" data-id="${esc(b.id)}">${t('分享')}</button>`:''}<button class="delete-book ghost" data-action="delete" data-id="${esc(b.id)}" aria-label="${esc(t('删除作品'))}">${t('删除')}</button><button class="small-link" data-action="open" data-id="${esc(b.id)}">${b.chapters.length ? t("阅读") : t("查看作品")} ${icon('arrow')}</button></div></div></article>`; }
function hasAnchor(mark:Position):mark is Position&TextAnchor{return Number.isInteger(mark.paragraph)&&Number.isInteger(mark.index);}
function bookmarkLabel(mark:Position&{id:string}){const place=bookmarkPlaces.get(mark.id);const where=reader.mode==='pages'&&place?t('第 {page} 页',{page:place.page}):`${Math.round((place?.fraction??mark.fraction)*100)}%`;return `${t('第 {number} 章',{number:mark.chapter+1})} · ${where}`;}
function bookmarksAtCurrentPlace(b:Book){const el=document.querySelector<HTMLElement>('#reader-scroll');const page=el?Math.round(el.scrollLeft/Math.max(1,el.clientWidth))+1:0;return b.bookmarks.filter(mark=>{if(mark.chapter!==chapter)return false;const place=bookmarkPlaces.get(mark.id);return reader.mode==='pages'&&place?place.page===page:Math.round(mark.fraction*100)===Math.round(fraction*100);});}
function isBookmarked(b:Book){return bookmarksAtCurrentPlace(b).length>0;}
function bookmarkItem(mark:Book['bookmarks'][number]){return `<div class="bookmark-row"><button class="bookmark-item" data-action="goto-mark" data-mark="${esc(mark.id)}">${icon('mark')} ${bookmarkLabel(mark)}</button><button class="bookmark-remove" data-action="remove-bookmark" data-mark="${esc(mark.id)}" title="${t('取消书签')}" aria-label="${t('取消书签')} · ${bookmarkLabel(mark)}">×</button></div>`;}
function chapterInner(b:Book,index:number){const c=b.chapters[index];if(!c)return '';return `<div class="chapter-kicker">${t('第 {number} 章',{number:String(index+1).padStart(2,'0')})} <span>· ${count(c.text,b.preset.language).toLocaleString()} ${unit(b.preset.language)}</span></div><h1>${rubyText(c.title.replace(/^\d+\s*[·.:-]\s*/,''),c.readings)}</h1><div class="chapter-divider">✧</div>${c.text.split(/\n\s*\n/).filter(Boolean).map(p=>`<p>${rubyText(p,c.readings)}</p>`).join('')}<div class="end-mark">${index===b.preset.totalChapters-1?t('THE END'):t('TO BE CONTINUED')} · ✧</div>`;}
function readerProse(b:Book){if(b.chapters[chapter])return chapterInner(b,chapter);return `<div class="chapter-kicker">${t('YOUR STORY IS READY TO BEGIN')}</div><h1>${rubyText(b.title,b.sampleReadings)}</h1><p>${rubyText(b.synopsis,b.sampleReadings)}</p><div class="chapter-divider">✧</div><div class="eyebrow">${t('OPENING PREVIEW · 试读片段')}</div>${b.sample.split(/\n\s*\n/).map(p=>`<p>${rubyText(p,b.sampleReadings)}</p>`).join('')}<p class="muted">${t('这是开篇试读，尚未生成完整章节。点击左侧「生成下一章」开始。')}</p>`;}
function refreshBookmarkList(){const host=document.querySelector('.bookmark-list');const b=view==='reader'?current():undefined;if(!host||!b)return;host.innerHTML=`<div class="eyebrow">${t('BOOKMARKS')}</div>${b.bookmarks.length?b.bookmarks.map(bookmarkItem).join(''):`<p class="muted">${t('把喜欢的地方，留在这里。')}</p>`}`;}
function withChapterLayout(b:Book,index:number,run:(scroller:HTMLElement)=>void){const live=document.querySelector<HTMLElement>('#reader-scroll');const pane=live?.closest<HTMLElement>('.reader-pane');if(!live||!pane||!b.chapters[index])return;const host=document.createElement('div');host.className='reader-pane';host.dataset.mode=reader.mode;host.dataset.ruby=String(reader.showReadings!==false);host.setAttribute('aria-hidden','true');const css=getComputedStyle(pane);for(const name of ['--reading-font','--reading-size','--reading-line','--reading-width','--page-margin'])host.style.setProperty(name,css.getPropertyValue(name));Object.assign(host.style,{position:'fixed',left:'-10000px',top:'0',width:live.clientWidth+'px',height:live.clientHeight+'px',pointerEvents:'none'});const scroller=document.createElement('div');scroller.className='reader-scroll';scroller.style.height='100%';scroller.innerHTML=`<article class="prose" lang="${b.preset.language||'en'}">${chapterInner(b,index)}</article>`;host.append(scroller);document.body.append(host);try{void scroller.scrollWidth;run(scroller);}finally{host.remove();}}
function anchorAtFraction(scroller:HTMLElement,value:number):TextAnchor|null{const page=Math.max(1,scroller.clientWidth);if(reader.mode==='pages'){const extent=Math.max(0,scroller.scrollWidth-scroller.clientWidth);scroller.scrollLeft=Math.round(value*extent/page)*page;}else scroller.scrollTop=value*Math.max(0,scroller.scrollHeight-scroller.clientHeight);return captureTextAnchor(scroller);}
function queueReanchor(){clearTimeout(reanchorTimer);const id=selected;reanchorTimer=setTimeout(()=>{const book=books.find(item=>item.id===id);if(!book?.bookmarks.length)return;const marks=book.bookmarks.map(mark=>({id:mark.id,fraction:Math.min(1,Math.max(0,Number.isFinite(mark.fraction)?mark.fraction:0)),...(hasAnchor(mark)?{paragraph:mark.paragraph,index:mark.index}:{})}));savePending=savePending.then(()=>api('reanchor',{id,marks})).then(updateBook).catch(e=>toast(e.message));},200);}
function relocateBookmarks(){const b=view==='reader'?current():undefined;const live=document.querySelector('#reader-scroll');if(!b?.bookmarks.length||!live)return;let changed=false;try{const groups=new Map<number,typeof b.bookmarks>();for(const mark of b.bookmarks){const list=groups.get(mark.chapter)??[];list.push(mark);groups.set(mark.chapter,list);}for(const [index,marks] of groups)withChapterLayout(b,index,scroller=>{for(const mark of marks){if(!hasAnchor(mark)){const anchor=anchorAtFraction(scroller,mark.fraction);if(!anchor)continue;mark.paragraph=anchor.paragraph;mark.index=anchor.index;changed=true;}const range=anchorRange(scroller,{paragraph:mark.paragraph!,index:mark.index!});if(!range)continue;const place=placeOfRange(scroller,range,reader.mode);bookmarkPlaces.set(mark.id,place);if(Math.abs(mark.fraction-place.fraction)>0.0001){mark.fraction=place.fraction;changed=true;}}});refreshBookmarkList();syncBookmarkButton();if(changed)queueReanchor();}catch{/* Keep the current page if a hidden measurement cannot be laid out. */}}
function snapPage(el:HTMLElement){if(reader.mode!=='pages')return;const prose=el.querySelector<HTMLElement>('.prose');if(prose){prose.style.transform='';prose.style.willChange='';}const page=Math.max(1,el.clientWidth),max=Math.max(0,el.scrollWidth-el.clientWidth);el.scrollLeft=Math.min(max,Math.round(el.scrollLeft/page)*page);}
function syncBookmarkButton(){const control=document.querySelector<HTMLButtonElement>('[data-action=bookmark]');if(!control||!current())return;const marked=isBookmarked(current()),label=t(marked?'取消书签':'添加书签');control.classList.toggle('bookmarked',marked);control.setAttribute('aria-pressed',String(marked));control.setAttribute('aria-label',label);control.title=label;}
function readerUtility(action:string,label:string,symbol:string){const name=t(label);return `<button class="ghost reader-utility" data-action="${action}" aria-label="${esc(name)}" title="${esc(name)}">${icon(symbol)}<span class="tool-label">${name}</span></button>`;}
function readerView() { const b = current(); if (!b) {
    view = 'library';
    return library();
} const marked=isBookmarked(b),markButton=t(marked?'取消书签':'添加书签'); return `<header class="topbar reader-topbar"><button class="text-button compact" data-action="library">${icon('back')} ${t("返回书架")}</button><span class="quiet">${esc(b.title)} <span class="tag">${esc(b.source==='import'?t('难度未评定'):b.preset.level)}</span></span><div class="header-actions"><div class="reader-secondary-actions" role="group" aria-label="${t('辅助操作')}">${b.preset.science?readerUtility('science-notebook','科学笔记','book'):''}${b.source==='import'?'':readerUtility('difficulty','难度与反馈','spark')}${b.chapters.length?readerUtility('share-pool','分享到书池','share'):''}${readerUtility('export','导出','download')}</div><div class="reader-control-group" role="group" aria-label="${t('阅读控制')}">${button('notebook',icon('pen')+' '+t('本书笔记'),'secondary')}${button('appearance',t('Aa 排版'))}${focusButton('reader')}</div></div></header><div class="reading-layout"><aside class="toc"><div class="eyebrow">${t("CONTENTS")}</div><h3>${esc(b.title)}</h3><p class="muted">${t('已归档 {current} / {total} 章', { current: b.chapters.length, total: b.preset.totalChapters })}</p><div class="toc-list">${b.chapters.map((c, i) => `<button data-action="chapter" data-chapter="${i}" class="toc-item ${i === chapter ? 'selected' : ''}"><small>${String(i + 1).padStart(2, '0')}</small><span>${esc(c.title.replace(/^\d+\s*[·.:-]\s*/, ''))}</span></button>`).join('')}</div><div class="generation-controls">${generationControls(b)}</div><div class="bookmark-list"><div class="eyebrow">${t("BOOKMARKS")}</div>${b.bookmarks.length ? b.bookmarks.map(bookmarkItem).join('') : `<p class="muted">${t("把喜欢的地方，留在这里。")}</p>`}</div></aside><section class="reader-pane"><div class="reader-scroll" id="reader-scroll"><article id="prose" class="prose" lang="${b.preset.language || 'en'}">${readerProse(b)}</article></div><div class="reading-bottom"><button data-action="prev" class="text-button reader-nav" ${chapter === 0 && fraction === 0 ? 'disabled' : ''}>${icon('back')} ${t("上一页")}</button><div class="reading-progress"><span id="progress-label">${b.chapters.length ? t('第 {number} 章', { number: chapter + 1 }) : t("试读")}</span><div class="progress-track"><div id="progress-bar"></div></div></div><button class="icon-button bookmark-toggle ${marked?'bookmarked':''}" data-action="bookmark" title="${markButton}" aria-label="${markButton}" aria-pressed="${marked}">${icon('mark')}</button><button data-action="next" class="text-button reader-nav">${t("下一页")} ${icon('arrow')}</button></div></section></div>`; }
function applyReader() { const pane = document.querySelector<HTMLElement>('.reader-pane'); if (!pane)
    return; pane.style.setProperty('--reading-font', appearance.fonts.find(x => x.id === reader.font)?.family || appearance.fonts[0].family); pane.style.setProperty('--reading-size', reader.size + 'px'); pane.style.setProperty('--reading-line', String(reader.line)); pane.style.setProperty('--reading-width', reader.width + 'px'); pane.style.setProperty('--page-margin', Math.max(32, (pane.clientWidth - Math.min(reader.width,pane.clientWidth-96)) / 2) + 'px'); applyTheme(); pane.dataset.mode = reader.mode;pane.dataset.ruby=String(reader.showReadings!==false); }
function clampedFraction(offset: number, extent: number) { return extent > 0 && Number.isFinite(offset) ? Math.min(1, Math.max(0, offset / extent)) : 0; }
function metrics() { const el = document.querySelector<HTMLElement>('#reader-scroll')!; return reader.mode === 'pages' ? { el, extent: Math.max(0, el.scrollWidth - el.clientWidth), offset: el.scrollLeft } : { el, extent: Math.max(0, el.scrollHeight - el.clientHeight), offset: el.scrollTop }; }
function showProgress() { const previous=root.querySelector<HTMLButtonElement>('[data-action=prev]');if(previous)previous.disabled=chapter===0&&fraction<=0.001;const label = document.querySelector('#progress-label'); const b = current(); if (label)
    label.textContent = b?.chapters.length ? `${t('第 {number} 章', { number: chapter + 1 })} · ${Math.round(fraction * 100)}%` : t("试读"); const bar = document.querySelector<HTMLElement>('#progress-bar'); if (bar)
    bar.style.width = fraction * 100 + '%'; syncBookmarkButton(); }
function restorePosition(f: number, textAnchor?: TextAnchor | null) { fraction = Math.min(1, Math.max(0, Number.isFinite(f) ? f : 0)); cancelAnimationFrame(restoreFrame); restoring = true; restoreFrame = requestAnimationFrame(() => { if(view!=='reader'||!document.querySelector('#reader-scroll')){restoring=false;return;}const { el, extent } = metrics(); const range=textAnchor?anchorRange(el,textAnchor):null; if (range) restoreAnchor(el,range,reader.mode); else if (reader.mode === 'pages') {
    const page = Math.max(1, el.clientWidth);
    el.scrollLeft = Math.round(fraction * extent / page) * page;
}
else
    el.scrollTop = fraction * extent; snapPage(el); const placed=metrics(); fraction = clampedFraction(placed.offset, placed.extent); showProgress(); requestAnimationFrame(() => { restoring = false; }); }); }
function mountReader() { readerObserver?.disconnect(); applyReader();const pane=document.querySelector<HTMLElement>('.reader-pane')!;let width=pane.clientWidth,height=pane.clientHeight;readerObserver=new ResizeObserver(()=>{if(width===pane.clientWidth&&height===pane.clientHeight)return;width=pane.clientWidth;height=pane.clientHeight;cancelTurn();applyReader();const el=document.querySelector<HTMLElement>('#reader-scroll');if(el){if(layoutReadingAnchor?.startContainer.isConnected)restoreAnchor(el,layoutReadingAnchor,reader.mode);snapPage(el);const {extent,offset}=metrics();fraction=clampedFraction(offset,extent);showProgress();}clearTimeout(bookmarkTimer);bookmarkTimer=setTimeout(relocateBookmarks,80);});readerObserver.observe(pane); const opening=pendingAnchor;pendingAnchor=null;restorePosition(fraction,opening); const scroller=document.querySelector<HTMLElement>('#reader-scroll')!;bindPageSwipe(scroller);scroller.addEventListener('scroll', () => { if (restoring||!scroller.isConnected)
    return; layoutReadingAnchor=null;const { extent, offset } = metrics(); fraction = clampedFraction(offset, extent); showProgress(); queueProgress(); }, { passive: true }); scroller.addEventListener('scrollend',()=>{if(turning||!scroller.isConnected||reader.mode!=='pages')return;const page=Math.max(1,scroller.clientWidth),max=Math.max(0,scroller.scrollWidth-scroller.clientWidth),left=Math.min(max,Math.round(scroller.scrollLeft/page)*page);if(Math.abs(scroller.scrollLeft-left)>1){restoring=true;scroller.scrollLeft=left;const extent=Math.max(0,scroller.scrollWidth-scroller.clientWidth);fraction=clampedFraction(left,extent);showProgress();queueProgress();requestAnimationFrame(()=>{restoring=false;});}}); clearTimeout(bookmarkTimer);bookmarkTimer=setTimeout(relocateBookmarks,60);notebook.mount(); }
function currentProgress():Position{const el=document.querySelector<HTMLElement>('#reader-scroll');const range=layoutReadingAnchor?.startContainer.isConnected?layoutReadingAnchor:undefined;const anchor=el&&(!restoring||range)?captureTextAnchor(el,range):null;return {chapter,fraction:Math.min(1,Math.max(0,Number.isFinite(fraction)?fraction:0)),...(anchor??{})};}
function queueProgress() { clearTimeout(progressTimer); if (!current()?.chapters.length)
    return; const id=selected!;current().progress={chapter,fraction};progressTimer=setTimeout(()=>{if(view!=='reader'||selected!==id)return;const progress=currentProgress();current().progress=progress;savePending=savePending.then(()=>api('progress',{id,progress})).catch(e=>toast(e.message));},200); }
async function flushProgress() { clearTimeout(progressTimer); if (view === 'reader' && current()?.chapters.length) {
    const id = selected!, progress = currentProgress();
    current().progress = progress;
    await savePending;
    await api('progress', { id, progress });
} }
async function openBook(id: string) { cancelTurn(); await flushProgress(); selected = id;const progress=current().progress;chapter=progress.chapter;fraction=progress.fraction;pendingAnchor=hasAnchor(progress)?{paragraph:progress.paragraph,index:progress.index}:null;view = 'reader';render(); }
async function changeChapter(n: number, f = 0, textAnchor?: TextAnchor | null) { const b = current(); if (n < 0 || n >= b.chapters.length)
    return; await flushProgress(); chapter = n; fraction = f; pendingAnchor = textAnchor ?? null; render(); queueProgress(); }
function cancelTurn(){turnToken++;turning=false;document.body.dataset.turning='false';pageTransition?.cancel();pageTransition=null;}
async function animateTurn(dir:number,move:()=>Promise<void>){
 if(turning)return;const effect=reader.effect||'none';
 if(reader.mode!=='pages'||effect==='none'||window.matchMedia('(prefers-reduced-motion: reduce)').matches){await move();return;}
 turning=true;document.body.dataset.turning='true';const token=++turnToken,id=selected;const transition=new ReaderTransition(effect,dir,document.querySelector<HTMLElement>('#reader-scroll')!);pageTransition=transition;
 try{await move();await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));if(token!==turnToken||view!=='reader'||selected!==id)return;await transition.play(document.querySelector<HTMLElement>('#reader-scroll')!);await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));}
 finally{const el=token===turnToken?document.querySelector<HTMLElement>('#reader-scroll'):null;if(el)snapPage(el);transition.cancel();if(pageTransition===transition)pageTransition=null;if(token===turnToken){turning=false;document.body.dataset.turning='false';}}
}
async function page(dir:number){if(turning)return;const {extent,offset}=metrics();if(dir>0&&offset>=extent-3&&chapter>=current().chapters.length-1){toast(t(current().chapters.length>=current().preset.totalChapters?'你已经读完这个故事。':'已读到最新章节，可以生成下一章。'));return;}if(dir<0&&offset<=3&&chapter===0)return;getSelection()?.removeAllRanges();await animateTurn(dir,async()=>{const {el,extent,offset}=metrics();if(dir>0&&offset>=extent-3){await changeChapter(chapter+1);return;}if(dir<0&&offset<=3){await changeChapter(chapter-1,1);return;}if(reader.mode==='pages'){const page=Math.max(1,el.clientWidth),max=Math.max(0,el.scrollWidth-el.clientWidth);el.scrollLeft=Math.min(max,Math.max(0,Math.round(el.scrollLeft/page)*page+dir*page));snapPage(el);}else el.scrollBy({left:0,top:el.clientHeight*.86*dir,behavior:'instant'});});}
let swipeBusy=false,swipeCleanup:(()=>void)|null=null;
function bindPageSwipe(scroller:HTMLElement){
 swipeCleanup?.();
 const HOLD_MS=220,SWIPE_LOCK_PX=14,SWIPE_COMMIT_PX=64;
 const hasSelection=()=>{const s=getSelection();return Boolean(s&&!s.isCollapsed&&s.toString().length>0);};
 let touch:{x:number;y:number;t:number;left:number;mode:'pending'|'swipe'|'hold'}|null=null,holdTimer=0,pointerPinLeft:number|null=null;
 let wheelCarry=0,wheelSeen=0,wheelUsed=false,wheelIdle=0,wheelSign=0;
 const clearHold=()=>{if(holdTimer){window.clearTimeout(holdTimer);holdTimer=0;}};
 const arm=()=>{const swallow=(click:Event)=>{const target=click.target as HTMLElement|null;if(target?.closest('button,a,input,textarea,select,label,summary'))return;click.preventDefault();click.stopPropagation();};document.addEventListener('click',swallow,{capture:true,once:true});window.setTimeout(()=>document.removeEventListener('click',swallow,true),350);};
 const turnBy=(dx:number)=>{arm();swipeBusy=true;void page(dx<0?1:-1).catch(error=>toast(error.message)).finally(()=>{swipeBusy=false;});};
 scroller.addEventListener('scroll',event=>{
  if(reader.mode!=='pages'||turning||restoring)return;
  const lockLeft=pointerPinLeft??touch?.left??null;
  if(lockLeft!==null&&Math.abs(scroller.scrollLeft-lockLeft)>0.5){scroller.scrollLeft=lockLeft;event.stopImmediatePropagation();}
 },{passive:true});
 const onSelectionChange=()=>{if(touch&&hasSelection()){clearHold();touch.mode='hold';}};
 const clearPointerPin=()=>{if(pointerPinLeft!==null&&reader.mode==='pages'&&!turning&&scroller.isConnected&&Math.abs(scroller.scrollLeft-pointerPinLeft)>0.5)scroller.scrollLeft=pointerPinLeft;pointerPinLeft=null;};
 document.addEventListener('selectionchange',onSelectionChange);
 window.addEventListener('pointerup',clearPointerPin);
 window.addEventListener('pointercancel',clearPointerPin);
 window.addEventListener('blur',clearPointerPin);
 swipeCleanup=()=>{clearHold();window.clearTimeout(wheelIdle);touch=null;pointerPinLeft=null;document.removeEventListener('selectionchange',onSelectionChange);window.removeEventListener('pointerup',clearPointerPin);window.removeEventListener('pointercancel',clearPointerPin);window.removeEventListener('blur',clearPointerPin);swipeCleanup=null;};
 scroller.addEventListener('contextmenu',()=>{if(touch){clearHold();touch.mode='hold';}});
 scroller.addEventListener('pointerdown',event=>{
  if(event.pointerType==='touch'||event.button!==0)return;
  pointerPinLeft=reader.mode==='pages'&&!modal&&!turning?scroller.scrollLeft:null;
 });
 scroller.addEventListener('touchstart',event=>{
  clearHold();
  if(reader.mode!=='pages'||event.touches.length!==1||modal||turning||swipeBusy){touch=null;return;}
  const point=event.touches[0];
  if(hasSelection()){touch={x:point.clientX,y:point.clientY,t:performance.now(),left:scroller.scrollLeft,mode:'hold'};return;}
  touch={x:point.clientX,y:point.clientY,t:performance.now(),left:scroller.scrollLeft,mode:'pending'};
  holdTimer=window.setTimeout(()=>{holdTimer=0;if(touch?.mode==='pending')touch.mode='hold';},HOLD_MS);
 },{passive:true});
 scroller.addEventListener('touchmove',event=>{
  if(!touch)return;
  if(event.touches.length!==1){clearHold();touch=null;return;}
  const point=event.touches[0],dx=point.clientX-touch.x,dy=point.clientY-touch.y,elapsed=performance.now()-touch.t;
  if(touch.mode==='pending'){
   if(elapsed>=HOLD_MS||hasSelection()){clearHold();touch.mode='hold';}
   else if(Math.abs(dy)>SWIPE_LOCK_PX&&Math.abs(dy)>=Math.abs(dx)){clearHold();touch=null;return;}
   else if(Math.abs(dx)>SWIPE_LOCK_PX&&Math.abs(dx)>Math.abs(dy)*1.35){clearHold();touch.mode='swipe';}
  }
  if(touch.mode==='swipe'){
   if(hasSelection())touch.mode='hold';
   else{if(event.cancelable)event.preventDefault();if(reader.mode==='pages'&&Math.abs(scroller.scrollLeft-touch.left)>0.5)scroller.scrollLeft=touch.left;return;}
  }
  if(touch.mode==='hold'&&reader.mode==='pages'&&Math.abs(scroller.scrollLeft-touch.left)>0.5)scroller.scrollLeft=touch.left;
 },{passive:false});
 scroller.addEventListener('touchend',event=>{
  clearHold();
  if(!touch)return;
  const cur=touch;touch=null;
  if(reader.mode==='pages'&&Math.abs(scroller.scrollLeft-cur.left)>0.5)scroller.scrollLeft=cur.left;
  if(cur.mode!=='swipe')return;
  const point=event.changedTouches[0],dx=point.clientX-cur.x,dy=point.clientY-cur.y,elapsed=performance.now()-cur.t;
  if(!modal&&reader.mode==='pages'&&!turning&&!swipeBusy&&elapsed<=750&&Math.abs(dx)>=SWIPE_COMMIT_PX&&Math.abs(dx)>Math.abs(dy)*1.7&&!hasSelection())turnBy(dx);
 },{passive:true});
 scroller.addEventListener('touchcancel',()=>{clearHold();if(touch&&reader.mode==='pages'&&Math.abs(scroller.scrollLeft-touch.left)>0.5)scroller.scrollLeft=touch.left;touch=null;},{passive:true});
 const wheelHost=scroller.closest<HTMLElement>('.reader-pane')||scroller;
 wheelHost.addEventListener('wheel',event=>{
  if(reader.mode!=='pages'||event.ctrlKey)return;
  let x=event.deltaX,y=event.deltaY;
  if(event.deltaMode===1){x*=16;y*=16;}else if(event.deltaMode===2){x*=scroller.clientWidth;y*=scroller.clientHeight;}
  if(Math.abs(x)<=Math.abs(y)||Math.abs(x)<1)return;
  if(event.cancelable)event.preventDefault();
  const now=Date.now(),sign=x>0?1:-1;
  if(now-wheelSeen>350||(wheelSign!==0&&sign!==wheelSign&&Math.abs(x)>=12&&!turning&&!swipeBusy)){wheelUsed=false;wheelCarry=0;}
  wheelSeen=now;wheelSign=sign;
  window.clearTimeout(wheelIdle);
  wheelIdle=window.setTimeout(()=>{wheelUsed=false;wheelCarry=0;wheelSign=0;},350);
  if(wheelUsed||modal||turning||swipeBusy)return;
  wheelCarry+=x;
  if(Math.abs(wheelCarry)<70)return;
  wheelUsed=true;const dir=wheelCarry;wheelCarry=0;
  turnBy(dir>0?-1:1);
 },{passive:false});
}
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',event=>{if(event.matches)cancelTurn();});
function modalShell(title: string, body: string, wide = false) { return `<div class="modal-overlay"><section class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><div><div class="eyebrow">${t("LEAFLIGHT STUDIO")}</div><h2>${title}</h2></div><button class="close" data-action="close" aria-label="${t("关闭")}">×</button></header>${body}</section></div>`; }
function presetForm() { const presets = settings.presets; return `<p class="modal-subtitle">${t("选一个方向，补充想法，先读试读再决定。")}</p><ol class="workflow-guide"><li>${t("选方向")}</li><li>${t("加想法")}</li><li>${t("看试读")}</li></ol>${settings.apiGenerationAvailable===false?'':activeAI(settings)}<form id="story-form"><p id="furigana-generation-note" class="generation-note" hidden>${t(furiganaFee)}</p><section class="creation-step"><h3>${t("1 · 选择阅读方向")}</h3><p class="step-help">${t("不确定怎么选？直接使用默认设置，或从预设开始。")}</p><label>${t("从预设开始")}<select id="preset-picker"><option value="">${t("自定义故事")}</option><optgroup label="${t('我的预设')}">${presets.map((p, i) => `<option value="${i}">${esc(t(p.name))}</option>`).join('')}</optgroup><optgroup label="${t('科学冒险预设 · 英文 / 日文')}">${(['en','ja'] as const).map(lang=>scienceCatalog.units.map(u=>`<option value="science:${lang}:${u.id}">${lang.toUpperCase()} · ${esc(u.title[uiLanguage])}</option>`).join('')).join('')}</optgroup></select></label><div class="form-grid"><label>${t("小说语言")}<select name="language"><option value="en">${t("English · 英文")}</option><option value="ja">${t("日本語 · 日文")}</option></select></label><label>${t("语言水平")}<select name="level">${levelOptions('en')}</select><small>${t("英文 CEFR / 日文 JLPT，仅作为难度目标")}</small></label></div><details class="science-customize"><summary>${t("自选知识主线与进阶")}</summary><div id="science-form-host">${scienceChooser(storyScience,'en')}</div></details></section><section class="creation-step"><h3>${t("2 · 加入你的故事想法")}</h3><label>${t("故事题材")}<select name="genre">${Object.entries(genreNames).map(([v, label]) => `<option value="${v}">${t(label)}</option>`).join('')}</select></label><label>${t("你想读怎样的故事？")}<textarea name="preferences" rows="3" maxlength="3000" placeholder="${t("例如：温暖的海边小镇、成年主角、轻悬疑。少用生僻词，不要幼稚化情节。")}"></textarea></label><p class="step-help">${t("可留空。人物、场景与情节以你的想法为主；切换预设不会清空这里。")}</p><details class="preference-rules"><summary>${t("设定冲突时如何处理？")}</summary><p>${t("语言、难度、题材和篇幅以上方选项为准。科学预设保留知识主线和真实科学；魔法可以存在，但要与现实规律区分。矛盾想法会在试读中说明如何调整。")}</p></details></section><details id="story-advanced"><summary>${t("篇幅与更多选项 · 可保持默认")}</summary><div class="form-grid"><label>${t("每章目标篇幅")}<select name="words">${lengthOptions('en')}</select></label><label>${t("故事总章数")}<input name="totalChapters" type="number" min="1" max="100" value="10" required><small>${t("1–100 章，有计划地走向结局")}</small></label></div><div class="preset-save"><input id="preset-name" maxlength="80" placeholder="${t("给这组预设起个名字（可选）")}" aria-label="${t("预设名称")}">${button('save-preset', t("保存预设"))}</div><div class="comparison-option">${button('comparison',t('同情节难度对照'))}<small>${t('选级前先试读一个短场景，按阅读感受选择小说难度。')}</small></div></details><section class="creation-step creation-finish"><h3>${t("3 · 先看试读，再加入书架")}</h3><p id="story-summary" class="story-summary" role="status"></p>${!settings.hasKey?`<p class="step-help">${t("第一次生成？先填写 Gemini Key，你的创作设定会保留。")}</p>${button('guide-settings',t('配置 Gemini'),'secondary')}`:''}<div class="generation-note">✧ ${t("先生成简介与短试读，满意后再创建作品。联网调用 Gemini，可能消耗 API 额度。")}</div><div class="modal-footer">${button('preview', icon('spark') + ` ${t("生成故事试读")}`, 'primary')}</div><p class="step-help">${t("提交后可关掉窗口继续阅读，进度和结果会留在消息盒子里。")}</p></section></form>`; }
function batchBody(){const b=current(),remaining=b.preset.totalChapters-b.chapters.length,count=Math.min(3,remaining);return `<p class="modal-subtitle">${t('一次备好接下来要读的章节。')}</p>${settings.apiGenerationAvailable===false?'':activeAI(settings)}${furiganaNote(b.preset.language)}<form id="batch-form"><label>${t('本次生成章数')}<input id="batch-count" name="count" type="number" min="1" max="${remaining}" value="${count}" required></label><div class="batch-choices">${[...new Set([3,5,10,remaining].filter(n=>n<=remaining))].map(n=>`<button type="button" class="secondary" aria-pressed="${n===count}" data-action="batch-count" data-count="${n}">${n===remaining?t('全部剩余章节'):t('{count} 章',{count:n})}</button>`).join('')}</div><p id="batch-summary" class="batch-summary">${t('第 {from}–{to} 章 · {count} 次 API 调用',{from:b.chapters.length+1,to:b.chapters.length+count,count})}</p><p class="muted">${t('章节会依次生成并保存，你可以继续阅读。失败或停止时，已完成的章节会保留。')}</p><details class="batch-billing"><summary>${t('费用与停止')}</summary><p>${t('每章调用一次当前模型，费用由你的 API 账户承担。停止后不再生成后续章节，已发出的请求仍可能计费。')}</p></details><div class="modal-footer">${button('close',t('取消'))}${button('start-batch',t('开始生成'),'primary')}</div></form>`;}
function updateBatchSummary(){const el=document.querySelector<HTMLInputElement>('#batch-count'),summary=document.querySelector('#batch-summary');if(!el||!summary||!current())return;const count=Number(el.value),b=current();document.querySelectorAll<HTMLElement>('[data-action=batch-count]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.count)===count)));summary.textContent=el.checkValidity()?t('第 {from}–{to} 章 · {count} 次 API 调用',{from:b.chapters.length+1,to:b.chapters.length+count,count}):t('请选择尚未生成的章节数量。');}
function poolBody(){const levels=poolLangFilter==='ja'?['N5','N4','N3','N2','N1']:poolLangFilter==='en'?['A2','B1','B2','C1']:['A2','B1','B2','C1','N5','N4','N3','N2','N1'];const shown=poolStories.filter(s=>(poolLangFilter==='all'||(s.preset.language||'en')===poolLangFilter)&&(poolLevelFilter==='all'||s.preset.level===poolLevelFilter));return `<p class="modal-subtitle">${t('无需 API Key，直接借阅开发者与读者分享的双语分级故事，或导入分享文件。')}</p><div class="pool-toolbar"><div class="pool-filters"><div class="batch-choices">${[['all',t('全部语言')],['en','English'],['ja','日本語']].map(([v,label])=>`<button type="button" class="secondary" aria-pressed="${poolLangFilter===v}" data-action="pool-lang" data-lang="${v}">${label}</button>`).join('')}</div><select id="pool-level-filter" aria-label="${t('语言水平')}"><option value="all" ${poolLevelFilter==='all'?'selected':''}>${t('全部等级')}</option>${levels.map(lv=>`<option value="${lv}" ${poolLevelFilter===lv?'selected':''}>${lv}</option>`).join('')}</select></div><div class="pool-sync-actions"><button type="button" class="secondary" data-action="pool-sync" ${poolSyncing?'disabled':''}>${icon('spark')} ${t(poolSyncing?'同步中…':'从 GitHub 同步最新')}</button><button type="button" class="secondary" data-action="pool-import">${t('导入分享文件 (.json / .zip)')}</button></div></div><p class="muted pool-status">${poolSyncedAt?t('上次同步：{time}',{time:new Date(poolSyncedAt).toLocaleString(uiLanguage,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}):t('内置精选与社区缓存')} · ${t('{count} 章',{count:shown.reduce((sum,s)=>sum+(s.chapterCount||s.chapters?.length||0),0)})}</p>${shown.length?`<div class="pool-grid">${shown.map(s=>{const existing=books.find(b=>b.poolId===s.poolId);const lang=s.preset.language||'en';return `<article class="pool-card"><div class="pool-card-top"><span class="tag">${esc(lang.toUpperCase())} · ${esc(s.preset.level)}</span><span class="tag">${esc(genreLabel(s.preset.genre))}</span><span class="tag">${t('{count} 章',{count:(s.chapterCount||s.chapters?.length||0)})}</span>${s.featured?`<span class="tag pool-featured-tag">✧ ${t('社区精选')}</span>`:''}</div><h3>${esc(s.title)}</h3><p class="pool-synopsis">${esc(s.synopsis)}</p><details class="pool-preview"><summary>${t('开篇试读')}</summary><div class="comparison-prose" lang="${lang}">${rubyText(s.sample||s.chapters?.[0]?.text.slice(0,320)||'',s.sampleReadings||s.chapters?.[0]?.readings)}</div></details><div class="pool-card-bottom"><small>${t('由 {author} 分享',{author:s.sharedBy||'Community Reader'})}</small>${existing?`<button type="button" class="secondary" data-action="open" data-id="${esc(existing.id)}">${t('已在书架 · 打开')}</button>`:`<button type="button" class="primary" data-action="pool-add" data-pool-id="${esc(s.poolId)}">${t('加入书架阅读')}</button>`}</div></article>`;}).join('')}</div>`:`<p class="empty-note">${t('还没有符合筛选条件的共享作品。')}</p>`}`;}
function sharePoolBody(){const b=books.find(x=>x.id===shareBookId)||current();if(!b)return '';return `<p class="modal-subtitle">${t('把你觉得不错的小说分享给没有 API Key 的读者。系统会自动剔除阅读进度、书签、难度反馈与本地任务记录，仅上传故事正文与分级设定。')}</p><div class="plan-settings"><h3>${esc(b.title)}</h3><p>${esc((b.preset.language||'en').toUpperCase())} · ${esc(b.preset.level)} · ${esc(genreLabel(b.preset.genre))} · ${t('{count} 章',{count:b.chapters.length})}</p></div><form id="share-pool-form"><label>${t('署名昵称（可选）')}<input name="sharedBy" maxlength="60" value="${esc(settings.poolNickname||'')}" placeholder="${t('例如：Jayson / 匿名读者')}"><small>${t('显示在共享书池卡片上，留空则显示为 Community Reader。')}</small></label><div class="share-pool-methods"><button type="button" class="primary full" data-action="pool-share-browser">${icon('share')} ${t('分享包投稿（推荐）')}</button><small>${t('保存 ZIP 分享包 → 在投稿页上传附件 → 提交。长篇也适用，收录结果会回复在投稿下。')}</small><button type="button" class="secondary full" data-action="pool-export">${icon('download')} ${t('导出分享文件 (.json)')}</button></div><details class="preference-rules"><summary>${t('客户端直传（开发者 / 高级选项）')}</summary><p>${t('仅适合短篇。长篇请使用分享包投稿；提交后仍需等待校验收录。')}</p><label>${t('GitHub Personal Access Token（可选）')}<input name="githubToken" type="password" autocomplete="off" value="${settings.hasGithubToken?KEY_MASK:''}" placeholder="${settings.hasGithubToken?t('已加密保存，输入以替换'):t('粘贴 ghp_ 或 github_pat_ 开头的 Token')}"></label><label class="checkbox"><input type="checkbox" name="clearGithubToken">${t('移除已保存的 GitHub Token')}</label><button type="button" class="secondary full" data-action="pool-share-issue">${icon('spark')} ${t('客户端直传至 GitHub 书池')}</button></details></form>`;}
function renderModal() { const host = document.querySelector('#modal-host')!; if (!modal) {
    host.innerHTML = '';
    return;
} let html = '';if(modal==='pool')html=modalShell(t('共享书池'),poolBody(),true);if(modal==='share-pool')html=modalShell(t('分享作品到公共书池'),sharePoolBody());if(modal==='batch')html=modalShell(t('连续生成章节'),batchBody());if(modal==='science-notebook'&&current()?.preset.science){const s=current().preset.science!;html=modalShell(t('科学笔记与读写联动'),`${sciencePanel(s)}<p class="generation-note">${t('围绕同一学科知识开展说明或证据分析，不会自动生成答案。')}</p><div class="button-row">${button('science-write-story',t('写一篇概念解释'))}${button('science-write-evidence',t('写一份证据分析'))}${scienceCatalog.units.some(u=>u.domain===s.domain&&u.order===s.order+1)?button('science-next',t('为下一知识单元创作故事')):''}</div>`);} if (modal === 'new')
    html = modalShell(t("开始一个新故事"), presetForm()); if (modal === 'plan')
    html = modalShell(t("你的故事，初见"), `<div class="preview-badge">${esc(plan.preset.level)} · ${esc(genreLabel(plan.preset.genre))} · ${t('{count} 章', { count: plan.preset.totalChapters })}</div>${Array.isArray(plan.preferenceNotes)&&plan.preferenceNotes.length?`<details class="plan-settings"><summary>${t('看看设定说明')}</summary><ul>${plan.preferenceNotes.map((note:string)=>`<li>${esc(note)}</li>`).join('')}</ul></details>`:''}<h3 class="plan-title">${rubyText(plan.title,plan.sampleReadings)}</h3><p class="plan-synopsis">${rubyText(plan.synopsis,plan.sampleReadings)}</p>${plan.preset.language==='ja'&&missingReadings([plan.title,plan.synopsis,plan.sample],plan.sampleReadings)?`<p class="generation-note">${t('日语注音尚未完整，正文已保留；可在阅读器中继续补全。')}</p>`:''}<div class="preview-text" lang="${plan.preset.language||'en'}">${rubyText(plan.sample,plan.sampleReadings).replace(/\n/g, '<br>')}</div><p class="muted">${t(plan.sampleDifficulty?.warnings.length?'本地难度检查有提示，建议在创建前查看。':'可先查看本地难度检查，再决定是否创建作品。')}</p><details><summary>${t("查看章节大纲")}</summary><ol>${plan.outline.map((x: string) => `<li>${esc(x)}</li>`).join('')}</ol></details><div class="modal-footer">${button('preview-difficulty',t('查看难度检查'))}${button('revise-request',t('修改要求，重新试读'))}${button('create', t("创建并加入书架"), 'primary')}</div><p class="step-help preview-revision-help">${t('想换个方向？返回修改最初的创作要求，再生成新的试读与大纲。')}</p>`); if (modal === 'settings')
    html = modalShell(t("系统设置"), `<fieldset class="system-theme"><legend>${t("界面主题")}</legend><p class="step-help">${t("应用于整个书房，点击即生效并自动保存。")}</p><div class="theme-options">${appearance.themes.map(theme => `<label class="theme-swatch" style="background:${theme.bg};color:${theme.ink};border-color:${theme.border}"><span class="theme-dots" aria-hidden="true"><i style="background:${theme.bg};border-color:${theme.border}"></i><i style="background:${theme.bg2||theme.soft};border-color:${theme.border}"></i><i style="background:${theme.accent}"></i><i style="background:${theme.pop||theme.accent}"></i></span><input type="radio" name="theme" value="${theme.id}" ${reader.theme === theme.id ? 'checked' : ''}><span>${t(theme.name)}</span></label>`).join('')}</div></fieldset><form id="settings-form"><label>${t("界面语言")}<select name="uiLanguage">${[['zh', '简体中文'], ['ja', '日本語'], ['en', 'English']].map(([v, label]) => `<option value="${v}" ${settings.uiLanguage === v ? 'selected' : ''}>${label}</option>`).join('')}</select><small>${t("界面语言与小说语言互相独立。")}</small></label>${settings.apiGenerationAvailable===false?`<p class="generation-note">${t("网页预览不提供 AI 生成与评审，请使用 Mac 或 Android 客户端。")}</p>${settings.hasKey?`<label class="checkbox"><input type="checkbox" name="clearKey">${t("清理本浏览器中旧版保存的 API Key")}</label>`:''}`:aiConfig.html(settings)}<div class="modal-footer">${button('save-settings', t("保存设置"), 'primary')}</div></form><div class="settings-divider"></div><h3>${t("备份与迁移")}</h3><p class="muted">${t("备份作品、写作草稿、评审历史、书签、进度与预设，不包含 API Key。导入时保留同 ID 的现有内容，并恢复备份预设。")}</p><div class="button-row">${button('backup', icon('download') + ` ${t("导出备份")}`)}${button('restore', t("导入备份"))}${button('demo', t("打开离线示例"))}</div>`); if (modal === 'appearance')
    html = modalShell(t("舒服地读下去"), `<form id="reader-form"><div class="form-grid"><label>${t("字体")}<select name="font">${appearance.fonts.map(font => `<option value="${font.id}" ${reader.font === font.id ? 'selected' : ''}>${t(font.name)}</option>`).join('')}</select><small>${t("使用本地字体，缺失时自动回退。")}</small></label><label>${t("阅读模式")}<select name="mode"><option value="scroll" ${reader.mode === 'scroll' ? 'selected' : ''}>${t("连续滚动")}</option><option value="pages" ${reader.mode === 'pages' ? 'selected' : ''}>${t("左右分页")}</option></select></label></div><label>${t('翻页特效')}<select name="effect">${[['none','无特效'],['cube-in','Cube (inward) · 内凹立方体'],['cube-out','Cube (outward) · 外凸立方体'],['paper','Paper · 右下角卷页'],['flip','Flip · 卡片翻转'],['bounce','Bounce · 弹跳回弹'],['fade','Fade · 淡入淡出'],['carousel','Carousel · 旋转木马'],['slide','Slide · 水平滑动']].map(([value,label])=>`<option value="${value}" ${(reader.effect||'none')===value?'selected':''}>${t(label)}</option>`).join('')}</select><small>${t('分页模式下，触屏左右滑动、触控板双指横滑、点按钮或按方向键都会使用所选动效翻页；按住拖动可选取文字复制。系统开启减少动态效果时仍可翻页，但不再播放动效。')}</small></label><label>${t("字号")} <output id="size-label">${reader.size}px</output><input type="range" name="size" min="14" max="32" step="1" value="${reader.size}"></label><label>${t("行距")} <output id="line-label">${reader.line}</output><input type="range" name="line" min="1.3" max="2.4" step="0.05" value="${reader.line}"></label><label>${t("正文宽度")} <output id="width-label">${reader.width}px</output><input type="range" name="width" min="480" max="1000" step="20" value="${reader.width}"></label><label class="checkbox"><input type="checkbox" name="showReadings" ${reader.showReadings!==false?'checked':''}>${t("显示日文注音")}</label><small>${t("注音只在提供读音的新内容中显示，由模型生成，可能有误。")}</small><p class="muted">${t("设置实时生效并自动保存。← / → 或 Page Up / Page Down 翻页。")}</p></form>`); if(modal==='difficulty'&&difficultyData)html=modalShell(t('难度检查与阅读反馈'),`${difficultyBody(difficultyData.report)}${difficultyContext==='chapter'?`<div class="feedback-panel"><h3>${t('这一章读起来怎么样？')}</h3><div class="button-row">${[['hard','太难'],['right','刚好'],['easy','太简单']].map(([rating,label])=>`<button data-action="feedback" data-rating="${rating}" class="secondary ${difficultyData!.feedback===rating?'chosen':''}" aria-pressed="${difficultyData!.feedback===rating}">${t(label)}</button>`).join('')}</div><p>${calibrationLabel(difficultyData.adjustment)}</p><small>${t('仅影响本书后续生成；最近 8 章的反馈参与校准，同一章重复选择会替换原反馈。不会自动生成或改写已有章节。')}</small></div>`:difficultyContext==='preview'?button('back-plan',t('返回试读')):''}`);if(modal==='comparison')html=modalShell(t('同情节难度对照'),comparisonBody(),true);if(modal==='delete'){const book=books.find(b=>b.id===pendingDelete);if(book)html=modalShell(t('删除这部作品？'),`<h3 class="delete-title">${esc(book.title)}</h3><p class="modal-subtitle">${t('作品及其章节、书签和进度将移入回收站，可随时恢复。')}</p><div class="modal-footer">${button('close',t('取消'))}${button('confirm-delete',t('移入回收站'),'danger')}</div>`);}if(modal==='trash')html=modalShell(t('回收站'),`<p class="modal-subtitle">${t('这里的作品不会显示在书架中，恢复时会保留章节和阅读进度。')}</p>${trashedBooks.length?`<div class="trash-list">${trashedBooks.map(book=>`<div class="trash-item"><div><h3>${esc(book.title)}</h3><p class="muted">${t('{count} 章',{count:book.chapters.length})} · ${new Date(book.deletedAt).toLocaleDateString()}</p></div><button class="secondary" data-action="recover" data-id="${esc(book.id)}">${t('恢复到书架')}</button></div>`).join('')}</div>`:`<p class="empty-note">${t('回收站是空的。')}</p>`}`);if (modal === 'export')
    html = modalShell(t("带上你的故事"), `<p class="modal-subtitle">${t('导出已归档的 {count} 个章节，可在其他阅读器打开。', { count: current().chapters.length })}</p><div class="button-row">${button('export-txt', t("导出 TXT"))}${button('export-epub', t("导出 EPUB"), 'primary')}</div><div class="pdf-export-options"><p>${t('全文、高光与编号备注，适合打印和连续阅读。')}</p>${button('export-reading-pdf',t('导出阅读 PDF'),'primary')}<p>${t('汇总高光、词汇、句子和个人笔记，适合复习。')}</p>${button('export-notebook-pdf',t('导出笔记 PDF'),'secondary')}<label class="note-inline"><input type="checkbox" id="pdf-readings" checked>${t('包含日语振假名')}</label><small>${t('页码随窗口与排版变化；PDF 将重新分页。')}</small></div>`); host.innerHTML = html;if(modal==='new')refreshStoryGuide(); const first = host.querySelector<HTMLElement>('input,select,button'); first?.focus(); }
function showModal(name: string) { if(name==='new')storyScience=draftPreset?.science||null;if(name==='settings')aiConfig.reset(settings);if(name==='share-pool')githubTokenDirty=false;modal = name; renderModal(); if (name === 'new' && draftPreset) {
    const f = document.querySelector<HTMLFormElement>('#story-form')!;
    fillPreset(draftPreset);
} }
function formPreset() { const f = document.querySelector<HTMLFormElement>('#story-form')!; const d = new FormData(f); return { language: String(d.get('language')) as 'en' | 'ja', level: String(d.get('level')), genre: String(d.get('genre')), words: Number(d.get('words')), totalChapters: Number(d.get('totalChapters')), preferences: String(d.get('preferences')),...(storyScience?{science:storyScience}:{}) }; }
async function action(a: string, target: HTMLElement) {
    if(a==='import-story'){if(storyImporting)return;document.querySelector<HTMLInputElement>('#story-import-file')?.click();return;}
    a=({'guide-demo':'demo','guide-new':'new','guide-writing':'writing','guide-settings':'settings'} as Record<string,string>)[a]||a;
    if(a==='focus-panel'){const panel=target.dataset.panel as FocusPanel;if(!['reader','editor','review'].includes(panel))return;if(panels.active!==panel&&inboxOpen){inboxOpen=false;renderInbox();}panels.toggle(panel);return;}
    if(a==='writer-locate'&&panels.active==='review')panels.toggle('editor');
    if(modal==='new'&&document.querySelector('#story-form'))draftPreset=formPreset();
    if(await writer.action(a,target))return;
    if(view==='writing')await writer.flush();
    switch (a) {
        case 'science-source':await api('science-source',{id:target.dataset.id});break;
        case 'science-next':{const b=current(),s=b.preset.science;if(!s)break;const next=scienceCatalog.units.find(u=>u.domain===s.domain&&u.order===s.order+1);if(next){draftPreset={...b.preset,science:getScience(next.id,s.language)!};showModal('new');}break;}
        case 'science-notebook':showModal('science-notebook');break;
        case 'science-write-story':case 'science-write-evidence':{const s=current().preset.science;if(!s)break;await flushProgress();const fresh=await api('writing-new',{title:scienceSubjectTitle(s),language:s.language,text:'',goal:'',topicId:s.language+'-science-'+s.id+'-'+(a==='science-write-story'?'concept':'analysis')});await writer.open(fresh.id);view='writing';modal='';render();break;}
        case 'writing':await flushProgress();await writer.open();view='writing';modal='';render();break;
        case 'revise-request':
            draftPreset=structuredClone(plan.preset);showModal('new');break;
        case 'new':
            showModal('new');
            break;
        case 'close':
            modal = '';
            renderModal();
            break;
        case 'library':
            cancelTurn();
            await flushProgress();
            view = 'library';
            modal = '';
            render();
            break;
        case 'filter':
            filter = target.dataset.filter!;
            render();
            break;
        case 'open':
            await openBook(target.dataset.id!);
            break;
        case 'delete':pendingDelete=target.dataset.id!;showModal('delete');break;
        case 'confirm-delete':{if(!pendingDelete)break;await savePending;const id=pendingDelete;books=await api('delete-book',{id});if(selected===id){clearTimeout(progressTimer);selected=null;chapter=0;fraction=0;}pendingDelete=null;modal='';view='library';render();toast(t('作品已移入回收站，可在那里恢复。'));break;}
        case 'trash':trashedBooks=await api('trash');showModal('trash');break;
        case 'recover':books=await api('recover-book',{id:target.dataset.id});trashedBooks=await api('trash');render();toast(t('作品已恢复到书架。'));break;
        case 'settings':
            showModal('settings');
            break;
        case 'appearance':
            cancelTurn();showModal('appearance');
            break;
        case 'preview-difficulty':difficultyContext='preview';difficultyData={report:plan.sampleDifficulty,feedback:null,adjustment:0};showModal('difficulty');break;
        case 'back-plan':showModal('plan');break;
        case 'difficulty':{const b=current(),c=b.chapters[chapter];if(!c){difficultyContext='saved-preview';difficultyData=await api('difficulty',{id:b.id,chapterId:'sample'});showModal('difficulty');break;}difficultyContext='chapter';difficultyData=await api('difficulty',{id:b.id,chapterId:c.id});showModal('difficulty');break;}
        case 'feedback':{const b=current(),c=b.chapters[chapter];updateBook(await api('feedback',{id:b.id,chapterId:c.id,rating:target.dataset.rating}));difficultyData=await api('difficulty',{id:b.id,chapterId:c.id});showModal('difficulty');toast(t('反馈已保存，下次生成将采用校准后的规则。'));break;}
        case 'comparison':{draftPreset=formPreset();compareLevels=[];comparison=await api('comparison');if(comparison?.language===(draftPreset.language||'en'))compareScene=comparison.scene;showModal('comparison');break;}
        case 'run-comparison':{const f=document.querySelector<HTMLFormElement>('#comparison-form')!;if(!f.reportValidity())break;const d=new FormData(f);compareScene=String(d.get('scene'));compareLevels=[String(d.get('levelA')),String(d.get('levelB'))];if(compareLevels[0]===compareLevels[1]){toast(t('请选择两个不同等级。'));break;}await api('compare',{preset:draftPreset,scene:compareScene,levels:compareLevels});await submitted();break;}
        case 'notebook':notebook.open();break;
        case 'export-reading-pdf':case 'export-notebook-pdf':{await flushProgress();await notebook.exportPDF(a==='export-reading-pdf'?'book':'notebook',document.querySelector<HTMLInputElement>('#pdf-readings')?.checked!==false);break;}
        case 'export':
            showModal('export');
            break;
        case 'demo': {
            const b = await api<Book>('demo');
            updateBook(b);
            modal = '';
            await openBook(b.id);
            break;
        }
        case 'chapter':
            cancelTurn();
            await changeChapter(Number(target.dataset.chapter));
            break;
        case 'prev':
            await page(-1);
            break;
        case 'next':
            await page(1);
            break;
        case 'remove-bookmark': {
            clearTimeout(reanchorTimer);
            await flushProgress();
            updateBook(await api('remove-bookmarks',{id:selected,ids:[target.dataset.mark]}));
            await refreshLibrary();relocateBookmarks();syncBookmarkButton();
            toast(t('已取消书签'));break;
        }
        case 'bookmark': {
            if (!current().chapters.length) {
                toast(t("生成完整章节后可添加书签。"));
                break;
            }
            const markedIds=bookmarksAtCurrentPlace(current()).map(mark=>mark.id);
            clearTimeout(reanchorTimer);
            await flushProgress();
            const scroller=document.querySelector<HTMLElement>('#reader-scroll');
            const anchor=scroller?captureTextAnchor(scroller):null;
            updateBook(markedIds.length?await api('remove-bookmarks',{id:selected,ids:markedIds}):await api('bookmark', { id: selected, progress: { chapter, fraction, ...(anchor??{}) } }));
            await refreshLibrary();
            relocateBookmarks();
            syncBookmarkButton();
            toast(t(markedIds.length?'已取消书签':'已添加书签'));
            break;
        }
        case 'goto-mark': { cancelTurn();
            const mark = current().bookmarks.find(x => x.id === target.dataset.mark)!;
            const textAnchor=hasAnchor(mark)?{paragraph:mark.paragraph,index:mark.index}:null;
            if(mark.chapter===chapter&&textAnchor){const el=document.querySelector<HTMLElement>('#reader-scroll');const range=el&&anchorRange(el,textAnchor);if(el&&range){restoring=true;restoreAnchor(el,range,reader.mode);snapPage(el);const {extent,offset}=metrics();fraction=clampedFraction(offset,extent);showProgress();queueProgress();requestAnimationFrame(()=>{restoring=false;});break;}}
            await changeChapter(mark.chapter, mark.fraction, textAnchor);
            break;
        }
        case 'save-preset': {
            const name = document.querySelector<HTMLInputElement>('#preset-name')!.value.trim();
            if (!name) {
                toast(t("请给预设起个名字。"));
                break;
            }
            const preset = formPreset();
            const next = [...settings.presets.filter(x => x.name !== name), { name, preset }];
            settings.presets = await api('save-presets', next);
            const picker=document.querySelector<HTMLSelectElement>('#preset-picker')!;picker.querySelector('optgroup')!.replaceChildren(...settings.presets.map((item,index)=>new Option(t(item.name),String(index))));picker.value=String(settings.presets.findIndex(item=>item.name===name));
            toast(t("预设已保存"));
            break;
        }
        case 'preview': {
            const form = document.querySelector<HTMLFormElement>('#story-form')!;
            if(!form.checkValidity())form.querySelector<HTMLDetailsElement>('#story-advanced')!.open=true;
            if (!form.reportValidity())
                break;
            const preset = formPreset();
            draftPreset = preset;
            await api('preview',preset);await submitted();
            break;
        }
        case 'create': {
            const b = await api<Book>('create',{jobId:previewJobId});
            updateBook(b);
            plan = null;
            modal = '';
            await openBook(b.id);
            toast(t("作品已创建，点击「生成下一章」开始连载。"));
            break;
        }
        case 'repair-readings':await api('repair-readings',{id:selected,chapterId:target.dataset.chapterId});await submitted();break;
        case 'generate':await api('generate',{id:selected});await submitted();break;
        case 'batch-options':showModal('batch');break;
        case 'batch-count':{const input=document.querySelector<HTMLInputElement>('#batch-count')!;input.value=target.dataset.count!;updateBatchSummary();break;}
        case 'start-batch':{const f=document.querySelector<HTMLFormElement>('#batch-form')!;if(!f.reportValidity())break;await api('generate-batch',{id:selected,count:Number(new FormData(f).get('count'))});await submitted();break;}
        case 'inbox':inboxOpen=target.closest('.generation-controls')?true:!inboxOpen;renderInbox();break;
        case 'close-inbox':inboxOpen=false;renderInbox();break;
        case 'read-jobs':jobs=await api('jobs-read',{items:jobs.map(j=>({id:j.id,revision:j.revision}))});renderInbox();break;
        case 'cancel-job':jobs=await api('cancel',{id:target.dataset.id});renderInbox();break;
        case 'retry-job':await api('retry-job',{id:target.dataset.id});await submitted();break;
        case 'view-job':{
          const job=await api('job',{id:target.dataset.id});inboxOpen=false;jobs=await api('jobs-read',{items:[{id:job.id,revision:job.revision}]});renderInbox();
          if(job.type==='pool-share'){await api('pool-share-page',{id:job.id});}
          else if(job.type==='review'){await flushProgress();await writer.openReview(job.result.draftId,job.result.reviewId);view='writing';if(panels.active)panels.active='review';modal='';render();}
          else if(job.type==='preview'){previewJobId=job.id;plan={...job.result.plan,preset:job.result.preset};draftPreset=job.result.preset;showModal('plan');}
          else if(job.type==='compare'){comparison=job.result.comparison;draftPreset=job.result.preset;compareScene=comparison!.scene;compareLevels=comparison!.variants.map(v=>v.level);showModal('comparison');}
          else{await refreshLibrary();const b=books.find(b=>b.id===job.result.bookId);if(!b){toast(t('作品已在回收站，请先恢复。'));break;}await openBook(b.id);const index=b.chapters.findIndex(c=>c.id===job.result.chapterId);if(index>=0)await changeChapter(index);}
          break;
        }
        case 'reset-ai-model':{const input=document.querySelector<HTMLInputElement>('#settings-form [name=model]');if(input){input.value=aiConfig.defaultModel();aiConfig.edited();}break;}
        case 'test-connection':{
            if(aiConfig.testing)break;
            const f=document.querySelector<HTMLFormElement>('#settings-form')!;
            if(!f.reportValidity())break;
            const payload=aiConfig.payload(f),revision=aiConfig.revision;
            const status=f.querySelector<HTMLElement>('#ai-test-status')!;
            aiConfig.testing=true;target.setAttribute('disabled','');target.textContent=t('正在测试连接…');status.textContent=t('正在验证当前模型的 JSON 输出…');
            try{await api('test-connection',payload);if(f.isConnected&&revision===aiConfig.revision){status.textContent=t('连接与基础 JSON 输出测试成功。设置尚未因测试而保存。');status.dataset.state='success';}}
            catch(e){if(f.isConnected&&revision===aiConfig.revision){status.textContent=(e as Error).message;status.dataset.state='error';}}
            finally{aiConfig.testing=false;const button=document.querySelector('[data-action=test-connection]');if(button){button.removeAttribute('disabled');button.textContent=t('测试连接');}}
            break;
        }
        case 'save-settings': {
            const f = document.querySelector<HTMLFormElement>('#settings-form')!;
            if (!f.reportValidity())
                break;
            const d = new FormData(f);
            const config=settings.apiGenerationAvailable===false?{clearKey:d.has('clearKey')}:aiConfig.payload(f);
            settings = await api('save-settings', { uiLanguage: d.get('uiLanguage'), ...config });
            aiConfig.saved(settings);
            setLocale(settings.uiLanguage);
            modal = 'settings';
            render();
            toast(t("设置已保存"));
            break;
        }
        case 'backup':
            await flushProgress();
            if (await api('backup'))
                toast(t("备份已导出"));
            break;
        case 'restore': {
            const result = await api<Book[] | false>('restore');
            if (result) {
                books = result;
                settings = await api('settings');
                reader = { ...reader, ...settings.reader };
                aiConfig.reset(settings);
                setLocale(settings.uiLanguage);
                modal = '';
                view = 'library';
                render();
                toast(t("备份已导入"));
            }
            break;
        }
        case 'export-txt':
        case 'export-epub':
            await flushProgress();
            if (await api('export', { id: selected, format: a === 'export-txt' ? 'txt' : 'epub' }))
                toast(t("故事已导出"));
            break;
        case 'pool': {
            const res = await api<{ stories: PoolStory[]; syncedAt: string | null }>('pool-list');
            poolStories = res.stories;
            poolSyncedAt = res.syncedAt;
            showModal('pool');
            break;
        }
        case 'pool-lang': {
            poolLangFilter = (target.dataset.lang as 'all' | 'en' | 'ja') || 'all';
            poolLevelFilter = 'all';
            renderModal();
            break;
        }
        case 'pool-sync': {
            poolSyncing = true;
            renderModal();
            try {
                const res = await api<{ stories: PoolStory[]; syncedAt: string | null; warning?: string }>('pool-sync');
                poolStories = res.stories;
                poolSyncedAt = res.syncedAt;
                renderModal();
                toast(res.warning ? t(res.warning) : t('已同步 GitHub 公共书池，共 {count} 部作品可读。', { count: poolStories.length }));
            } finally {
                poolSyncing = false;
                if (modal === 'pool') renderModal();
            }
            break;
        }
        case 'pool-add': {
            target.setAttribute('disabled','');target.textContent=t('下载中…');
            let b:Book;try{b=await api<Book>('pool-add', { poolId: target.dataset.poolId });}finally{target.removeAttribute('disabled');if(modal==='pool')renderModal();}
            updateBook(b);
            if(modal==='pool'){modal='';await openBook(b.id);}
            toast(t('已从共享书池加入书架，可离线阅读。'));
            break;
        }
        case 'pool-import': {
            const res = await api<{ book: Book; stories: PoolStory[] } | false>('pool-import');
            if (res) {
                poolStories = res.stories;
                updateBook(res.book);
                modal = '';
                await openBook(res.book.id);
                toast(t('已从共享书池加入书架，可离线阅读。'));
            }
            break;
        }
        case 'share-pool': {
            shareBookId = target.dataset.id || selected || '';
            if (!shareBookId) break;
            showModal('share-pool');
            break;
        }
        case 'pool-share-browser': {
            const f = document.querySelector<HTMLFormElement>('#share-pool-form');
            const sharedBy = f ? String(new FormData(f).get('sharedBy') || '').trim() : '';
            const prepared = await api('pool-share-browser', { id: shareBookId || selected, sharedBy });
            if (!prepared) break;
            settings = await api('settings');
            modal = '';
            renderModal();
            toast(t('分享包已保存，请将 ZIP 上传至已打开的投稿页。'));
            break;
        }
        case 'pool-share-issue': {
            const f = document.querySelector<HTMLFormElement>('#share-pool-form');
            const d = f ? new FormData(f) : new FormData();
            const sharedBy = String(d.get('sharedBy') || '').trim();
            const rawToken = String(d.get('githubToken') || '').trim();
            await api('pool-share-issue', {
                id: shareBookId || selected,
                sharedBy,
                githubToken: githubTokenDirty && rawToken !== KEY_MASK ? rawToken : '',
                clearGithubToken: d.has('clearGithubToken')
            });
            settings = await api('settings');
            const res = await api<{ stories: PoolStory[]; syncedAt: string | null }>('pool-list');
            poolStories = res.stories;
            poolSyncedAt = res.syncedAt;
            modal = '';
            renderModal();
            toast(t('投稿已提交，收录结果会回复在 GitHub 投稿下。'));
            break;
        }
        case 'pool-export': {
            const f = document.querySelector<HTMLFormElement>('#share-pool-form');
            const sharedBy = f ? String(new FormData(f).get('sharedBy') || '').trim() : '';
            if (await api('pool-export', { id: shareBookId || selected, sharedBy })) {
                settings = await api('settings');
                toast(t('分享文件已导出，可发送给朋友或上传至社区。'));
            }
            break;
        }
    }
}
root.addEventListener('click', e => { const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]'); if (!target || target.hasAttribute('disabled'))
    return; e.preventDefault();if(!['prev','next'].includes(target.dataset.action!))cancelTurn(); action(target.dataset.action!, target).catch(e => toast(e.message)); });
root.addEventListener('submit', e => e.preventDefault());
root.addEventListener('focusin',e=>{const el=e.target as HTMLInputElement;if((el.name==='apiKey'||el.name==='githubToken')&&el.value===KEY_MASK)el.select();});
root.addEventListener('input', e => { const el = e.target as HTMLInputElement;if(el.id==='batch-count'){updateBatchSummary();return;}writer.input(el);if(el.closest('#story-form'))refreshStoryGuide();if(el.closest('#settings-form'))aiConfig.edited();if(el.name==='githubToken')githubTokenDirty=true; if (el.id === 'search') {
    search = el.value;
    const pos = el.selectionStart;
    render();
    const next = document.querySelector<HTMLInputElement>('#search');
    next?.focus();
    next?.setSelectionRange(pos, pos);
} if (el.closest('#reader-form'))
    changeAppearance(); });
root.addEventListener('change', e => { const el = e.target as HTMLInputElement;if(el.name==='provider'&&el.closest('#settings-form')){aiConfig.change(el.value as Provider,el.form!,settings);return;}if(el.id==='pool-level-filter'){poolLevelFilter=el.value;renderModal();return;}if(el.name==='clearGithubToken'){const tokenInput=el.form!.elements.namedItem('githubToken') as HTMLInputElement;tokenInput.disabled=el.checked;tokenInput.value=el.checked?'':settings.hasGithubToken?KEY_MASK:'';githubTokenDirty=false;return;}if(el.id==='story-import-file'){const file=el.files?.[0];el.value='';if(file)void importStoryFile(file);return;}if(el.id==='writing-review-picker'){void writer.pickReview(el.value);return;}if(el.id.startsWith('science-')&&el.closest('#story-form')){const f=document.querySelector<HTMLFormElement>('#story-form')!,lang=(f.elements.namedItem('language') as HTMLSelectElement).value as 'en'|'ja';if(el.id==='science-track'&&el.value==='free')storyScience=null;else if(el.id==='science-unit')storyScience=getScience(el.value,lang);else{const stage=document.querySelector<HTMLSelectElement>('#science-stage')?.value||'primary',domain=document.querySelector<HTMLSelectElement>('#science-domain')?.value||'physical';const unit=scienceCatalog.units.find(u=>u.stage===stage&&u.domain===domain)!;storyScience=getScience(unit.id,lang);}document.querySelector('#science-form-host')!.innerHTML=scienceChooser(storyScience,lang);refreshStoryGuide();return;}if(el.name==='theme'&&el.closest('.system-theme')){reader={...reader,theme:el.value};applyTheme();clearTimeout(readerTimer);readerTimer=setTimeout(()=>api('save-reader',reader).catch(e=>toast(e.message)),150);return;}if(el.name==='clearKey'){const key=el.form!.elements.namedItem('apiKey') as HTMLInputElement|null;if(key)key.disabled=el.checked;aiConfig.edited();} if (el.closest('#reader-form'))
    changeAppearance(); if (el.name === 'language' && el.closest('#story-form')) {
    const f = el.form!;
    (f.elements.namedItem('level') as HTMLSelectElement).innerHTML = levelOptions(el.value);
    (f.elements.namedItem('words') as HTMLSelectElement).innerHTML = lengthOptions(el.value);if(storyScience)storyScience={...storyScience,language:el.value as 'en'|'ja'};document.querySelector('#science-form-host')!.innerHTML=scienceChooser(storyScience,el.value as 'en'|'ja');
} if (el.id === 'preset-picker' && el.value !== '') {
    const parts=el.value.split(':');const lang=parts[1] as 'en'|'ja';const science=parts[0]==='science'?getScience(parts[2],lang):null;const preset:Preset=science?{language:lang,level:lang==='ja'?(({primary:'N4',middle:'N3',high:'N2'} as Record<string,string>)[science.stage]||'N3'):(({primary:'A2',middle:'B1',high:'B2'} as Record<string,string>)[science.stage]||'B1'),genre:['fantasy','mystery','adventure'][(science.order-1)%3],words:lang==='ja'?1600:1000,totalChapters:6,preferences:'',science}:settings.presets[Number(el.value)].preset;
    const f = document.querySelector<HTMLFormElement>('#story-form')!;
    const typed=(f.elements.namedItem('preferences') as HTMLTextAreaElement).value;
    fillPreset({...preset,preferences:typed.trim()?typed:preset.preferences});
    if(typed.trim())toast(t('已切换预设，你的故事想法已保留。'));
} if(el.closest('#story-form'))refreshStoryGuide(); });
function changeAppearance() { const f = document.querySelector<HTMLFormElement>('#reader-form'); if (!f)
    return; const d = new FormData(f); const scroller=document.querySelector<HTMLElement>('#reader-scroll');const anchor=scroller?captureAnchor(scroller):null;const previous=fraction;if(view==='reader'&&current()?.bookmarks.some(mark=>!hasAnchor(mark)))relocateBookmarks();cancelTurn();cancelAnimationFrame(restoreFrame);reader = { effect:String(d.get('effect')) as Reader['effect'],showReadings:d.has('showReadings'),theme: reader.theme, font: String(d.get('font')), mode: String(d.get('mode')), size: Number(d.get('size')), line: Number(d.get('line')), width: Number(d.get('width')) }; applyReader();if(scroller&&anchor){restoring=false;restoreAnchor(scroller,anchor,reader.mode);snapPage(scroller);const {extent,offset}=metrics();fraction=clampedFraction(offset,extent);showProgress();queueProgress();}else restorePosition(previous); clearTimeout(bookmarkTimer);bookmarkTimer=setTimeout(relocateBookmarks,80); for (const k of ['size', 'line', 'width'] as const) {
    const el = document.querySelector(`#${k}-label`);
    if (el)
        el.textContent = String(reader[k]) + (k === 'line' ? '' : 'px');
} clearTimeout(readerTimer); readerTimer = setTimeout(() => api('save-reader', reader).catch(e => toast(e.message)), 150); }
window.addEventListener('keydown', e => { if(view==='writing'&&!modal&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){e.preventDefault();void writer.flush().then(()=>toast(t('草稿已保存。'))).catch(error=>toast(error.message));return;} if (e.key === 'Escape') {
    if(modal){if(modal==='new')draftPreset=formPreset();modal = '';renderModal();}else if(inboxOpen){inboxOpen=false;renderInbox();}else if(panels.active){panels.toggle(panels.active);e.preventDefault();}
    return;
} if (modal) {
    if (e.key === 'Tab') {
        const nodes = Array.from(document.querySelectorAll<HTMLElement>('.modal button,.modal input,.modal select,.modal textarea,.modal summary')).filter(x => !x.hasAttribute('disabled')&&x.getClientRects().length>0);
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            last?.focus();
            e.preventDefault();
        }
        else if (!e.shiftKey && document.activeElement === last) {
            first?.focus();
            e.preventDefault();
        }
    }
    return;
} if (view !== 'reader' || (e.target as HTMLElement).matches('input,textarea,select,[contenteditable="true"]') || !!(e.target as HTMLElement).closest('.inbox'))
    return; if (!e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && ['ArrowRight', 'PageDown', 'ArrowLeft', 'PageUp'].includes(e.key)) {
    e.preventDefault();
    page(['ArrowRight', 'PageDown'].includes(e.key) ? 1 : -1).catch(e => toast(e.message));
} });

window.addEventListener('beforeunload', () => { void writer.flush(); void flushProgress(); if (readerTimer)
    void api('save-reader', reader); });
async function init() { try {
    [books, settings,jobs] = await Promise.all([api<Book[]>('library'), api<Settings>('settings'),api<Job[]>('jobs')]);
    window.leaflight?.onJobs?.(next=>{void receiveJobs(next).catch(e=>toast(e.message));});
    window.leaflight?.onFocusEnded?.(()=>{if(panels.active)panels.toggle(panels.active);});
    reader = { ...reader, ...settings.reader };
    setLocale(settings.uiLanguage);
    writer.tasks=jobs;
    render();
}
catch (e) {
    root.innerHTML = `<div class="startup-error"><h1>Leaflight</h1><p>${esc((e as Error).message)}</p><p>${t("请在项目目录运行")} <code>npm run dev</code>。</p></div>`;
} }
window.leaflight?.onClose?.(async () => { await notebook.flush();await writer.flush();await flushProgress(); clearTimeout(readerTimer); await api('save-reader', reader); });
void init();
