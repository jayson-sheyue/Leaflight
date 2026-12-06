const {_electron}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {Store}=require('../electron/store.cjs'),demo=require('../electron/demo.cjs');
const {testCredentialArgs}=require('./mac-keychain.cjs'),{themes}=require('../electron/appearance.json');

// Measure painted pixels, including the SVG texture, rather than only the CSS
// backgroundColor. A flat/translucent noise tile must not count as paper grain.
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

(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'leaflight-paper-'));let app;
 const store=new Store(path.join(dir,'library.sqlite'));
 let book=store.create({language:'en',level:'B1',genre:'fantasy',words:1000,totalChapters:3,preferences:''},demo.plan);
 for(const chapter of demo.chapters)book=store.append(book.id,chapter);
 store.writing.create({title:'Paper and light',language:'en',text:'I opened my notebook beside the window. The morning light fell across the paper.\n\n'+demo.chapters[0].text,goal:''});store.close();
 fs.mkdirSync('artifacts/paper',{recursive:true});const results=[],errors=[];
 try{
  const env={...process.env,NODE_ENV:'test',LEAFLIGHT_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
  app=await _electron.launch({...(process.env.LEAFLIGHT_PACKAGED?{executablePath:process.env.LEAFLIGHT_PACKAGED,args:testCredentialArgs}:{args:[path.resolve('.'),...testCredentialArgs]}),env});
  const page=await app.firstWindow();page.on('pageerror',e=>errors.push(e.message));
  await app.evaluate(()=>{global.fetch=async()=>{throw Error('Paper QA must stay offline');};});
  await page.emulateMedia({reducedMotion:'reduce'});await page.locator('.title-row').waitFor();
  async function paint(){await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));}
  async function inspect(selector,theme,screen){
   const el=page.locator(selector);await el.scrollIntoViewIfNeeded();
   if(['paper','mist','night','charcoal'].includes(theme))await page.screenshot({path:`artifacts/paper/${theme}-${screen}.png`});
   const context=await el.evaluate((el,screen)=>{
    const box=el.getBoundingClientRect(),parent=(screen==='writing'?el.closest('.writing-editor'):el).getBoundingClientRect();
    const x=Math.ceil(Math.max(box.x,parent.x))+16,y=Math.ceil(Math.max(box.y,parent.y,0))+16;
    const clip={x,y,width:Math.floor(Math.min(box.right,parent.right,innerWidth)-x)-16,height:Math.floor(Math.min(box.bottom,parent.bottom,innerHeight)-y)-16};
    const foreground=getComputedStyle(screen==='reader'?el.querySelector('#prose'):el).color.match(/[\d.]+/g).slice(0,3).map(Number);
    const image=getComputedStyle(el).backgroundImage,style=el.getAttribute('style');
    if(screen==='reader')el.querySelector('#prose').style.visibility='hidden';else{el.style.color='transparent';el.style.caretColor='transparent';}
    // Split CSS image layers while respecting quoted SVG URLs and functions.
    const layers=[];let depth=0,quote='',start=0;
    for(let i=0;i<image.length;i++){const c=image[i];if(quote){if(c===quote&&image[i-1]!=='\\')quote='';continue;}if(c==='"'||c==="'"){quote=c;continue;}if(c==='(')depth++;if(c===')')depth--;if(c===','&&!depth){layers.push(image.slice(start,i));start=i+1;}}
    layers.push(image.slice(start));
    return {clip,foreground,style,withoutGrain:layers.filter(s=>!s.trim().startsWith('url(')).join(',')};
   },screen);
   assert(context.clip.width>150&&context.clip.height>100,'surface must actually be visible');await paint();
   const painted=await page.screenshot({clip:context.clip,scale:'css'});
   const contrast=await page.evaluate(imageStats,{png:painted.toString('base64'),foreground:context.foreground});
   await el.evaluate((el,image)=>el.style.backgroundImage=image,context.withoutGrain);await paint();
   const smooth=await page.screenshot({clip:context.clip,scale:'css'});
   const material=await page.evaluate(imageStats,{png:smooth.toString('base64'),foreground:context.foreground,reference:true});
   await el.evaluate((el,{style,screen})=>{if(style===null)el.removeAttribute('style');else el.setAttribute('style',style);if(screen==='reader')el.querySelector('#prose').style.visibility='';}, {...context,screen});
   const result={theme,screen,...contrast,...material};results.push(result);console.log(JSON.stringify(result));
   assert(contrast.minimum>=7,`${theme}/${screen}: actual painted text contrast ${contrast.minimum}`);
   assert(material.grainDeviation>.35&&material.horizontalGrain>.1,`${theme}/${screen}: texture must contain visible spatial grain`);
   assert(material.gradientRange>=6,`${theme}/${screen}: paper must retain a visible theme gradient`);
  }
  for(const theme of themes){
   await page.locator('[data-action=settings]').click();await page.check(`[name=theme][value=${theme.id}]`);await page.locator('[data-action=close]').click();
   await page.locator('.book-title').first().click();await inspect('#reader-scroll',theme.id,'reader');
   await page.locator('.sidebar [data-action=writing]').click();await inspect('#writing-text',theme.id,'writing');
   await page.locator('.sidebar [data-action=library]').click();
  }
  await page.locator('.book-title').first().click();
  await page.emulateMedia({contrast:'more'});
  assert.equal(await page.locator('#reader-scroll').evaluate(el=>getComputedStyle(el).backgroundImage),'none');
  await page.locator('.sidebar [data-action=writing]').click();assert.equal(await page.locator('#writing-text').evaluate(el=>getComputedStyle(el).backgroundImage),'none');
  fs.writeFileSync('artifacts/paper/measurements.json',JSON.stringify(results,null,2));assert.deepEqual(errors,[]);
  console.log('PASS: all 10 themes have rendered reader/writing grain and gradients, actual textured-surface contrast ≥7:1, and high-contrast mode removes decoration. No API calls.');
 }finally{if(app)await app.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
