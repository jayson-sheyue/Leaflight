const {renderPDFHtml,validateOptions}=require('./notebook-document.mjs');
async function printPDF(BrowserWindow,book,options){
 const html=renderPDFHtml(book,options);
 const printer=new BrowserWindow({show:false,width:900,height:1200,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,javascript:false,partition:'leaflight-pdf-'+require('node:crypto').randomUUID()}});
 printer.webContents.session.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','file://*/*']},(_request,done)=>done({cancel:true}));
 printer.webContents.setWindowOpenHandler(()=>({action:'deny'}));let timer;
 try{return await Promise.race([(async()=>{await printer.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html));return await printer.webContents.printToPDF({pageSize:'A4',printBackground:true,preferCSSPageSize:true,displayHeaderFooter:true,headerTemplate:'<span></span>',footerTemplate:'<div style="font-family:sans-serif;font-size:8px;color:#555;width:100%;text-align:center">Leaflight · <span class="pageNumber"></span> / <span class="totalPages"></span></div>'});})(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('PDF 导出失败，请重试。')),90000);})]);}
 finally{clearTimeout(timer);if(!printer.isDestroyed())printer.destroy();}
}
module.exports={renderPDFHtml,printPDF,validateOptions};
