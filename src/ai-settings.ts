import providers from '../electron/ai-providers.json';
import {t} from './i18n';

export type Provider=keyof typeof providers;
export type AISettings={apiGenerationAvailable?:boolean;provider?:Provider;model:string;hasKey:boolean;profiles?:Partial<Record<Provider,{model:string;hasKey:boolean}>>;encryptionAvailable:boolean;lastUsage?:{totalTokenCount?:number;provider?:Provider;model?:string}};
const mask='••••••••••••••••';
const esc=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export const providerName=(source?:string)=>source&&Object.hasOwn(providers,source)?providers[source as Provider].name:source||'';
export function activeAI(settings:AISettings){if(settings.apiGenerationAvailable===false)return '';return `<p class="generation-note ai-active">${t('当前服务')}：${esc(providerName(settings.provider||'gemini'))} · ${esc(settings.model)}${settings.hasKey?'':` · ${t('尚未配置 API Key')}`}</p>`;}

type Draft={model:string;apiKey:string;clearKey:boolean};
export class AIConfigEditor{
 provider:Provider='gemini';
 private drafts={} as Record<Provider,Draft>;
 revision=0;
 testing=false;
 reset(settings:AISettings){
  this.provider=settings.provider||'gemini';
  this.drafts=Object.fromEntries((Object.keys(providers) as Provider[]).map(id=>{
   const saved=settings.profiles?.[id]||(id===this.provider?settings:undefined);
   return [id,{model:saved?.model||providers[id].model,apiKey:saved?.hasKey?mask:'',clearKey:false}];
  })) as Record<Provider,Draft>;
  this.revision++;
 }
 saved(settings:AISettings){
  this.provider=settings.provider||'gemini';
  this.drafts[this.provider]={model:settings.model,apiKey:settings.hasKey?mask:'',clearKey:false};
  this.revision++;
 }
 payload(form:HTMLFormElement){
  this.remember(form);
  const d=this.drafts[this.provider];
  return {provider:this.provider,model:d.model,apiKey:d.apiKey===mask?'':d.apiKey,clearKey:d.clearKey};
 }
 remember(form:HTMLFormElement){
  const input=form.elements.namedItem('apiKey') as HTMLInputElement|null;
  if(!input)return;
  this.drafts[this.provider]={model:(form.elements.namedItem('model') as HTMLInputElement).value,apiKey:input.value,clearKey:(form.elements.namedItem('clearKey') as HTMLInputElement).checked};
 }
 change(source:Provider,form:HTMLFormElement,settings:AISettings){
  this.remember(form);this.provider=source;this.revision++;
  form.querySelector('#ai-profile-fields')!.innerHTML=this.fields(settings);
 }
 edited(){this.revision++;const status=document.querySelector('#ai-test-status');if(status){status.textContent='';status.removeAttribute('data-state');}}
 fields(settings:AISettings){
  const d=this.drafts[this.provider],p=providers[this.provider];
  return `<label>${t('模型 ID')}<input name="model" value="${esc(d.model)}" list="ai-models" required maxlength="100" placeholder="${p.model}"><datalist id="ai-models">${p.models.map(id=>`<option value="${id}"></option>`).join('')}</datalist><small>${t('可选择建议值或手动填写。模型须支持当前接口与结构化 JSON；可用性由你的账户决定。')}</small></label><button type="button" class="text-button" data-action="reset-ai-model">${t('恢复默认模型')}</button><label>API Key<input name="apiKey" type="password" autocomplete="off" value="${esc(d.apiKey)}" ${d.clearKey?'disabled':''} placeholder="${settings.profiles?.[this.provider]?.hasKey?t('已加密保存，输入以替换'):t('粘贴当前服务的 API Key')}"><small>${t('每个服务分别加密保存密钥，仅向所选官方服务发送，不写入备份。')}</small></label><label class="checkbox"><input type="checkbox" name="clearKey" ${d.clearKey?'checked':''}>${t('移除当前服务已保存的 API Key')}</label><p class="step-help">${t('切换服务会保留本页未保存的输入；点击保存后，当前服务成为新任务的默认服务。')}</p><p class="generation-note">${t('测试会按当前表单发起一次小型 JSON 生成，可能产生少量 API 费用；不会保存设置，也不代表全部功能已验证。')}</p><button type="button" class="secondary" data-action="test-connection" ${this.testing?'disabled':''}>${t(this.testing?'正在测试连接…':'测试连接')}</button><p id="ai-test-status" role="status" aria-live="polite"></p>`;
 }
 html(settings:AISettings){
  return `<label>${t('AI 服务')}<select name="provider">${(Object.entries(providers) as [Provider,typeof providers.gemini][]).map(([id,p])=>`<option value="${id}" ${this.provider===id?'selected':''}>${esc(p.name)}</option>`).join('')}</select><small>${t('按密钥所属平台选择。只连接官方服务，不会自动切换服务或模型。')}</small></label><div id="ai-profile-fields">${this.fields(settings)}</div>${!settings.encryptionAvailable?`<p class="warning">${t('系统安全存储不可用，暂不能保存密钥。')}</p>`:''}<p class="generation-note">${t('生成与评审需要联网，可能产生 API 费用；阅读和保存可离线使用。连续生成需手动开启，失败后不会自动重试。')}</p>${settings.lastUsage?.totalTokenCount?`<p class="muted">${t('最近一次生成总用量：{count} tokens（以服务返回为准）',{count:settings.lastUsage.totalTokenCount.toLocaleString()})}${settings.lastUsage.provider?` · ${esc(providerName(settings.lastUsage.provider))} · ${esc(settings.lastUsage.model)}`:''}</p>`:''}`;
 }
 defaultModel(){return providers[this.provider].model;}
}
