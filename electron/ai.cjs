const {provider:validateProvider,model:validateModel,key:validateKey}=require('./ai-settings.cjs');
const gemini=require('./gemini-gateway.cjs');
const {normalizeGenerated}=require('./text.cjs');
// Logical schemas also drive Gemini's native schema. Translate at the boundary.
function jsonSchema(schema,strict=false){
 const type=schema.type.toLowerCase(),out={type};
 if(schema.enum)out.enum=[...schema.enum];
 if(type==='array')out.items=jsonSchema(schema.items,strict);
 if(type==='object'){
  const required=schema.required||[];
  out.properties=Object.fromEntries(Object.entries(schema.properties).map(([name,child])=>{
   const value=jsonSchema(child,strict);
   return [name,strict&&!required.includes(name)?{anyOf:[value,{type:'null'}]}:value];
  }));
  out.required=strict?Object.keys(out.properties):required;
  out.additionalProperties=false;
 }
 return out;
}
function validated(value,schema){
 const fail=()=>{throw Error('模型返回的格式无效，未保存，请重试。');};
 const type=schema.type.toLowerCase();
 if(type==='object'){
  if(!value||typeof value!=='object'||Array.isArray(value))fail();
  const required=schema.required||[];
  if(required.some(k=>!Object.hasOwn(value,k))||Object.keys(value).some(k=>!Object.hasOwn(schema.properties,k)))fail();
  const out={};
  for(const [name,child] of Object.entries(schema.properties)){
   // OpenAI strict schemas express optional feedback as required, nullable fields.
   if(!required.includes(name)&&(value[name]===undefined||value[name]===null))continue;
   out[name]=validated(value[name],child);
  }
  return out;
 }
 if(type==='array'){if(!Array.isArray(value))fail();return value.map(v=>validated(v,schema.items));}
 if(typeof value!==type||schema.enum&&!schema.enum.includes(value))fail();
 return value;
}
function example(schema){
 if(schema.enum)return schema.enum[0];
 if(schema.type==='OBJECT')return Object.fromEntries(Object.entries(schema.properties).filter(([k])=>(schema.required||[]).includes(k)).map(([k,v])=>[k,example(v)]));
 if(schema.type==='ARRAY')return [example(schema.items)];
 return schema.type==='BOOLEAN'?true:schema.type==='NUMBER'?0:'...';
}
function serviceError(status){
 const messages={400:'请求不被当前模型支持，请检查模型 ID 与结构化输出能力。',401:'API Key 无效，请检查当前服务的密钥。',402:'当前服务余额不足，请检查 API 账户。',403:'API Key 没有访问权限，请检查账户和地区设置。',404:'找不到此模型，请在设置中修改模型 ID。',429:'当前服务的配额不足或请求过于频繁，请检查余额、额度后稍后重试。'};
 return messages[status]||'AI 服务暂时不可用，请稍后重试。';
}
async function generate({apiKey,model,provider='gemini',prompt,schema,signal,fetchImpl=fetch,temperature=.9,maxOutputTokens=16384}){
 const source=validateProvider(provider),id=validateModel(model,source),secret=validateKey(apiKey);
 const google=source==='gemini'||source==='vertex-express';
 const target=google?gemini.request(secret,id,source):{url:source==='openai'?'https://api.openai.com/v1/chat/completions':'https://api.deepseek.com/chat/completions',headers:{'Content-Type':'application/json',Authorization:`Bearer ${secret}`}};
 let body;
 if(google)body={contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json',responseSchema:schema,maxOutputTokens,temperature}};
 else{
  const strict=source==='openai';
  const format=jsonSchema(schema,strict);
  const instruction=`Return only a JSON object conforming to this schema: ${JSON.stringify(format)}.${strict?' Use null for optional fields that do not apply.':` Example JSON shape (replace placeholders with the requested content): ${JSON.stringify(example(schema))}.`}`;
  body={model:id,messages:[{role:'system',content:instruction},{role:'user',content:prompt}],stream:false,
   response_format:strict?{type:'json_schema',json_schema:{name:'leaflight_result',strict:true,schema:format}}:{type:'json_object'},
   ...(strict?{max_completion_tokens:maxOutputTokens,store:false}:{max_tokens:maxOutputTokens,temperature,thinking:{type:'disabled'}})};
  // OpenAI sampling controls vary by model; don't send unsupported temperature fields.
 }
 let data;
 try{
  if(signal?.aborted)throw Error('aborted');
  const response=await fetchImpl(target.url,{method:'POST',headers:target.headers,redirect:'error',body:JSON.stringify(body),signal});
  if(!response.ok)throw Object.assign(Error('upstream'),{upstreamStatus:response.status});
  data=await response.json();
  if(signal?.aborted)throw Error('aborted');
 }catch(e){
  if(signal?.aborted)throw Error('生成已取消，已归档内容保持完整。');
  if(e?.upstreamStatus)throw Error(serviceError(e.upstreamStatus));
  // Never surface upstream exception text, response bodies, credentials, or private prompts.
  throw Error('无法读取 AI 服务响应，请检查网络或服务状态后重试。');
 }
 let raw,usage;
 if(google){
  const candidate=data?.candidates?.[0];
  if(candidate?.finishReason!=='STOP')throw Error('生成没有完整结束，未保存，请重试或缩短篇幅。');
  const parts=candidate.content?.parts;
  if(!Array.isArray(parts))throw Error('模型返回的格式无效，未保存，请重试。');
  raw=parts.filter(p=>p&&!p.thought&&typeof p.text==='string').map(p=>p.text).join('');
  const metadata=data.usageMetadata||{};
  usage=Object.fromEntries(['promptTokenCount','candidatesTokenCount','totalTokenCount','cachedContentTokenCount','thoughtsTokenCount'].filter(k=>Number.isFinite(metadata[k])).map(k=>[k,metadata[k]]));
 }else{
  const choice=data?.choices?.[0];
  if(choice?.message?.refusal||choice?.finish_reason==='content_filter')throw Error('当前模型拒绝了请求，未保存，请调整内容后重试。');
  if(choice?.finish_reason!=='stop')throw Error('生成没有完整结束，未保存，请重试或缩短篇幅。');
  raw=choice.message?.content;
  const u=data.usage||{};
  usage={...(Number.isFinite(u.prompt_tokens)?{promptTokenCount:u.prompt_tokens}:{}),...(Number.isFinite(u.completion_tokens)?{candidatesTokenCount:u.completion_tokens}:{}),...(Number.isFinite(u.total_tokens)?{totalTokenCount:u.total_tokens}:{})};
 }
 if(typeof raw!=='string'||!raw.trim())throw Error('模型返回空内容，未保存，请调整要求或模型后重试。');
 let value;
 try{value=JSON.parse(raw);}catch{throw Error('模型返回的格式无效，未保存，请重试。');}
 // Gemini retains its existing per-operation validators for backward compatibility.
 if(!google)value=validated(value,schema);
 return {value:normalizeGenerated(value),usage};
}
async function testConnection(auth,fetchImpl=fetch){
 try{
  const result=await generate({...auth,fetchImpl,prompt:'Connection test: return exactly the JSON object {"ok":true}.',schema:{type:'OBJECT',properties:{ok:{type:'BOOLEAN'}},required:['ok']},signal:AbortSignal.timeout(30000),maxOutputTokens:512,temperature:0});
  if(result.value.ok!==true)throw Error('模型返回的格式无效，未保存，请重试。');
  return {provider:auth.provider,model:auth.model};
 }catch(e){if(e.message==='生成已取消，已归档内容保持完整。')throw Error('连接测试超时，请检查网络或更换模型。');throw e;}
}
module.exports={generate,testConnection,jsonSchema,validated};
