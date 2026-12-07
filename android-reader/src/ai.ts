import catalog from '../../electron/ai-providers.json';
export const providers=catalog;
export type Provider=keyof typeof providers;
export type AIProfile={model:string;hasKey:boolean};
export type AISettings={provider:Provider;profiles:Record<Provider,AIProfile>};
export function provider(value:unknown):Provider{if(typeof value!=='string'||!Object.hasOwn(providers,value))throw Error('请选择有效的 AI 服务。');return value as Provider;}
export function model(value:string,source:Provider){const id=value.trim().replace(source==='gemini'||source==='vertex-express'?/^models\//:/^$/, '');if(!/^[a-zA-Z0-9._-]{1,100}$/.test(id))throw Error('模型名称无效，请填写该服务的模型 ID。');return id;}
export function initialAI():AISettings{return {provider:'gemini',profiles:Object.fromEntries(Object.entries(providers).map(([id,p])=>[id,{model:p.model,hasKey:false}])) as AISettings['profiles']};}
export type Schema={type:string;properties?:Record<string,Schema>;required?:string[];items?:Schema};
function jsonSchema(s:Schema):unknown{return {type:s.type.toLowerCase(),...(s.items?{items:jsonSchema(s.items)}:{}),...(s.properties?{properties:Object.fromEntries(Object.entries(s.properties).map(([k,v])=>[k,jsonSchema(v)])),required:s.required||[],additionalProperties:false}:{})};}
function example(s:Schema):unknown{return s.properties?Object.fromEntries(Object.entries(s.properties).map(([k,v])=>[k,example(v)])):s.items?[example(s.items)]:s.type==='BOOLEAN'?true:'...';}
export function requestForProvider(body:string,source:Provider,id:string){
 if(source==='gemini'||source==='vertex-express')return body;
 const b=JSON.parse(body),g=b.generationConfig,schema=g.responseSchema,strict=source==='openai';
 return JSON.stringify({model:model(id,source),messages:[{role:'system',content:`Return only a JSON object conforming to this schema: ${JSON.stringify(jsonSchema(schema))}. Example JSON shape (replace placeholders with the requested content): ${JSON.stringify(example(schema))}.`},{role:'user',content:b.contents.map((c:any)=>c.parts.map((p:any)=>p.text).join('')).join('\n')}],stream:false,response_format:strict?{type:'json_schema',json_schema:{name:'leaflight_result',strict:true,schema:jsonSchema(schema)}}:{type:'json_object'},...(strict?{max_completion_tokens:g.maxOutputTokens,store:false}:{max_tokens:g.maxOutputTokens,temperature:g.temperature,thinking:{type:'disabled'}})});
}
export function responseContent(raw:string,source:Provider='gemini'):any{
 const envelope=JSON.parse(raw);let text;
 if(source==='gemini'||source==='vertex-express'){const c=envelope?.candidates?.[0];if(c?.finishReason!=='STOP'||!Array.isArray(c.content?.parts))throw Error('incomplete');text=c.content.parts.filter((p:any)=>typeof p?.text==='string'&&!p.thought).map((p:any)=>p.text).join('');}
 else{const c=envelope?.choices?.[0];if(c?.finish_reason!=='stop'||c.message?.refusal||typeof c.message?.content!=='string')throw Error('incomplete');text=c.message.content;}
 return JSON.parse(text);
}
export function serviceError(status:string){const messages:Record<string,string>={'http-400':'请求不被当前模型支持，请检查模型 ID 与结构化输出能力。','http-401':'API Key 无效，请检查当前服务的密钥。','http-402':'当前服务余额不足，请检查 API 账户。','http-403':'API Key 没有访问权限，请检查账户和地区设置。','http-404':'找不到此模型，请在设置中修改模型 ID。','http-429':'当前服务的配额不足或请求过于频繁，请检查余额、额度后稍后重试。','timeout':'请求超时，请检查网络或更换模型；请求可能已产生费用。'};return messages[status]||'生成失败，请检查网络、密钥、模型和配额后重试；请求可能已产生费用。';}
