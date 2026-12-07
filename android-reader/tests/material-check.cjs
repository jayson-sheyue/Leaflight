async function imageStats({png,foreground,reference}){
 const image=new Image();image.src='data:image/png;base64,'+png;await image.decode();
 const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
 const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
 const luminance=c=>c.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
 const fg=luminance(foreground),ratio=bg=>(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
 if(!reference){
  window.__paperPixels={pixels,width:canvas.width,height:canvas.height};
  let minimum=Infinity;for(let i=0;i<pixels.length;i+=4)minimum=Math.min(minimum,ratio(luminance([pixels[i],pixels[i+1],pixels[i+2]])));
  return {minimum};
 }
 const old=window.__paperPixels;let sum=0,square=0,roughness=0,count=0,edges=0;
 const min=[255,255,255],max=[0,0,0];
 for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
  const i=(y*canvas.width+x)*4;
  const delta=(old.pixels[i]-pixels[i]+old.pixels[i+1]-pixels[i+1]+old.pixels[i+2]-pixels[i+2])/3;
  sum+=delta;square+=delta*delta;count++;
  if(x){const j=i-4,previous=(old.pixels[j]-pixels[j]+old.pixels[j+1]-pixels[j+1]+old.pixels[j+2]-pixels[j+2])/3;roughness+=Math.abs(delta-previous);edges++;}
  for(let c=0;c<3;c++){min[c]=Math.min(min[c],pixels[i+c]);max[c]=Math.max(max[c],pixels[i+c]);}
 }
 return {grainDeviation:Math.sqrt(Math.max(0,square/count-(sum/count)**2)),horizontalGrain:roughness/edges,gradientRange:Math.max(...max.map((v,i)=>v-min[i]))};
}

module.exports={imageStats};
function auditText(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1;
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),cache=new Map();
 function rgba(value){if(cache.has(value))return cache.get(value);ctx.clearRect(0,0,1,1);ctx.fillStyle=value;ctx.fillRect(0,0,1,1);const p=[...ctx.getImageData(0,0,1,1).data];p[3]/=255;cache.set(value,p);return p;}
 const over=(a,b)=>[...a.slice(0,3).map((v,i)=>v*a[3]+b[i]*(1-a[3])),1];
 const lum=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
 const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
 function layers(image){const out=[];let depth=0,start=0;for(let i=0;i<image.length;i++){if(image[i]==='(')depth++;if(image[i]===')')depth--;if(image[i]===','&&!depth){out.push(image.slice(start,i));start=i+1;}}out.push(image.slice(start));return out.reverse();}
 const backgroundCache=new Map();
 function backgrounds(el){
  if(!el)return [rgba(getComputedStyle(document.body).getPropertyValue('--bg'))];
  if(backgroundCache.has(el))return backgroundCache.get(el);
  const style=getComputedStyle(el);let colors=backgrounds(el.parentElement).map(b=>over(rgba(style.backgroundColor),b));
  if(style.backgroundImage!=='none')for(const layer of layers(style.backgroundImage)){
   const stops=(layer.match(/rgba?\([^)]*\)|color\([^)]*\)|#[\da-f]{3,8}\b/gi)||[]).map(rgba);
   if(stops.length)colors=colors.flatMap(b=>stops.map(s=>over(s,b)));
   colors=[...new Map(colors.map(c=>[c.map(Math.round).join(','),c])).values()].slice(0,48);
  }
  backgroundCache.set(el,colors);return colors;
 }
 const failures=[];let checked=0,minimum=Infinity;
 function check(el,text,pseudo){
  if(document.querySelector('.modal-overlay')&&!el.closest('.modal-overlay'))return;
  if(!text.trim()||!/[\p{L}\p{N}]/u.test(text)||el.closest('svg,option,script,style,[aria-hidden=true],[inert],:disabled'))return;
  if(!el.checkVisibility({checkVisibilityCSS:true,checkOpacity:true})||!el.getClientRects().length)return;
  const style=getComputedStyle(el,pseudo);let alpha=Number(style.opacity);
  if(!pseudo)alpha=1;
  for(let p=el;p;p=p.parentElement)alpha*=Number(getComputedStyle(p).opacity);
  const fg=[...rgba(style.color)];fg[3]*=alpha;
  const ratio=Math.min(...backgrounds(el).map(bg=>contrast(over(fg,bg),bg)));
  checked++;minimum=Math.min(minimum,ratio);
  if(ratio<4.5)failures.push({text:text.trim().slice(0,48),element:el.tagName.toLowerCase()+'.'+el.className,ratio:+ratio.toFixed(2)});
 }
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 while(walker.nextNode())check(walker.currentNode.parentElement,walker.currentNode.textContent);
 for(const el of document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea,select')){
  if(el.value)check(el,el.tagName==='SELECT'?el.selectedOptions[0]?.textContent||'':el.value);
  else if(el.placeholder)check(el,el.placeholder,'::placeholder');
 }
 return {checked,minimum,failures};
}

module.exports.auditText=auditText;
