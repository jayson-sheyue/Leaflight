const {normalizeReadings,coverage}=require('./furigana.cjs');
const {normalizeText}=require('./text.cjs');
const profiles=require('./difficulty-profiles.json');
const VERSION=1;
const enComplex=/\b(although|though|whereas|unless|despite|nevertheless|however|whose|which|whether|while|suggesting|implied|implies|conceal|concealed)\b/i;
const jaComplex=/(にもかかわらず|とはいえ|わけではない|に限らず|に違いない|ずにはいられない|をよそに|ともなると|のではない|ことに|ために|ように|けれど|のに|ものの)/u;
const jaAdvanced=/(にもかかわらず|とはいえ|わけではない|に限らず|に違いない|ずにはいられない|をよそに|ともなると|にほかならない|ざるを得ない|施錠|拭いがたい|疑念|慎重|躊躇|逡巡)/gu;
const enLiterary=/\b(notwithstanding|inexorabl\w*|ineffabl\w*|juxtaposition|ameliorat\w*|ostensibl\w*|recalcitrant|ephemeral|obfusc\w*|ubiquitous|countenance|resplendent|whereupon)\b/gi;
function normalizedFeedback(items=[]){if(!Array.isArray(items)||items.length>1000)throw Error('难度反馈无效。');const seen=new Set();return items.map(x=>{if(!x||typeof x.chapterId!=='string'||!['hard','right','easy'].includes(x.rating)||typeof x.date!=='string'||seen.has(x.chapterId))throw Error('难度反馈无效。');seen.add(x.chapterId);return {chapterId:x.chapterId,rating:x.rating,date:x.date};});}
function adjustment(book){return Math.max(-2,Math.min(2,(book.feedback||[]).slice(-8).reduce((n,x)=>n+(x.rating==='hard'?-1:x.rating==='easy'?1:0),0)));}
function profileFor(p,calibration=0){const language=p.language||'en',base=profiles[language]?.[p.level];if(!base)throw Error('作品预设无效。');const factor=calibration<0?Math.pow(.85,-calibration):Math.pow(1.12,calibration);return {...base,sentence:base.sentence.map(n=>Math.max(4,Math.round(n*factor))),longSentence:Math.round(base.longSentence*factor)};}
function profilePrompt(p,calibration=0){const japanese=p.language==='ja',profile=profileFor(p,calibration);return `DIFFICULTY CONTRACT v${VERSION}: ${japanese?'JLPT':'CEFR'} ${p.level}. These are app-specific writing targets, NOT official score thresholds. Prioritize learner accessibility over literary ornament at low levels.\nAverage sentence length target: ${profile.sentence.join('–')} ${japanese?'Japanese characters':'English words'}; only occasional sentences above ${profile.longSentence}. These are distribution goals, not a reason to pad or fragment natural sentences.\n${profile.rules.map((x,i)=>`${i+1}. ${x}`).join('\n')}\n${calibration<0?`PERSONAL CALIBRATION ${calibration}: The reader found this book too difficult. Use shorter sentences, more familiar words, clearer references and more explicit cause/effect than the baseline. ${calibration===-2?'Introduce at most one new story term per scene, explain it immediately, and reduce simultaneous characters.':''} Keep the selected nominal level and the existing plot; do not make the content childish.`:calibration>0?`PERSONAL CALIBRATION +${calibration}: The reader found this book too easy. Add more varied vocabulary, richer clause structures and ${calibration===2?'more':'some'} inferential depth within the selected level. Do not inflate the text with random obscure words.`:'No personal calibration yet.'}\nBefore returning, privately review vocabulary, grammar, sentence distribution and narrative inference against this contract. Revise deviations in the same response; do not output this private review. Never treat the level label alone as sufficient.`;}
function analyze(text,p,calibration=0,readings=[]){
 const language=p.language||'en',target=profileFor(p,calibration);
 const raw=normalizeText(String(text||''));const sentences=Array.from(new Intl.Segmenter(language,{granularity:'sentence'}).segment(raw),s=>s.segment.trim()).filter(s=>language==='ja'?/[\p{L}\p{N}]/u.test(s):/[a-z]/i.test(s));
 const size=s=>language==='ja'?Array.from(s.replace(/\s/gu,'')).length:(s.match(/\b[a-z]+(?:['’\-][a-z]+)*\b/gi)||[]).length;
 const sizes=sentences.map(size).filter(n=>n>0),units=size(raw),average=sizes.reduce((a,b)=>a+b,0)/Math.max(1,sizes.length);
 const longRatio=sizes.filter(x=>x>target.longSentence).length/Math.max(1,sizes.length);
 const kanji=(raw.match(/\p{Script=Han}/gu)||[]).length;const kanjiRatio=kanji/Math.max(1,Array.from(raw.replace(/\s/gu,'')).length);
 const words=raw.match(/\b[a-z]+(?:['’\-][a-z]+)*\b/gi)||[];const longWordRatio=words.filter(x=>x.length>=9).length/Math.max(1,words.length);
 const complexRatio=sentences.filter(s=>(language==='ja'?jaComplex:enComplex).test(s)).length/Math.max(1,sizes.length);
 const warnings=[];const enough=units>=(language==='ja'?100:45)&&sizes.length>=3;
 if(enough){if(average>target.sentence[1]*1.15)warnings.push('long-average');if(average<target.sentence[0]*.8)warnings.push('short-average');if(longRatio>target.longRatio)warnings.push('long-sentences');
 if(language==='ja'&&kanjiRatio>target.kanjiMax)warnings.push('kanji-density');
 if(language==='ja'&&['N5','N4'].includes(p.level)&&(raw.match(jaAdvanced)||[]).length)warnings.push('advanced-patterns');
 if(language==='en'&&['A2','B1'].includes(p.level)&&(raw.match(enLiterary)||[]).length)warnings.push('literary-words');
 if(target.minComplexRatio&&complexRatio<target.minComplexRatio)warnings.push('limited-variation');
 }
 const {uncoveredKanji}=coverage([raw],readings);
 if(language==='ja'&&uncoveredKanji>0)warnings.push('missing-readings');
 return {version:VERSION,language,level:p.level,calibration,enough,units,sentences:sizes.length,averageSentenceLength:Math.round(average*10)/10,longSentenceRatio:Math.round(longRatio*100),kanjiRatio:Math.round(kanjiRatio*100),longWordRatio:Math.round(longWordRatio*100),complexRatio:Math.round(complexRatio*100),uncoveredKanji,target:{sentence:target.sentence,longSentence:target.longSentence},warnings};
}
function normalizeComparison(data){if(data===null||data===undefined)return null;if(!data||!profiles[data.language]||typeof data.scene!=='string'||data.scene.length<10||data.scene.length>1500||!Array.isArray(data.variants)||data.variants.length!==2||data.variants[0]?.level===data.variants[1]?.level)throw Error('难度对照参数无效。');return {language:data.language,scene:data.scene,createdAt:typeof data.createdAt==='string'?data.createdAt:new Date().toISOString(),variants:data.variants.map(x=>{if(!x||!profiles[data.language][x.level]||typeof x.text!=='string'||x.text.trim().length<50||x.text.length>15000)throw Error('难度对照参数无效。');const readings=normalizeReadings(x.readings);const text=normalizeText(x.text);return {level:x.level,text,readings,report:analyze(text,{language:data.language,level:x.level},0,readings)};})};}
module.exports={normalizeComparison,VERSION,profiles,profilePrompt,profileFor,analyze,adjustment,normalizeReadings,normalizedFeedback};
