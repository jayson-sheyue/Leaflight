import {Library,type Book,type Chapter} from './storage';
import {generationRequest,previewRequest,chapterRequest,storyFromResponse,planFromResponse,bookFromPlan,chapterFromResponse,validateDraft,type Draft,type Job,type Plan} from './generation';
import {requestForProvider,serviceError,type Provider} from './ai';
import {coverage,repairRequest,mergeResponse,cleanReadings,warning,type Document} from './furigana';
export type Transport={begin(id:string,config?:{provider:Provider;model:string}):boolean;send(session:string,id:string,model:string,body:string):void;cancel(id:string):void;end(id:string):void};
type Prepared={value:Plan|Book|(Chapter&{memory:string});docs:Document[]};
export class GenerationQueue{
 jobs:Job[]=[];
 private tail=Promise.resolve();private stopping=new Set<string>();private timer:ReturnType<typeof setTimeout>|undefined;
 private prepared=new Map<string,Prepared>();
 constructor(private db:Library,private transport:Transport,private changed:(jobs:Job[])=>void,private current?:()=>{provider:Provider;model:string}){}
 private serialize<T>(work:()=>Promise<T>){const result=this.tail.then(work);this.tail=result.then(()=>{},()=>{});return result;}
 async init(){
  this.jobs=(await this.db.meta<Job[]>('generation-jobs'))||[];
  for(const j of this.jobs)if(j.status==='running'||j.status==='interrupted'){
   if(j.kind==='chapters'&&j.target){const b=await this.db.get(j.bookId!);j.progress={completed:Math.max(0,Math.min(b?.chapters.length||0,j.target.end)-j.target.start),total:j.target.end-j.target.start};j.status=j.progress.completed===j.progress.total?'complete':'interrupted';}
   else j.status='interrupted';j.requestId=undefined;j.phase=undefined;
  }await this.persist();
 }
 private async persist(){await this.db.saveMeta('generation-jobs',this.jobs);this.changed(this.jobs);}
 private available(){if(this.jobs.some(j=>j.status==='running'))throw Error('一次只能进行一个生成任务。');}
 private async config(){return this.current?.()||{provider:'gemini' as Provider,model:(await this.db.meta<string>('gemini-model'))||'gemini-2.5-flash'};}
 start(d:Draft){return this.serialize(async()=>{this.available();const auth=this.current?.();const next={...d,...auth};validateDraft(next);const job:Job={id:crypto.randomUUID(),kind:d.mode==='serial'?'preview':'standalone',status:'running',created:new Date().toISOString(),draft:structuredClone(next)};await this.launch(job);return job;});}
 chapters(id:string,count:number,target?:{start:number;end:number}){return this.serialize(async()=>{
  this.available();const b=await this.db.get(id),start=target?.start??b?.chapters.length,end=target?.end??(start!+count);
  if(!b?.series||!Number.isInteger(start)||!Number.isInteger(end)||start!<0||start!>b.chapters.length||end!<=b.chapters.length||end!>b.series.totalChapters||end!-start!>100)throw Error('请选择尚未生成的章节数量。');
  const d:Draft={genre:b.series.genre,idea:b.series.idea,length:b.series.length,totalChapters:b.series.totalChapters,words:b.series.words,language:b.preset.language,level:b.preset.level,...await this.config(),mode:'serial'};validateDraft(d);
  const job:Job={id:crypto.randomUUID(),kind:'chapters',status:'running',created:new Date().toISOString(),draft:d,bookId:id,target:{start:start!,end:end!},progress:{completed:b.chapters.length-start!,total:end!-start!}};await this.launch(job);return job;
 });}
 repair(bookId:string,chapterId:string){return this.serialize(async()=>{
  this.available();const b=await this.db.get(bookId),c=b?.chapters.find(c=>c.id===chapterId);
  if(!c||b!.preset.language!=='ja')throw Error('只有日语章节需要补全注音。');
  const doc={id:c.id,texts:[c.title,c.text],readings:cleanReadings(c.readings)};
  if(!coverage(doc.texts,doc.readings).uncoveredKanji)throw Error('本章注音已完整。');
  const job:Job={id:crypto.randomUUID(),kind:'readings',status:'running',created:new Date().toISOString(),bookId,chapterId,draft:{language:'ja',level:b!.preset.level,genre:'readings',idea:'',length:'medium',...await this.config()}};
  this.prepared.set(job.id,{value:structuredClone(b!),docs:[doc]});await this.launch(job);return job;
 });}
 private async launch(job:Job){
  if(!this.transport.begin(job.id,{provider:job.draft.provider||'gemini',model:job.draft.model})){this.prepared.delete(job.id);throw Error('请先在 AI 设置中保存当前服务的 API Key。');}
  this.jobs=[job,...this.jobs].slice(0,50);
  try{await this.persist();if(job.kind==='readings')await this.sendRepair(job);else await this.send(job);}
  catch(e){this.transport.end(job.id);this.prepared.delete(job.id);job.status='failed';job.error=e instanceof Error?e.message:'生成失败';await this.persist();throw e;}
 }
 private async dispatch(job:Job,body:string,repair=false){
  job.requestId=crypto.randomUUID();job.phase=repair?'readings':undefined;await this.persist();if(this.stopping.has(job.id))return;
  const requestId=job.requestId;
  this.timer=setTimeout(()=>{this.transport.cancel(requestId);void this.finish(requestId,'timeout','');},repair?60000:180000);
  this.transport.send(job.id,requestId,job.draft.model,requestForProvider(body,job.draft.provider||'gemini',job.draft.model));
 }
 private async send(job:Job){
  if(job.status!=='running'||this.stopping.has(job.id))return;
  const b=job.kind==='chapters'?await this.db.get(job.bookId!):null;
  if(job.kind==='chapters'&&(!b?.series||b.chapters.length>=job.target!.end))throw Error('章节已变化，请重新选择。');
  job.requestChapter=b?.chapters.length;
  await this.dispatch(job,job.kind==='chapters'?chapterRequest(b!):job.kind==='preview'?previewRequest(job.draft):generationRequest(job.draft));
 }
 private sendRepair(job:Job){return this.dispatch(job,repairRequest(this.prepared.get(job.id)!.docs),true);}
 private prepare(job:Job,response:string):Prepared{
  if(job.kind==='preview'){const value=planFromResponse(response,job.draft);return {value,docs:[{id:'sample',texts:[value.title,value.synopsis,value.sample],readings:value.sampleReadings}]};}
  if(job.kind==='chapters'){const value=chapterFromResponse(response,job.draft.provider);return {value,docs:[{id:'chapter',texts:[value.title,value.text],readings:value.readings||[]}]};}
  const value=storyFromResponse(response,job.draft),c=value.chapters[0];return {value,docs:[{id:c.id,texts:[c.title,c.text],readings:c.readings||[]}]};
 }
 private applyReadings(job:Job,p:Prepared){
  if(job.kind==='preview')(p.value as Plan).sampleReadings=p.docs[0].readings;
  else if(job.kind==='chapters')(p.value as Chapter).readings=p.docs[0].readings;
  else if(job.kind!=='readings')(p.value as Book).chapters[0].readings=p.docs[0].readings;
 }
 finish(requestId:string,status:string,response:string){return this.serialize(async()=>{
  const job=this.jobs.find(j=>j.requestId===requestId&&j.status==='running');if(!job)return;clearTimeout(this.timer);if(this.stopping.has(job.id))return;
  try{
   let p:Prepared;
   if(job.phase==='readings'){
    p=this.prepared.get(job.id)!;
    try{if(status!=='ok')throw Error('repair');p.docs=mergeResponse(p.docs,response,job.draft.provider||'gemini');}catch{ /* Keep the original prose and valid original readings; no automatic retry. */ }
    if(p.docs.some(d=>coverage(d.texts,d.readings).uncoveredKanji))job.warning=warning;
    this.applyReadings(job,p);this.prepared.delete(job.id);job.phase=undefined;
   }else{
    if(status!=='ok')throw Error(serviceError(status));
    p=this.prepare(job,response);
    if(job.draft.language==='ja'&&p.docs.some(d=>coverage(d.texts,d.readings).uncoveredKanji)){
     this.prepared.set(job.id,p);await this.sendRepair(job);return;
    }
   }
   await this.archive(job,p,requestId);
  }catch(e){job.status='failed';job.phase=undefined;job.error=status!=='ok'?serviceError(status):e instanceof Error&&e.message==='章节已变化，请重新选择。'?e.message:'生成结果不完整，请重试；请求可能已产生费用。';await this.persist();}
  finally{if(this.jobs.find(j=>j.id===job.id)?.status!=='running'){this.prepared.delete(job.id);this.transport.end(job.id);}}
 });}
 private async archive(job:Job,p:Prepared,requestId:string){
  if(job.kind==='preview'){job.plan=p.value as Plan;job.status='complete';await this.persist();}
  else if(job.kind==='readings'){
   const old=p.value as Book,c=old.chapters.find(c=>c.id===job.chapterId)!;job.status='complete';
   try{await this.db.repairReadings(old.id,c,p.docs[0].readings,this.jobs);}catch(e){job.status='running';throw e;}this.changed(this.jobs);
  }else if(job.kind==='chapters'){
   const b=await this.db.get(job.bookId!);if(!b?.series||!job.target||b.chapters.length!==job.requestChapter)throw Error('章节已变化，请重新选择。');
   const c={...(p.value as Chapter&{memory:string}),generationId:requestId};job.progress={completed:b.chapters.length+1-job.target.start,total:job.target.end-job.target.start};
   const complete=b.chapters.length+1>=job.target.end;if(complete)job.status='complete';
   try{await this.db.archiveChapter(b.id,b.chapters.length,c,this.jobs);}catch(e){job.progress={completed:b.chapters.length-job.target.start,total:job.target.end-job.target.start};job.status='running';throw e;}this.changed(this.jobs);
   if(!complete&&!this.stopping.has(job.id))await this.send(job);
  }else{
   const result=p.value as Book,next={...job,status:'complete' as const,bookId:result.id},jobs=this.jobs.map(j=>j.id===job.id?next:j);await this.db.finishGeneration(result,jobs);this.jobs=jobs;this.changed(this.jobs);
  }
 }
 stop(id:string){this.stopping.add(id);const job=this.jobs.find(j=>j.id===id);if(job?.requestId)this.transport.cancel(job.requestId);return this.serialize(async()=>{const j=this.jobs.find(j=>j.id===id);if(j?.status==='running'){clearTimeout(this.timer);j.status='cancelled';j.phase=undefined;this.prepared.delete(id);this.transport.end(id);await this.persist();}this.stopping.delete(id);});}
 retry(id:string){const job=this.jobs.find(j=>j.id===id);if(!job||!['failed','interrupted','cancelled'].includes(job.status))return Promise.reject(Error('invalid'));return job.kind==='chapters'?this.chapters(job.bookId!,0,job.target):job.kind==='readings'?this.repair(job.bookId!,job.chapterId!):this.start(job.draft);}
 create(id:string){return this.serialize(async()=>{const job=this.jobs.find(j=>j.id===id);if(!job?.plan||job.status!=='complete')throw Error('invalid');if(job.bookId){const existing=await this.db.get(job.bookId);if(existing)return existing;throw Error('作品已删除。');}const b=bookFromPlan(job.plan,job.draft),next={...job,bookId:b.id},jobs=this.jobs.map(j=>j.id===id?next:j);await this.db.finishGeneration(b,jobs);this.jobs=jobs;this.changed(this.jobs);return b;});}
}
