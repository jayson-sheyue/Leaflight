const {test}=require('node:test');
const assert=require('node:assert/strict');
const {generate,testConnection,jsonSchema}=require('../electron/ai.cjs');
const {AISettings}=require('../electron/ai-settings.cjs');
const {reviewSchema}=require('../electron/writing.cjs');
const schema={type:'OBJECT',properties:{hello:{type:'STRING'},extra:{type:'OBJECT',properties:{items:{type:'ARRAY',items:{type:'STRING'}}},required:['items']}},required:['hello']};
const response=(value,rest={})=>({ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify(value)}}],usage:{prompt_tokens:10,completion_tokens:20,total_tokens:30},...rest})});
function settings(old={}){
 let data=structuredClone(old),writes=0;
 const store={setting:()=>structuredClone(data),set:(_k,v)=>{data=structuredClone(v);writes++;}};
 const secure={isEncryptionAvailable:()=>true,encryptString:s=>Buffer.from('encrypted:'+s),decryptString:b=>{assert(b.toString().startsWith('encrypted:'));return b.toString().slice(10);}};
 const config=new AISettings(store,secure);
 return {config,secure,data:()=>structuredClone(data),writes:()=>writes};
}
for(const provider of ['openai','deepseek'])test(`${provider}: official routing, JSON contract, normalized usage, no unsupported parameter forwarding`,async()=>{
 let calls=0;
 const r=await generate({provider,model:'test-model',apiKey:'test-key',prompt:'User creative data.',schema,fetchImpl:async(url,opts)=>{
  calls++;assert.equal(url,provider==='openai'?'https://api.openai.com/v1/chat/completions':'https://api.deepseek.com/chat/completions');
  assert.equal(opts.headers.Authorization,'Bearer test-key');assert.equal(opts.headers['x-goog-api-key'],undefined);assert.equal(opts.redirect,'error');assert(!url.includes('test-key'));
  const body=JSON.parse(opts.body);assert.equal(body.messages[1].content,'User creative data.');assert.equal(body.stream,false);assert(body.messages[0].content.includes('JSON'));
  if(provider==='openai'){
   assert.equal(body.response_format.type,'json_schema');assert.equal(body.response_format.json_schema.strict,true);
   const wire=body.response_format.json_schema.schema;assert.deepEqual(wire.required,['hello','extra']);assert.equal(wire.additionalProperties,false);assert.equal(wire.properties.extra.anyOf[0].additionalProperties,false);
   assert.equal(body.max_completion_tokens,16384);assert.equal(body.temperature,undefined);assert.equal(body.store,false);
  }else{assert.deepEqual(body.response_format,{type:'json_object'});assert.equal(body.max_tokens,16384);assert.equal(body.thinking.type,'disabled');assert(body.messages[0].content.includes('Example JSON shape'));}
  return response({hello:'world',extra:null});
 }});
 assert.equal(calls,1);assert.deepEqual(r.value,{hello:'world'});assert.deepEqual(r.usage,{promptTokenCount:10,candidatesTokenCount:20,totalTokenCount:30});
});
test('strict review schema preserves optional task/science feedback as nullable, with all object fields constrained',()=>{
 const wire=jsonSchema(reviewSchema,true);assert(wire.required.includes('scienceFeedback'));assert(wire.required.includes('taskFeedback'));
 assert.equal(wire.properties.scienceFeedback.anyOf[1].type,'null');assert.equal(wire.properties.dimensions.items.additionalProperties,false);
 assert.deepEqual(wire.properties.dimensions.items.properties.id.enum,['grammar','vocabulary','logic','fluency']);
 assert(!reviewSchema.required.includes('scienceFeedback'));
});
test('new providers reject incomplete, blank, refused, malformed and schema-invalid output before business storage',async()=>{
 for(const provider of ['openai','deepseek'])for(const data of [
  {choices:[{finish_reason:'length',message:{content:'{"hello":"cut"}'}}]},
  {choices:[{finish_reason:'stop',message:{content:'   '}}]},
  {choices:[{finish_reason:'stop',message:{refusal:'private upstream text'}}]},
  {choices:[{finish_reason:'content_filter',message:{content:null}}]},
  {choices:[{finish_reason:'stop',message:{content:'```json\n{}\n```'}}]},
  {choices:[{finish_reason:'stop',message:{content:'{"hello":null}'}}]},
  {choices:[{finish_reason:'stop',message:{content:'{"hello":"x","extra":{"items":[1]}}}'}}]},
  {choices:[{finish_reason:'stop',message:{content:'{"hello":"x","unknown":"extra"}'}}]},
  null,{}
 ]){
  let calls=0;await assert.rejects(()=>generate({provider,apiKey:'test',model:'test',schema,prompt:'private story',fetchImpl:async()=>{calls++;return {ok:true,json:async()=>data};}}),e=>!e.message.includes('private'));assert.equal(calls,1);
 }
});
test('HTTP, network and response-decoding errors are sanitized; no retries or service fallback',async()=>{
 for(const provider of ['openai','deepseek','gemini'])for(const status of [400,401,402,403,404,429,500,503]){
  let calls=0;await assert.rejects(()=>generate({provider,apiKey:'test-private-key',model:'test',schema,prompt:'private prose',fetchImpl:async()=>{calls++;return {ok:false,status,json:async()=>{throw Error('must not inspect raw errors');}};}}),e=>!e.message.includes('private'));assert.equal(calls,1);
 }
 for(const fetchImpl of [async()=>{throw Error('test-private-key');},async()=>({ok:true,json:async()=>{throw Error('private prose');}})])await assert.rejects(()=>generate({provider:'openai',apiKey:'test-private-key',model:'test',schema,prompt:'private prose',fetchImpl}),e=>!e.message.includes('private'));
});
test('invalid provider/model/key never sends credentials; late results after cancellation are discarded',async()=>{
 let calls=0;
 const base={provider:'openai',apiKey:'test',model:'test',prompt:'x',schema,fetchImpl:async()=>{calls++;return response({hello:'world'});}};
 for(const patch of [{provider:'https://other.invalid'},{model:'../other'},{model:'test?key=x'},{apiKey:'test\nkey'},{apiKey:''}])await assert.rejects(()=>generate({...base,...patch}));
 assert.equal(calls,0);
 const c=new AbortController();await assert.rejects(()=>generate({...base,signal:c.signal,fetchImpl:async()=>{c.abort();return response({hello:'world'});}}),/取消/);
});
test('connection check verifies a minimal typed JSON response using supplied credentials',async()=>{
 let calls=0;const result=await testConnection({provider:'openai',model:'test-model',apiKey:'test'},async(_u,opts)=>{
  calls++;const b=JSON.parse(opts.body);assert.equal(b.max_completion_tokens,512);assert.equal(b.response_format.json_schema.schema.properties.ok.type,'boolean');assert(opts.signal);return response({ok:true});
 });assert.equal(calls,1);assert.deepEqual(result,{provider:'openai',model:'test-model'});
 await assert.rejects(()=>testConnection({provider:'deepseek',model:'test',apiKey:'test'},async()=>response({ok:false})));
});
test('legacy migration preserves selected Gemini ciphertext, model and GitHub token without decryption or cross-service reuse',()=>{
 for(const provider of ['gemini','vertex-express']){
  const x=settings({provider,model:'gemini-existing',encryptedKey:'opaque-legacy-ciphertext',encryptedGithubToken:'opaque-github'});
  assert.equal(x.data().version,2);assert.equal(x.data().profiles[provider].encryptedKey,'opaque-legacy-ciphertext');assert.equal(x.data().encryptedGithubToken,'opaque-github');
  assert.equal(x.config.public().model,'gemini-existing');assert(x.config.public().hasKey);
  for(const id of ['gemini','vertex-express','openai','deepseek'])if(id!==provider)assert(!x.config.public().profiles[id].hasKey);
  assert(!JSON.stringify(x.config.public()).includes('ciphertext'));assert.equal(x.writes(),1);new AISettings({setting:()=>x.data(),set:()=>assert.fail('migration repeated')},x.secure);
 }
});
test('profiles save/clear independently; unsaved connection credentials leave all persisted settings unchanged',()=>{
 const x=settings();x.config.save({provider:'gemini',model:'models/gemini-test',apiKey:'test-google'});
 const original=x.config.credentials();x.config.save({provider:'deepseek',model:'test-deepseek',apiKey:'test-deep'});
 x.config.save({provider:'openai',model:'test-openai',apiKey:'test-open'});const before=x.data();
 assert.deepEqual(x.config.credentials({provider:'deepseek',model:'unsaved-model',apiKey:'unsaved-key'}),{provider:'deepseek',model:'unsaved-model',apiKey:'unsaved-key'});assert.deepEqual(x.data(),before);
 x.config.save({provider:'deepseek',apiKey:'••••••••••••••••'});assert.equal(x.config.credentials().apiKey,'test-deep');
 x.config.save({provider:'deepseek',clearKey:true});assert(!x.config.public().hasKey);assert.throws(()=>x.config.credentials(),/当前服务/);
 assert.deepEqual(x.config.credentials({provider:'gemini'}),original);assert.equal(x.config.credentials({provider:'openai'}).apiKey,'test-open');
 // A snapshot that has already been taken remains independent of later edits.
 assert.equal(original.apiKey,'test-google');assert.equal(original.model,'gemini-test');
});
test('invalid settings and unavailable encryption do not overwrite a previously usable profile',()=>{
 const x=settings();x.config.save({provider:'openai',apiKey:'test-valid',model:'model-valid'});const before=x.data();
 for(const patch of [{model:'../bad'},{provider:'not-real'},{apiKey:'bad key'}]){assert.throws(()=>x.config.save(patch));assert.deepEqual(x.data(),before);}
 x.secure.isEncryptionAvailable=()=>false;assert.throws(()=>x.config.save({apiKey:'new-test-key'}),/安全存储/);assert.deepEqual(x.data(),before);assert.throws(()=>x.config.credentials(),/安全存储/);
});
