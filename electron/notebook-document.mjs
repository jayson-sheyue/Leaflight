import {paragraphs,resolveAnnotation,validateAnnotations} from './annotations.mjs';
import copy from './notebook-copy.json' with {type:'json'};
import messages from './messages.json' with {type:'json'};
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kindNames={highlight:'高光',vocabulary:'词汇',sentence:'句子',note:'笔记'};
function translator(locale){return (key,p={})=>{const text=locale==='zh'?key:(copy[key]||messages[key])?.[locale]||key;return text.replace(/\{(\w+)\}/g,(m,k)=>p[k]??m);};}
function validateOptions(o){
 if(!o||!['book','notebook'].includes(o.mode)||!['zh','en','ja'].includes(o.locale)||typeof o.readings!=='boolean'||!['chapter','kind'].includes(o.group??'chapter')||(o.ids!==undefined&&(!Array.isArray(o.ids)||o.ids.length>5000||!o.ids.every(x=>typeof x==='string'&&x.length<=200))))throw Error('笔记数据无效。');
 return o;
}
function decorated(text,offset,intervals,readings,showReadings){
 function marks(s,at){const bounds=[0,s.length];for(const n of intervals){if(n.to>at&&n.from<at+s.length)bounds.push(Math.max(0,n.from-at),Math.min(s.length,n.to-at));}const points=[...new Set(bounds)].sort((a,b)=>a-b);return points.slice(0,-1).map((p,i)=>{const next=points[i+1],matches=intervals.filter(n=>n.from<at+next&&n.to>at+p),value=escape(s.slice(p,next));return matches.length?`<mark class="${matches.at(-1).note.color}">${value}</mark>`:value;}).join('');}
 const pairs=showReadings?(readings||[]).filter(r=>r&&typeof r.surface==='string'&&r.surface&&typeof r.reading==='string').sort((a,b)=>b.surface.length-a.surface.length):[];
 if(!pairs.length)return marks(text,offset);
 const bySurface=new Map(pairs.map(r=>[r.surface,r.reading]));const pattern=new RegExp([...bySurface.keys()].map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'gu');
 let result='',at=0;for(const m of text.matchAll(pattern)){result+=marks(text.slice(at,m.index),offset+at);result+=`<ruby>${marks(m[0],offset+m.index)}<rt>${escape(bySurface.get(m[0]))}</rt></ruby>`;at=m.index+m[0].length;}return result+marks(text.slice(at),offset+at);
}
function renderPDFHtml(book,options){
 const o=validateOptions(options),t=translator(o.locale),notes=validateAnnotations(book.annotations);
 if(o.mode==='book'&&!book.chapters.length)throw Error('请先生成或导入章节。');
 const ids=o.ids&&new Set(o.ids),selected=notes.filter(n=>!ids||ids.has(n.id));if(o.mode==='notebook'&&!selected.length)throw Error('没有可导出的笔记。');
 const title=t(o.mode==='book'?'阅读 PDF':'笔记 PDF');
 const location=n=>{const i=book.chapters.findIndex(c=>c.id===n.chapterId),a=resolveAnnotation(book.chapters[i],n);return n.chapterId?`${escape(book.chapters[i]?.title||t('原文'))}${a?' · '+escape(t('段落 {number}',{number:a.start.paragraph+1})):''}${n.quote&&!a?' · '+escape(t('当前位置无法匹配原文；笔记仍已保留。')):''}`:escape(t('整本书'));};
 function noteCard(n,number,quote=true){const c=book.chapters.find(c=>c.id===n.chapterId);return `<article class="note"><div class="note-meta">${number?`<b>[${number}]</b> `:''}${escape(t(kindNames[n.kind]))} · ${location(n)}</div>${quote&&n.quote?`<blockquote>${decorated(n.quote,0,[],c?.readings,o.readings)}</blockquote>`:''}${n.comment?`<p>${escape(n.comment)}</p>`:''}${n.tags.length?`<small>${n.tags.map(x=>'#'+escape(x)).join('　')}</small>`:''}</article>`;}
 let body='';
 if(o.mode==='book'){
  body=book.chapters.map((c,i)=>{
   const chapterNotes=notes.filter(n=>n.chapterId===c.id),intervals=chapterNotes.map((note,j)=>({note,number:j+1,...resolveAnnotation(c,note)})).filter(n=>Number.isInteger(n.from));let at=0;
   const prose=paragraphs(c.text).map(p=>{const from=at,to=at+p.length,refs=intervals.filter(n=>n.from<to&&n.to>from);const html=decorated(p,at,intervals,c.readings,o.readings);at=to+2;return `<p>${html}${refs.length?`<sup class="refs">${refs.map(n=>`<a href="#note-${escape(n.note.id)}">[${n.number}]</a>`).join(' ')}</sup>`:''}</p>`;}).join('');
   return `<section class="chapter"><div class="kicker">${escape(t('第 {number} 章',{number:i+1}))}</div><h2>${decorated(c.title,0,[],c.readings,o.readings)}</h2><div class="prose">${prose}</div>${chapterNotes.length?`<section class="chapter-notes"><h3>${escape(t('章末备注'))}</h3>${chapterNotes.map((n,j)=>`<div id="note-${escape(n.id)}">${noteCard(n,j+1)}</div>`).join('')}</section>`:''}</section>`;
  }).join('');
  const free=notes.filter(n=>!book.chapters.some(c=>c.id===n.chapterId));if(free.length)body+=`<section class="chapter"><h2>${escape(t('个人笔记'))}</h2>${free.map(n=>noteCard(n)).join('')}</section>`;
 }else{
  const groups=new Map();const ordered=[...selected].sort((a,b)=>book.chapters.findIndex(c=>c.id===a.chapterId)-book.chapters.findIndex(c=>c.id===b.chapterId)||(a.start?.paragraph??Infinity)-(b.start?.paragraph??Infinity)||(a.start?.index??0)-(b.start?.index??0)||a.createdAt.localeCompare(b.createdAt));
  for(const n of ordered){const key=o.group==='kind'?t(kindNames[n.kind]):book.chapters.find(c=>c.id===n.chapterId)?.title||t('整本书');groups.set(key,[...(groups.get(key)||[]),n]);}
  body=[...groups].map(([key,list])=>`<section class="chapter"><h2>${escape(key)}</h2>${list.map((n,i)=>noteCard(n,i+1)).join('')}</section>`).join('');
 }
 return `<!doctype html><html lang="${o.locale==='zh'?'zh-CN':o.locale}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src 'none'"><title>${escape(book.title)} · ${escape(title)}</title><style>
 @page{size:A4;margin:19mm 18mm 21mm}*{box-sizing:border-box}body{margin:0;color:#20221f;background:#fff;font:11pt/1.95 Georgia,'Songti SC','Hiragino Mincho ProN','SimSun','Yu Mincho','Noto Serif CJK JP',serif;overflow-wrap:anywhere}h1,h2,h3,.kicker,.note-meta,small{font-family:Arial,'Songti SC','Hiragino Mincho ProN','Microsoft YaHei','Noto Sans CJK JP',sans-serif}h1{font-size:28pt;line-height:1.5;margin:10mm 0 5mm}h2{font-size:20pt;line-height:1.7;margin:3mm 0 9mm;break-after:avoid}h3{font-size:13pt;break-after:avoid}.cover{border-bottom:1px solid #95958e;padding-bottom:12mm;margin-bottom:12mm}.kicker{font-size:9pt;color:#53584f;letter-spacing:1pt}.subtitle{color:#53584f;font-size:10pt}.chapter{break-before:page}.notebook .cover{padding-bottom:6mm;margin-bottom:8mm}.notebook .chapter{break-before:auto;margin-top:8mm}.notebook h2{font-size:16pt;margin-bottom:4mm}.prose p{white-space:pre-wrap;margin:0 0 6mm;orphans:3;widows:3}.chapter-notes{border-top:1px solid #b1b3aa;margin-top:12mm;padding-top:4mm}.note{padding:4mm 0;border-bottom:1px solid #ddd;break-inside:avoid}.note p{white-space:pre-wrap;margin:3mm 0}.note-meta{color:#4c534b;font-size:9pt;line-height:1.7}.note blockquote{margin:3mm 0;padding:2mm 4mm;border-left:2pt solid #8c8064;white-space:pre-wrap;font-size:10pt}.note small{color:#53584f;font-size:8pt}.refs{font-size:7pt;line-height:1;white-space:normal;margin-left:3pt}a{color:#263d32;text-decoration:none}mark{-webkit-print-color-adjust:exact;print-color-adjust:exact;padding:0;color:#20221f;box-decoration-break:clone;-webkit-box-decoration-break:clone}mark.yellow{background:#f6d979}mark.green{background:#b9d7ae}mark.blue{background:#bbd8ef}mark.pink{background:#edbfd0}ruby{ruby-align:center}rt{font-size:0.52em;line-height:1.2;color:#333}
 </style></head><body class="${o.mode}"><header class="cover"><div class="kicker">LEAFLIGHT · ${escape(title)}</div><h1>${escape(book.title)}</h1><div class="subtitle">${escape(t('个人阅读副本 · Leaflight'))}</div></header>${body}</body></html>`;
}

export {renderPDFHtml,validateOptions};
