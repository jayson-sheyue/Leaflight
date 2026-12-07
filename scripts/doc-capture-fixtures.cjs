// Synthetic, non-private documentation content. No model calls or credentials.
const demo=require('../electron/demo.cjs'),{Store}=require('../electron/store.cjs'),{JobQueue}=require('../electron/jobs.cjs'),{resolveScience}=require('../electron/science.cjs'),providers=require('../electron/ai-providers.json');
const jaText=[
'雨の町で、美咲は小さな図書館の鍵を見つけました。',
'窓の外では、海に光が揺れていました。美咲は古い手紙を開き、静かに読み始めました。',
'「この本を、待っている人に届けよう。」美咲はそう考えて、図書館に戻りました。',
'小さな机の上に、本と手紙を置きました。雨の音を聞きながら、次の一歩を考えました。',
'美咲は窓を開きました。町の人が、小さな図書館に来ました。手紙を見て、その人は静かに笑いました。',
'海から風が来ました。美咲は本を開き、新しい話を読み始めました。'
].join('\n\n');
const pairs={雨:'あめ',町:'まち',美咲:'みさき',小さな:'ちいさな',図書館:'としょかん',鍵:'かぎ',見つけました:'みつけました',窓:'まど',外:'そと',海:'うみ',光:'ひかり',揺れて:'ゆれて',古い:'ふるい',手紙:'てがみ',開き:'ひらき',静か:'しずか',読み始めました:'よみはじめました',本:'ほん',待って:'まって',人:'ひと',届けよう:'とどけよう',考え:'かんがえ',戻りました:'もどりました',机:'つくえ',上:'うえ',置きました:'おきました',音:'おと',聞きながら:'ききながら',次:'つぎ',一歩:'いっぽ',来ました:'きました',見て:'みて',笑いました:'わらいました',風:'かぜ',新しい:'あたらしい',話:'はなし'};
const readings=Object.entries(pairs).map(([surface,reading])=>({surface,reading}));
const languageCopy={
 en:{summary:'A clear sequence of small, concrete changes.',assessment:'The meaning is clear. Keep the time frame consistent and choose precise everyday expressions.',reason:'Use the past tense for a completed decision last month.',polish:'This keeps the concrete action and removes an unnecessary phrase.',practice:'Describe one small habit using a clear past-to-present sequence.'},
 ja:{summary:'小さな変化を具体的な順序で伝えています。',assessment:'内容は明確です。時制を揃え、日常的な表現を正確に選びましょう。',reason:'先月の完了した決断なので過去形を使います。',polish:'具体的な行動を残し、余分な表現を減らします。',practice:'小さな習慣を一つ選び、過去から現在への順序で書いてみましょう。'},
 zh:{summary:'用具体的小变化，清楚地呈现了一段阅读习惯。',assessment:'意思清晰。保持时间线一致，并选择准确、自然的日常表达。',reason:'这是上个月已经完成的决定，应使用过去式。',polish:'保留具体行动，减少不必要的铺垫，让表达更紧凑。',practice:'选择一个小习惯，按过去到现在的顺序写一段经历。'}
};
function seed(file,locale){
 const s=new Store(file);s.set('uiLanguage',locale);s.set('reader',{font:'serif',size:21,line:1.85,width:740,theme:require('../electron/appearance.json').defaultTheme,mode:'pages',effect:'paper',showReadings:true});s.set('presets',[]);s.set('language-update-v2',true);s.set('api',{version:2,provider:'deepseek',profiles:Object.fromEntries(Object.entries(providers).map(([id,p])=>[id,{model:p.model}]))});
 const base={language:'en',level:'B1',genre:'fantasy',words:1000,totalChapters:6,preferences:''};
 const plan={...demo.plan,outline:[...demo.plan.outline,'A second map','The tide turns','Home again']};let en=s.create(base,plan);for(const c of demo.chapters)en=s.append(en.id,c);en.demo=true;en=s.put(en);
 let ja=s.create({...base,language:'ja',level:'N3',genre:'slice of life',words:1500},{...demo.plan,title:'雨の町の図書館',synopsis:'一通の手紙から始まる、海の町の小さな物語。',outline:['雨の町','手紙の行方','図書館の灯り','次の一歩','海からの風','新しい話']});for(let i=0;i<2;i++)ja=s.append(ja.id,{title:i?'手紙の行方':'雨の町の図書館',text:jaText,summary:'美咲は図書館で古い手紙を見つけました。',memory:'美咲は海の町の図書館にいます。',readings});ja.demo=true;ja=s.put(ja);
 let science=s.create({...base,science:resolveScience('stars-universe','en')},{...plan,title:'The Observatory at Dawn',synopsis:'An investigator follows old light and learns what a telescope can tell us.'});science=s.append(science.id,{...demo.chapters[0],title:'A Message from the Stars'});science.demo=true;science=s.put(science);
 const c=languageCopy[locale],text='Last month I decide to read every day. At first I only read for ten minutes. I was very happy because the stories were interesting. Now I keep a small notebook beside my book.';
 const draft=s.writing.create({title:'Ten minutes, every day',language:'en',text,goal:''});
 s.writing.record('docs-writing-review',draft,{summary:c.summary,strengths:[c.summary],dimensions:['grammar','vocabulary','logic','fluency'].map(id=>({id,assessment:c.assessment,issues:id==='grammar'?[{kind:'error',original:'I decide',replacement:'I decided',reason:c.reason}]:[]})),polishSuggestions:[{original:'At first I only read for ten minutes.',replacement:'I began with just ten minutes.',reason:c.polish}],correctedText:'Last month I decided to read every day. I began with just ten minutes. The stories drew me in. Now I keep a small notebook beside my book.',practice:[c.practice]},locale,'deepseek-flash','deepseek');
 const q=new JobQueue(s,async()=>{}),now='2026-12-07T09:20:00.000Z';
 q.save({id:'docs-batch',type:'chapter-batch',status:'failed',title:'雨の町の図書館',model:'deepseek-flash',provider:'deepseek',bookId:ja.id,payload:{id:ja.id,start:0,end:4},progress:{completed:2,total:4},result:{bookId:ja.id,chapterId:ja.chapters[1].id},stage:'生成失败，请查看详情',error:'当前服务的配额不足或请求过于频繁，请检查余额、额度后稍后重试。',revision:2,readRevision:0,createdAt:now,updatedAt:now,events:[{at:now,stage:'等待执行'},{at:now,stage:'生成失败，请查看详情'}]});
 q.save({id:'docs-readings',type:'furigana',status:'completed',title:'雨の町の図書館',model:'deepseek-flash',provider:'deepseek',bookId:ja.id,payload:{id:ja.id,chapterId:ja.chapters[0].id},result:{bookId:ja.id,chapterId:ja.chapters[0].id},stage:'生成完成，结果已保存到本机',revision:2,readRevision:0,createdAt:'2026-12-07T09:15:00.000Z',updatedAt:'2026-12-07T09:15:00.000Z',events:[{at:now,stage:'生成完成，结果已保存到本机'}]});q.shutdown();
 const data={en,ja,science,draft,books:s.list()};s.close();return data;
}
module.exports={seed,jaText,readings};
