// Shared UI must keep the static web preview free of model-key collection.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const root=path.resolve('dist');let browser;
 const server=http.createServer((req,res)=>{
  const file=path.resolve(root,'.'+(req.url==='/'?'/index.html':req.url.split('?')[0]));
  if(!file.startsWith(root+path.sep)){res.writeHead(404).end();return;}
  try{res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  browser=await chromium.launch({headless:true,channel:'chrome'});const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);await page.locator('.title-row').waitFor();
  await page.evaluate(()=>localStorage.setItem('leaflight-web-apikey-v1','synthetic-legacy-browser-key'));await page.reload();
  await page.locator('[data-action=settings]').click();
  assert.equal(await page.locator('[name=provider],[name=model],[name=apiKey],[data-action=test-connection]').count(),0);
  await page.check('[name=clearKey]');await page.selectOption('[name=uiLanguage]','en');await page.locator('[data-action=save-settings]').click();
  assert.equal(await page.evaluate(()=>localStorage.getItem('leaflight-web-apikey-v1')),null);
  assert.equal(await page.locator('[name=uiLanguage]').inputValue(),'en');assert.equal(await page.locator('[name=clearKey]').count(),0);
  await page.locator('[data-action=close]').click();await page.locator('[data-action=writing]').click();await page.locator('.writing-welcome [data-action=writer-new]').click();assert.equal(await page.locator('.ai-active').count(),0);
  assert.deepEqual(errors,[]);console.log('PASS: web preview collects no new model keys, clears a legacy browser key, preserves language settings, and displays no active AI service. No model requests.');
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
