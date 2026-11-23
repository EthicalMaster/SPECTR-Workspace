import {parentPort,workerData} from 'node:worker_threads';
try{
 const bytes=Buffer.from(workerData.bytes);let text='',note='Text extracted locally; images, formatting and layout are not included.';
 if(/\.pdf$/i.test(workerData.name)){
  if(!bytes.subarray(0,5).equals(Buffer.from('%PDF-')))throw Error('This is not a PDF file.');
  const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task=getDocument({data:new Uint8Array(bytes),isEvalSupported:false,useSystemFonts:false,disableFontFace:true});
  const pdf=await task.promise;
  try{for(let n=1;n<=Math.min(pdf.numPages,100);n++){
   const page=await pdf.getPage(n),content=await page.getTextContent();
   text+=`\n[Page ${n}]\n`+content.items.map(i=>i.str+(i.hasEOL?'\n':' ')).join('');page.cleanup();
   if(Buffer.byteLength(text)>900000){note+=' Extraction stopped at the text limit.';break;}
  }if(pdf.numPages>100)note+=' Only the first 100 pages were extracted.';
  }finally{await task.destroy();}
  if(!text.replace(/\[Page \d+\]/g,'').trim())throw Error('This PDF has no readable text layer. Attach images of the relevant pages for vision reading.');
 }else{
  // Bound expanded ZIP content before handing it to the DOCX parser.
  let end=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(bytes.readUInt32LE(i)===0x06054b50){end=i;break;}
  if(end<0)throw Error('Invalid DOCX archive.');
  const count=bytes.readUInt16LE(end+10);let at=bytes.readUInt32LE(end+16),total=0;
  if(count>1000)throw Error('DOCX contains too many components.');
  for(let i=0;i<count;i++){if(at+46>end||bytes.readUInt32LE(at)!==0x02014b50)throw Error('Invalid DOCX directory.');total+=bytes.readUInt32LE(at+24);if(total>32000000)throw Error('Expanded DOCX exceeds 32 MB.');at+=46+bytes.readUInt16LE(at+28)+bytes.readUInt16LE(at+30)+bytes.readUInt16LE(at+32);}
  const {default:mammoth}=await import('mammoth');text=(await mammoth.extractRawText({buffer:bytes},{externalFileAccess:false})).value;
 }
 if(!text.trim())throw Error('No readable text found in this document.');
 if(Buffer.byteLength(text)>900000){text=Buffer.from(text).subarray(0,900000).toString('utf8');note+=' Text truncated to 900 KB.';}
 parentPort.postMessage({name:workerData.name,kind:'text',text:`[Document extraction: ${note}]\n${text}`,bytes:Buffer.byteLength(text)+500,extracted:true,note});
}catch(e){parentPort.postMessage({error:e.message||'Could not read document.'});}
