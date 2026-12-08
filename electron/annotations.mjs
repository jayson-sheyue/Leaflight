export const kinds = ['highlight', 'vocabulary', 'sentence', 'note'];
export const colors = ['yellow', 'green', 'blue', 'pink'];
export const paragraphs = text => text.split(/\n\s*\n/).filter(Boolean);
const invalid = () => { throw Error('笔记数据无效。'); };
const anchorOK = p => p && Number.isInteger(p.paragraph) && p.paragraph >= 0 && p.paragraph < 100000 && Number.isInteger(p.index) && p.index >= 0 && p.index < 200000;
export function offsetOf(text, anchor) {
 const parts = paragraphs(text);
 if (!anchorOK(anchor) || !parts[anchor.paragraph] || anchor.index > parts[anchor.paragraph].length) return -1;
 return parts.slice(0, anchor.paragraph).reduce((n, p) => n + p.length + 2, 0) + anchor.index;
}
export function anchorAt(text, offset) {
 const parts = paragraphs(text);
 for (let paragraph = 0; paragraph < parts.length; paragraph++) {
  if (offset <= parts[paragraph].length) return {paragraph, index: offset};
  offset -= parts[paragraph].length + 2;
 }
 return null;
}
export function resolveAnnotation(chapter, note) {
 if (!chapter || !note.quote || !note.start || !note.end) return null;
 const text = paragraphs(chapter.text).join('\n\n');
 let start = offsetOf(chapter.text, note.start), end = offsetOf(chapter.text, note.end);
 if (start >= 0 && end > start && text.slice(start, end) === note.quote) return {start: note.start, end: note.end, from: start, to: end};
 // Only recover an unambiguous quote. Never move a highlight to a similar sentence.
 const hits = []; let at = text.indexOf(note.quote);
 while (at !== -1 && hits.length < 1000) {hits.push(at); at = text.indexOf(note.quote, at + 1);}
 const contextual = hits.filter(i => (!note.prefix || text.slice(Math.max(0,i-note.prefix.length), i) === note.prefix) && (!note.suffix || text.slice(i+note.quote.length,i+note.quote.length+note.suffix.length) === note.suffix));
 const candidates = contextual.length ? contextual : hits;
 if (candidates.length !== 1) return null;
 start = candidates[0]; end = start + note.quote.length;
 const a = anchorAt(chapter.text, start), b = anchorAt(chapter.text, end);
 return a && b ? {start:a, end:b, from:start, to:end} : null;
}
export function validateAnnotations(value) {
 if (value === undefined) return [];
 if (!Array.isArray(value) || value.length > 5000) return invalid();
 const seen = new Set();
 return value.map(n => {
  if (!n || typeof n.id !== 'string' || !n.id || n.id.length > 200 || seen.has(n.id) || !kinds.includes(n.kind) || !colors.includes(n.color) || typeof n.quote !== 'string' || n.quote.length > 20000 || typeof n.comment !== 'string' || n.comment.length > 12000 || !Array.isArray(n.tags) || n.tags.length > 12 || !n.tags.every(x => typeof x === 'string' && x.length > 0 && x.length <= 40) || !Number.isSafeInteger(n.revision) || n.revision < 1 || n.revision > 1000000000 || ![n.createdAt,n.updatedAt].every(x => typeof x === 'string' && Number.isFinite(Date.parse(x))) || (n.chapterId !== undefined && (typeof n.chapterId !== 'string' || n.chapterId.length > 200))) return invalid();
  if (n.quote ? !n.chapterId || !anchorOK(n.start) || !anchorOK(n.end) : n.kind !== 'note' || n.start || n.end || !n.comment.trim()) return invalid();
  if ([n.prefix,n.suffix].some(x=>x!==undefined&&(typeof x!=='string'||x.length>80))) return invalid();
  seen.add(n.id);
  return {id:n.id,kind:n.kind,color:n.color,quote:n.quote,comment:n.comment,tags:[...new Set(n.tags)],revision:n.revision,createdAt:n.createdAt,updatedAt:n.updatedAt,...(n.chapterId?{chapterId:n.chapterId}:{}),...(n.quote?{start:{...n.start},end:{...n.end},prefix:n.prefix||'',suffix:n.suffix||''}:{})};
 });
}
export function saveAnnotation(book, input, id, now) {
 const notes = validateAnnotations(book.annotations), previous = input?.id && notes.find(n=>n.id===input.id);
 if (input?.id && (!previous || input.expectedRevision !== previous.revision)) throw Error('这条笔记已变化，请重新打开后编辑。');
 if (!previous && notes.length >= 5000) throw Error('本书笔记已达 5000 条上限。');
 const note = {...input,id:previous?.id||id,revision:(previous?.revision||0)+1,createdAt:previous?.createdAt||now,updatedAt:now};
 if (previous) {
  // Editing a comment cannot silently change its source anchor.
  if(previous.quote)for (const key of ['quote','chapterId','start','end','prefix','suffix']) note[key]=previous[key];
 }
 if (!previous && note.quote) {
  const chapter=book.chapters.find(c=>c.id===note.chapterId), text=chapter&&paragraphs(chapter.text).join('\n\n');
  const start=chapter?offsetOf(chapter.text,note.start):-1,end=chapter?offsetOf(chapter.text,note.end):-1;
  if (start<0 || end<=start || text.slice(start,end)!==note.quote) throw Error('原文位置已变化，请重新选择文字。');
  note.prefix=text.slice(Math.max(0,start-48),start);note.suffix=text.slice(end,end+48);
 } else if(note.chapterId && note.chapterId!==previous?.chapterId && !book.chapters.some(c=>c.id===note.chapterId)) return invalid();
 const clean=validateAnnotations([note])[0];
 return {...book,annotations:previous?notes.map(n=>n.id===clean.id?clean:n):[...notes,clean]};
}
export function deleteAnnotation(book,id,revision) {
 const notes=validateAnnotations(book.annotations),note=notes.find(n=>n.id===id);
 if (!note || note.revision!==revision) throw Error('这条笔记已变化，请重新打开后编辑。');
 return {...book,annotations:notes.filter(n=>n.id!==id)};
}
