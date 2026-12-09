/* Repair Ledger browser app. No external requests or dependencies. */
(() => {
  'use strict';
  const M=globalThis.RepairModel, $=id=>document.getElementById(id);
  const el=(tag,cls,label)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(label!==undefined)n.textContent=label;return n;};
  const action=(label,fn,cls='secondary')=>{const n=el('button',cls,label);n.type='button';n.onclick=fn;return n;};
  const option=(value,label)=>{const n=el('option',null,label);n.value=value;return n;};
  const err=e=>e instanceof Error?e.message:String(e);
  const notify=(label='')=>$('alert').textContent=label;
  const statuses={buy:'To buy',ordered:'Ordered',owned:'On hand'};
  const units=['mm','cm','m','in','ft'];
  let db,state,formJob,writing=false;
  function open(){
    return new Promise((ok,no)=>{
      const r=indexedDB.open('appvion.repair-ledger.v1',1);
      r.onupgradeneeded=()=>r.result.createObjectStore('projects');
      r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);
      r.onblocked=()=>no(Error('Please close other tabs with Repair Ledger, then reload.'));
    });
  }
  function read(){
    return new Promise((ok,no)=>{const tx=db.transaction('projects');const r=tx.objectStore('projects').get('current');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
  }
  async function commit(next){
    if(writing)throw Error('Another change is saving. Please try again.');
    M.validate(next);writing=true;
    try{
      await new Promise((ok,no)=>{
        const tx=db.transaction('projects','readwrite');tx.oncomplete=ok;tx.onabort=()=>no(tx.error||Error('The browser could not save this change.'));
        const os=tx.objectStore('projects'), request=os.get('current');
        // Compare revision inside the transaction so another open tab cannot be overwritten.
        request.onsuccess=()=>{
          if((request.result?.revision||0)!==(state.revision||0)){
            no(Error('This project changed in another tab. Reload before editing.'));tx.abort();return;
          }
          try{os.put({...next,revision:(state.revision||0)+1},'current');}catch(e){no(e);tx.abort();}
        };
        request.onerror=()=>no(request.error);
      });
      state={...next,revision:(state.revision||0)+1};render();
    } finally {writing=false;}
  }
  async function doChange(fn,msg){
    try{await commit(fn());notify(msg);}catch(e){notify(err(e));}
  }
  function render(){
    $('project-name').textContent=state.name;
    const complete=state.tasks.filter(t=>t.done).length,total=state.tasks.length;
    $('percent').textContent=(total?Math.round(100*complete/total):0)+'%';
    $('progress').value=total?complete/total:0;
    $('progress-label').textContent=total?complete+' of '+total+' tasks complete':'No tasks yet';
    const f=$('room-filter'), was=f.value, rooms=[...new Set([...state.tasks,...state.items,...state.photos].map(t=>t.room))].sort((a,b)=>a.localeCompare(b));
    f.replaceChildren(option('','All rooms'),...rooms.map(x=>option(x,x)));
    f.value=rooms.includes(was)?was:'';
    const filter=a=>a.filter(x=>!f.value||x.room===f.value);
    const list=(id,records,node,empty)=>{
      $(id).replaceChildren(...(records.length?records.map(node):[el('p','empty',empty)]));
    };
    list('tasks',filter(state.tasks),taskRow,'No tasks here yet. Add one, or load the sample project below.');
    list('items',filter(state.items),itemRow,'No purchases or inventory here yet.');
    list('photos',filter(state.photos),photoRow,'No photos here yet. Add a reference photo or a measurement sketch.');
    $('photos').className=filter(state.photos).length?'photo-list':'';
  }
  function base(row){
    const wrapper=el('article','row'), d=el('div','details'), a=el('div','row-actions');
    d.append(el('span','tag',row.room),el('h3',null,row.title));wrapper.append(d,a);
    return [wrapper,d,a];
  }
  function taskRow(t){
    const [wrapper,d,a]=base(t), dep=state.tasks.find(x=>x.id===t.after), blocked=M.reason(state,t);
    if(t.note)d.append(el('p',null,t.note));
    if(t.measure)d.append(el('p',null,t.measure+': '+(t.value===null?'not recorded':t.value+' '+t.unit)));
    if(dep)d.append(el('p',null,'After: '+dep.title));
    if(blocked)d.append(el('p','blocked',blocked));
    const mark=action(t.done?'Reopen':'Mark done',()=>doChange(()=>M.toggle(state,t.id),t.done?'Task reopened.':'Task completed.'),t.done?'secondary':'');
    if(blocked&&!t.done){mark.disabled=true;mark.title=blocked;}
    a.append(mark,action('Edit',()=>taskEditor(t)),action('Remove',()=>{
      if(state.tasks.some(x=>x.after===t.id)){notify('Remove this prerequisite from dependent tasks first.');return;}
      if(confirm('Remove “'+t.title+'”?'))doChange(()=>({...state,tasks:state.tasks.filter(x=>x.id!==t.id)}),'Task removed.');
    },'secondary danger'));
    return wrapper;
  }
  function itemRow(i){
    const [wrapper,d,a]=base(i);
    d.append(el('p',null,'Quantity: '+i.qty+' · '+statuses[i.status]));
    if(i.note)d.append(el('p',null,i.note));
    if(i.status!=='owned')a.append(action('Mark on hand',()=>doChange(()=>({...state,items:state.items.map(x=>x.id===i.id?{...x,status:'owned'}:x)}),'Inventory updated.')));
    a.append(action('Edit',()=>itemEditor(i)),action('Remove',()=>{
      if(confirm('Remove “'+i.title+'”?'))doChange(()=>({...state,items:state.items.filter(x=>x.id!==i.id)}),'Item removed.');
    },'secondary danger'));
    return wrapper;
  }
  function photoRow(p){
    const f=el('figure','photo'), img=el('img'), cap=el('figcaption');
    img.src=p.data;img.alt=p.title||'Project reference photo';img.loading='lazy';
    cap.append(el('strong',null,p.title||'Project reference'),el('span','tag',p.room),action('Remove',()=>{
      if(confirm('Remove this photo?'))doChange(()=>({...state,photos:state.photos.filter(x=>x.id!==p.id)}),'Photo removed.');
    },'secondary danger'));f.append(img,cap);return f;
  }
  function field(name,label,value='',attrs={},options){
    const wrap=el('label','field',label),n=el(options?'select':attrs.lines?'textarea':'input');
    n.name=name;
    if(options)for(const [v,l] of options)n.append(option(v,l));
    for(const [k,v] of Object.entries(attrs))if(k!=='lines')n[k]=v;
    if(attrs.type!=='file')n.value=value??'';
    wrap.append(n);return wrap;
  }
  function editor(title,fields,onSave){
    $('dialog-title').textContent=title;$('fields').replaceChildren(...fields);$('form-error').textContent='';formJob=onSave;$('dialog').showModal();
  }
  const nameField=(name,label,value,limit=100,required=true)=>field(name,label,value,{maxLength:limit,required});
  const roomField=room=>nameField('room','Room',room||$('room-filter').value||'',50);
  const val=(data,key)=>String(data.get(key)??'').trim();
  const replace=(xs,x)=>xs.some(i=>i.id===x.id)?xs.map(i=>i.id===x.id?x:i):[...xs,x];
  function taskEditor(t){
    editor(t?'Edit task':'New task',[
      nameField('title','Task',t?.title),roomField(t?.room),
      field('after','Prerequisite',t?.after||'',{},[['','None'],...state.tasks.filter(x=>x.id!==t?.id).map(x=>[x.id,x.room+': '+x.title])]),
      nameField('measure','Required measurement (optional)',t?.measure,70,false),
      field('value','Measurement value',t?.value,{type:'number',step:'any',min:'0.000001',inputMode:'decimal'}),
      field('unit','Measurement unit',t?.unit||'mm',{},units.map(u=>[u,u])),
      field('note','Notes',t?.note,{lines:true,rows:2,maxLength:600})
    ], async data=>{
      const measure=val(data,'measure'), number=val(data,'value');
      const x={id:t?.id||M.uid(),title:val(data,'title'),room:val(data,'room'),measure,unit:val(data,'unit'),value:measure&&number?Number(number):null,after:val(data,'after')||null,done:t?.done||false,note:val(data,'note')};
      await commit({...state,tasks:replace(state.tasks,x)});notify('Task saved.');
    });
  }
  function itemEditor(i){
    editor(i?'Edit item':'New purchase or inventory item',[
      nameField('title','Item',i?.title),roomField(i?.room),field('qty','Quantity',i?.qty??1,{type:'number',required:true,step:'any',min:'0.000001',inputMode:'decimal'}),
      field('status','Status',i?.status||'buy',{},Object.entries(statuses)),
      field('note','Notes',i?.note,{lines:true,rows:2,maxLength:300})
    ],async data=>{
      const x={id:i?.id||M.uid(),title:val(data,'title'),room:val(data,'room'),qty:Number(data.get('qty')),status:val(data,'status'),note:val(data,'note')};
      await commit({...state,items:replace(state.items,x)});notify('Item saved.');
    });
  }
  function readPhoto(file){
    return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(file);});
  }
  function photoEditor(){
    editor('New project photo',[
      nameField('title','Caption',null,100,false),roomField(''),
      field('photo','Image (JPEG, PNG, GIF or WebP; up to 2 MB)','',{type:'file',required:true,accept:'image/jpeg,image/png,image/gif,image/webp'})
    ],async data=>{
      const file=data.get('photo');
      if(!file?.size||file.size>2*1024*1024||!/^image\/(jpeg|png|gif|webp)$/i.test(file.type))throw Error('Choose a supported image under 2 MB. On iPhone, use a JPEG or PNG if the original is HEIC.');
      const x={id:M.uid(),title:val(data,'title')||file.name.slice(0,100),room:val(data,'room'),data:await readPhoto(file)};
      if(!x.room)throw Error('Enter a room name.');
      await commit({...state,photos:[...state.photos,x]});notify('Photo saved on this device.');
    });
  }
  function download(name,contents,type){
    const u=URL.createObjectURL(new Blob([contents],{type})),a=el('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
  }
  $('editor').onsubmit=async ev=>{
    ev.preventDefault();const button=$('save');if(button.disabled)return;button.disabled=$('cancel').disabled=true;$('form-error').textContent='';
    try{await formJob(new FormData(ev.currentTarget));$('dialog').close();}catch(e){$('form-error').textContent=err(e);}finally{button.disabled=$('cancel').disabled=false;}
  };
  $('dialog').oncancel=e=>{if($('save').disabled)e.preventDefault();};
  $('cancel').onclick=()=>$('dialog').close();
  $('rename').onclick=()=>editor('Rename project',[nameField('name','Project name',state.name,80)],async data=>{
    await commit({...state,name:val(data,'name')});notify('Project renamed.');
  });
  $('add-task').onclick=()=>taskEditor();$('add-item').onclick=()=>itemEditor();$('add-photo').onclick=photoEditor;
  $('room-filter').onchange=render;
  $('export').onclick=()=>{const {revision,...backup}=state;download('repair-ledger-backup.json',JSON.stringify(backup,null,2),'application/json');};
  $('export-csv').onclick=()=>download('repair-ledger-purchases.csv','\uFEFF'+M.csv(state),'text/csv;charset=utf-8');
  $('import-button').onclick=()=>$('import-file').click();
  $('import-file').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f)return;
    try{
      if(f.size>24*1024*1024)throw Error('Backup exceeds 24 MB.');
      const next=M.validate(JSON.parse(await f.text()));
      if(confirm('Restore “'+next.name+'” and replace the current project? Download a backup first if you need to keep it.')){await commit(next);notify('Backup restored.');}
    }catch(error){notify(err(error));}
  };
  $('load-example').onclick=()=>{if(confirm('Replace this project with sample data? Download a backup first if you need to keep it.'))doChange(()=>M.example(),'Sample project loaded.');};
  (async()=>{
    try{db=await open();state=M.validate(await read()||M.empty());render();$('workspace').hidden=false;}
    catch(e){notify('Cannot open this device’s project storage: '+err(e));}
  })();
})();
