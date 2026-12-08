// Local acceptance only. Never reads or copies an installed application's data.
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const {Store}=require('../electron/store.cjs'),demo=require('../electron/demo.cjs');
const root=path.resolve(__dirname,'..'),profile=path.join(root,'artifacts/notebook/preview-profile');
fs.mkdirSync(profile,{recursive:true});const store=new Store(path.join(profile,'library.sqlite'));
if(!store.setting('notebook-preview-seeded',false)){
 let b=store.create({language:'en',level:'B1',genre:'fantasy',words:1000,totalChapters:3,preferences:''},demo.plan);
 for(const chapter of demo.chapters)b=store.append(b.id,chapter);
 b.demo=true;store.put(b);
 store.saveAnnotation(b.id,{kind:'note',color:'pink',quote:'',comment:'欢迎验收阅读笔记。选中正文可添加高光、备注、词汇或句子；这里可以分类整理并导出 PDF。这是一条可编辑、可删除的示例笔记。',tags:['示例']});
 store.importStory({title:'雨の町の図書館 · 注音与笔记示例',language:'ja',chapters:[{title:'雨の町の図書館',text:'雨の町で、美咲は小さな図書館の鍵を見つけました。\n\n窓の外では、海に光が揺れていました。美咲は古い手紙を開き、静かに読み始めました。\n\n「この本を、待っている人に届けよう。」美咲はそう考えて、図書館に戻りました。\n\n小さな机の上に、本と手紙を置きました。雨の音を聞きながら、次の一歩を考えました。',readings:[{surface:'雨',reading:'あめ'},{surface:'町',reading:'まち'},{surface:'美咲',reading:'みさき'},{surface:'小',reading:'ちい'},{surface:'図書館',reading:'としょかん'},{surface:'鍵',reading:'かぎ'},{surface:'見',reading:'み'},{surface:'窓',reading:'まど'},{surface:'外',reading:'そと'},{surface:'海',reading:'うみ'},{surface:'光',reading:'ひかり'},{surface:'揺',reading:'ゆ'},{surface:'古',reading:'ふる'},{surface:'手紙',reading:'てがみ'},{surface:'開',reading:'ひら'},{surface:'静',reading:'しず'},{surface:'読',reading:'よ'},{surface:'始',reading:'はじ'},{surface:'本',reading:'ほん'},{surface:'待',reading:'ま'},{surface:'人',reading:'ひと'},{surface:'届',reading:'とど'},{surface:'考',reading:'かんが'},{surface:'戻',reading:'もど'},{surface:'机',reading:'つくえ'},{surface:'上',reading:'うえ'},{surface:'置',reading:'お'},{surface:'音',reading:'おと'},{surface:'聞',reading:'き'},{surface:'次',reading:'つぎ'},{surface:'一歩',reading:'いっぽ'}]}]});
 store.set('reader',{font:'serif',theme:'rose',size:20,line:1.85,width:720,mode:'pages',effect:'paper',showReadings:true});store.set('uiLanguage','zh');store.set('notebook-preview-seeded',true);
}
store.close();
const env={...process.env,NODE_ENV:'test',LEAFLIGHT_LOCAL_PREVIEW:'1',LEAFLIGHT_TEST_DATA:profile};delete env.ELECTRON_RUN_AS_NODE;delete env.LEAFLIGHT_DEV_URL;
const log=fs.openSync(path.join(root,'artifacts/notebook/preview.log'),'a');
const child=spawn(require('electron'),[root],{cwd:root,env,detached:true,stdio:['ignore',log,log]});child.unref();fs.closeSync(log);
console.log(`Leaflight notebook preview started (PID ${child.pid}).\nIndependent local library: ${profile}`);
