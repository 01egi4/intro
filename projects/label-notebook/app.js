import {MARKS,PHOTO_MAX,normalise,backup,readBackup,additions,folded,matches} from './model.js';
import {loadAll,putAll,removeRecord} from './db.js';

const $=(id)=>document.getElementById(id);
const form=$('product-form');
const fields=['name','shop','ingredients','serving','review','note'];
let records=[], photo='', editing=null, busy=false, ready=false, libraryPromise;
const show=(id,message)=>{$(id).textContent=message};
function element(tag,text,cls){
 const e=document.createElement(tag); if(text!=null)e.textContent=text; if(cls)e.className=cls; return e;
}
function control(text,action,label){
 const b=element('button',text);b.type='button'; if(label)b.setAttribute('aria-label',label);
 b.addEventListener('click',action);return b;
}
function status(){
 $('ocr').disabled=busy||!photo; $('save').disabled=busy||!ready;
 for(const id of ['file','remove','cancel','export','import-button'])$(id).disabled=busy||(!ready && (id==='export'||id==='import-button'));
}
function setPhoto(value){
 photo=value;
 if(photo) $('preview').src=photo; else $('preview').removeAttribute('src');
 $('photo-frame').hidden=!photo;
 status();
}
function emptyForm(){
 form.reset(); editing=null; setPhoto(''); show('editor-heading','New product');
 show('save','Save product'); $('cancel').hidden=true; show('ocr-status','');
}
function setEdit(record){
 if(busy)return;
 editing=record.id;for(const f of fields)$(f).value=record[f];setPhoto(record.photo);
 $('file').value='';show('editor-heading','Edit product'); show('save','Save changes');$('cancel').hidden=false;
 show('form-status','');show('ocr-status','');$('editor').scrollIntoView();$('name').focus();
}
function shops(){
 const unique=new Map();
 for(const r of records)if(r.shop&&!unique.has(folded(r.shop)))unique.set(folded(r.shop),r.shop);
 return [...unique.values()].sort((a,b)=>a.localeCompare(b));
}
function selectOptions(){
 const chosen=$('filter-shop').value; const values=shops();
 $('shops').replaceChildren(...values.map(s=>{const o=element('option');o.value=s;return o}));
 $('filter-shop').replaceChildren(new Option('All shops',''),...values.map(s=>new Option(s,s)));
 const next=values.find(s=>folded(s)===folded(chosen));if(next)$('filter-shop').value=next;
}
function card(r){
 const item=element('li',null,'record');
 item.append(element('h3',r.name));
 const meta=element('p',r.shop||'Shop not specified','meta');
 meta.append(element('span',MARKS[r.review],'mark')); item.append(meta);
 if(r.serving)item.append(element('p','Serving or context: '+r.serving));
 if(r.note)item.append(element('p',r.note));
 if(r.ingredients||r.photo){
   const details=element('details'), summary=element('summary','Ingredients and label');
   details.append(summary);
   if(r.ingredients)details.append(element('p',r.ingredients));
   if(r.photo){const img=element('img');img.loading='lazy';img.src=r.photo;img.alt='Saved label for '+r.name;details.append(img)}
   item.append(details);
 }
 const actions=element('div',null,'record-actions');
 actions.append(control('Edit',()=>setEdit(r),'Edit '+r.name),control('Delete',()=>deleteItem(r),'Delete '+r.name));
 item.append(actions);return item;
}
function render(){
 selectOptions();
 const found=matches(records,$('search').value,$('filter-shop').value,$('filter-review').value);
 $('records').replaceChildren(...found.map(card));
 show('count',found.length+' '+(found.length===1?'product':'products'));
 $('empty').hidden=found.length!==0;
 const p=$('empty').querySelectorAll('p');
 if(p.length===2){
   p[0].textContent=records.length?'No products match these filters.':'No saved products yet.';
   p[1].textContent=records.length?'Try changing the shop, review mark or search.':'Add a label to start your notebook.';
 } else if(!found.length)show('empty',records.length?'No products match these filters.':'Add a label to start your notebook.');
}
async function deleteItem(record){
 if(busy||!ready||!window.confirm('Delete '+record.name+' from this browser?'))return;
 busy=true;status();
 try{await removeRecord(record.id);records=await loadAll(); if(editing===record.id)emptyForm();render();show('form-status','Product deleted.')}
 catch{show('form-status','Could not delete the product. Nothing was deliberately cleared.')}
 finally{busy=false;status()}
}
async function resizeImage(file){
 if(file.size>35_000_000)throw new Error('Choose an image smaller than 35 MB.');
 const url=URL.createObjectURL(file);
 try{
   const img=new Image();img.src=url;await img.decode();
   if(!img.naturalWidth||!img.naturalHeight)throw new Error('Not a readable image.');
   const scale=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
   canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   const ctx=canvas.getContext('2d',{alpha:false});
   ctx.fillStyle='#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(const quality of [.84,.65,.42]){const data=canvas.toDataURL('image/jpeg',quality);if(data.length<=PHOTO_MAX)return data}
   throw new Error('Crop the image closer to the label.');
 }finally{URL.revokeObjectURL(url)}
}
const CDN='https://cdn.jsdelivr.net/npm/';
function loadOCR(){
 if(libraryPromise)return libraryPromise;
 libraryPromise=new Promise((resolve,reject)=>{
  const el=document.createElement('script');
  el.src=CDN+'tesseract.js@6.0.1/dist/tesseract.min.js';
  const timer=setTimeout(()=>failed(),20000);
  function failed(){clearTimeout(timer);el.remove();reject(new Error('Could not load OCR.'))}
  el.onerror=failed;
  el.onload=()=>{clearTimeout(timer);window.Tesseract?resolve(window.Tesseract):failed()};
  document.head.append(el);
 }).catch(e=>{libraryPromise=null;throw e});
 return libraryPromise;
}
$('file').addEventListener('change',async()=>{
 const file=$('file').files[0]; if(!file||busy)return;
 busy=true;status();show('ocr-status','Preparing photo…');
 try{setPhoto(await resizeImage(file));$('review').value='unconfirmed';show('ocr-status','Photo ready. Read the label or type the text.')}
 catch(e){$('file').value='';show('ocr-status','Could not use that photo. Try a smaller JPG or PNG. '+(e.message||''))}
 finally{busy=false;status()}
});
$('remove').addEventListener('click',()=>{$('file').value='';setPhoto('');show('ocr-status','Photo removed from this draft.')});
$('ocr').addEventListener('click',async()=>{
 if(!photo||busy)return;
 if($('ingredients').value.trim()&&!window.confirm('Read the photo and replace the current ingredients text?'))return;
 const initialText=$('ingredients').value;
 let worker, timer, expired=false;
 busy=true; status(); show('ocr-status','Loading OCR…');
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(new Error('OCR took too long.'))},100000)});
 try{
   const run=async()=>{
     const t=await loadOCR();
     if(expired)return '';
     worker=await t.createWorker($('language').value.split('+'),1,{
       workerPath:CDN+'tesseract.js@6.0.1/dist/worker.min.js',
       corePath:CDN+'tesseract.js-core@6.0.0',
       langPath:'https://tessdata.projectnaptha.com/4.0.0',
       logger:m=>{if(!expired){const pct=Number.isFinite(m.progress)?' '+Math.round(m.progress*100)+'%':'';show('ocr-status',(m.status||'Reading label')+pct+'…')}},
       errorHandler:()=>{}
     });
     if(expired){await worker.terminate();return ''}
     const result=await worker.recognize(photo);return result.data.text.trim();
   };
   const value=await Promise.race([run(),timeout]);
   if(!value)show('ocr-status','No text found. Try a closer photo, or enter ingredients manually.');
   else if($('ingredients').value!==initialText)show('ocr-status','OCR finished, but the field was edited during recognition. Your changes were kept.');
   else{$('ingredients').value=value.slice(0,8000);$('review').value='unconfirmed';show('ocr-status','Text added. Compare it with the original label before saving.')}
 }catch{show('ocr-status','Could not read the photo. Check your connection, try a clear crop, or type the text manually.')}
 finally{clearTimeout(timer); if(worker)await worker.terminate().catch(()=>{});busy=false;status()}
});
$('ingredients').addEventListener('input',()=>{$('review').value='unconfirmed'});
form.addEventListener('submit',async e=>{
 e.preventDefault(); if(!ready||busy)return;busy=true;status();
 try{
   const values=Object.fromEntries(fields.map(f=>[f,$(f).value]));
   const item=normalise({...values,id:editing||(crypto.randomUUID?.()??'label-'+Date.now()+'-'+Math.random().toString(36).slice(2)),photo,updatedAt:Date.now()});
   await putAll([item]);records=await loadAll();render();emptyForm();show('form-status',item.name+' saved on this device.');
 }catch(error){show('form-status',error.name==='QuotaExceededError'?'Storage is full. Export a backup and clear space.':error.message||'Could not save this product.')}
 finally{busy=false;status()}
});
$('cancel').addEventListener('click',()=>{emptyForm();show('form-status','Editing cancelled.')});
for(const id of ['search','filter-shop','filter-review'])$(id).addEventListener(id==='search'?'input':'change',render);
$('export').addEventListener('click',async()=>{
 if(!ready||busy)return;
 try{
   const current=await loadAll();
   const url=URL.createObjectURL(new Blob([backup(current)],{type:'application/json'}));
   const a=element('a');a.href=url;a.download='label-notebook-'+new Date().toISOString().slice(0,10)+'.json';
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
   show('backup-status','Export started for '+current.length+' products.');
 }catch{show('backup-status','Could not export. Try again.')}
});
$('import-button').addEventListener('click',()=>$('import').click());
$('import').addEventListener('change',async()=>{
 const file=$('import').files[0];$('import').value='';if(!file||busy||!ready)return;
 busy=true;status();
 try{
   if(file.size>128_000_000)throw new Error('This backup exceeds the 128 MB import limit.');
   const incoming=readBackup(await file.text());
   const updates=additions(await loadAll(),incoming);
   await putAll(updates);records=await loadAll();render();
   if(editing&&updates.some(r=>r.id===editing)){emptyForm();show('form-status','The edited product changed during import; the draft was closed.')}
   show('backup-status',updates.length+' added or updated; '+(incoming.length-updates.length)+' already current or older.');
 }catch(error){show('backup-status','Import failed: '+(error.message||'could not save the backup')+'.')}
 finally{busy=false;status()}
});
status();
try{records=await loadAll();ready=true;render()}
catch{show('form-status','Local storage is unavailable. Try a normal browser tab and allow site data before saving.')}
finally{status()}
