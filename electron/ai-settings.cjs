const providers=require('./ai-providers.json');
const gemini=require('./gemini-gateway.cjs');
function provider(value='gemini'){
 if(!Object.hasOwn(providers,value))throw Error('请选择有效的 AI 服务。');
 return value;
}
function model(value,source='gemini'){
 provider(source);
 if(source==='gemini'||source==='vertex-express')return gemini.model(value);
 const clean=typeof value==='string'?value.trim():'';
 if(!/^[a-zA-Z0-9._-]{1,100}$/.test(clean))throw Error('模型名称无效，请填写该服务的模型 ID。');
 return clean;
}
function key(value){
 const clean=typeof value==='string'?value.trim():'';
 if(!clean)throw Error('请先在设置中填写当前服务的 API Key。');
 if(clean.length>4096||!/^[A-Za-z0-9._-]+$/.test(clean))throw Error('API Key 格式无效，请重新粘贴完整密钥。');
 return clean;
}
const replacement=value=>typeof value==='string'&&!!value.trim()&&!/^[•●*]{4,}$/u.test(value.trim());
class AISettings{
 constructor(store,secure){this.store=store;this.secure=secure;this.read();}
 read(){
  const old=this.store.setting('api',{});
  if(old.version===2)return old;
  const source=provider(old.provider),profiles=Object.fromEntries(Object.entries(providers).map(([id,p])=>[id,{model:p.model}]));
  profiles[source]={model:old.model||providers[source].model,...(old.encryptedKey?{encryptedKey:old.encryptedKey}:{})};
  const next={version:2,provider:source,profiles,...(old.encryptedGithubToken?{encryptedGithubToken:old.encryptedGithubToken}:{})};
  // Migrate ciphertext in place; never copy a key to a different service.
  this.store.set('api',next);return next;
 }
 public(){
  const s=this.read();const profiles=Object.fromEntries(Object.entries(providers).map(([id,p])=>[id,{model:s.profiles[id]?.model||p.model,hasKey:!!s.profiles[id]?.encryptedKey}]));
  return {provider:s.provider,model:profiles[s.provider].model,hasKey:profiles[s.provider].hasKey,profiles,hasGithubToken:!!s.encryptedGithubToken,encryptionAvailable:this.secure.isEncryptionAvailable()};
 }
 decrypt(ciphertext){
  if(!ciphertext)return '';
  if(!this.secure.isEncryptionAvailable())throw Error('系统安全存储不可用，无法读取 API Key。');
  try{return this.secure.decryptString(Buffer.from(ciphertext,'base64'));}catch{throw Error('无法解密已保存的 API Key，请重新填写。');}
 }
 credentials(p={}){
  const s=this.read(),source=provider(p.provider??s.provider),profile=s.profiles[source]||{};
  const id=model(p.model??profile.model??providers[source].model,source);
  const secret=p.clearKey?'':replacement(p.apiKey)?p.apiKey:this.decrypt(profile.encryptedKey);
  return {provider:source,model:id,apiKey:key(secret)};
 }
 save(p){
  const s=this.read(),source=provider(p.provider??s.provider),old=s.profiles[source]||{};
  const profile={...old,model:model(p.model??old.model??providers[source].model,source)};
  if(p.clearKey)delete profile.encryptedKey;
  else if(replacement(p.apiKey)){
   const secret=key(p.apiKey);
   if(!this.secure.isEncryptionAvailable())throw Error('系统安全存储不可用，无法保存 API Key。');
   profile.encryptedKey=this.secure.encryptString(secret).toString('base64');
  }
  this.store.set('api',{...s,provider:source,profiles:{...s.profiles,[source]:profile}});
  return this.public();
 }
}
module.exports={AISettings,provider,model,key};
