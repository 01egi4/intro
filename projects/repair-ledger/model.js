/* Repair Ledger model. Shared by browser and node:test. */
(function (root) {
  'use strict';
  const uid=()=>globalThis.crypto?.randomUUID?.()||'r'+Date.now().toString(36)+Math.random().toString(36).slice(2);
  const empty=()=>({version:1,name:'My renovation',tasks:[],items:[],photos:[]});
  const txt=(v,n)=>typeof v==='string'&&v.length<=n;
  const picture=/^data:image\/(jpe?g|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
  function reason(s,t) {
    if(t.measure&&!(Number(t.value)>0)) return 'Record '+t.measure+' before completing this task.';
    const upstream=s.tasks.find(x=>x.id===t.after);
    if(upstream&&!upstream.done) return 'Complete “'+upstream.title+'” first.';
    return '';
  }
  function validate(s) {
    if(!s||s.version!==1||!txt(s.name,80)||!s.name.trim()||!Array.isArray(s.tasks)||!Array.isArray(s.items)||!Array.isArray(s.photos)||s.tasks.length>1000||s.items.length>1000||s.photos.length>20) throw Error('This is not a supported Repair Ledger backup.');
    let ids=new Set();
    function id(x){if(!x||!txt(x.id,90)||!x.id||ids.has(x.id)) throw Error('Invalid or duplicate record ID.');ids.add(x.id);}
    for(const t of s.tasks){
      id(t);
      if(!txt(t.title,100)||!t.title.trim()||!txt(t.room,50)||!t.room.trim()||!txt(t.measure,70)||!['mm','cm','m','in','ft'].includes(t.unit)||!(t.value===null||Number.isFinite(t.value)&&t.value>0)||!(t.after===null||txt(t.after,90))||typeof t.done!=='boolean'||!txt(t.note,600)) throw Error('Invalid task.');
    }
    const byId=new Map(s.tasks.map(t=>[t.id,t]));
    for(const t of s.tasks){
      const seen=new Set([t.id]); let p=t;
      while(p.after!==null){
        p=byId.get(p.after);if(!p)throw Error('A prerequisite is missing.');
        if(seen.has(p.id))throw Error('A task cannot depend on itself, directly or indirectly.');seen.add(p.id);
      }
      if(t.done&&reason(s,t))throw Error('Reopen the completed task before changing its requirements.');
    }
    for(const i of s.items){
      id(i);
      if(!txt(i.title,100)||!i.title.trim()||!txt(i.room,50)||!i.room.trim()||!Number.isFinite(i.qty)||i.qty<=0||!['buy','ordered','owned'].includes(i.status)||!txt(i.note,300))throw Error('Invalid purchase.');
    }
    let bytes=0;
    for(const p of s.photos){
      id(p);
      if(!txt(p.title,100)||!txt(p.room,50)||!p.room.trim()||!txt(p.data,2800000)||!picture.test(p.data))throw Error('Invalid photo. Use JPEG, PNG, GIF or WebP under 2 MB.');
      bytes+=p.data.length;
    }
    if(bytes>20000000)throw Error('Project photo storage limit reached. Export a backup and remove a photo.');
    return s;
  }
  function toggle(s,id){
    const t=s.tasks.find(x=>x.id===id);
    if(!t)throw Error('Task not found.');
    if(!t.done){const blocked=reason(s,t);if(blocked)throw Error(blocked);}
    const next={...s,tasks:s.tasks.map(x=>x.id===id?{...x,done:!x.done}:x)};
    return validate(next);
  }
  function csv(s){
    const field=v=>'"'+String(v??'').replace(/^[\s\uFEFF]*[=+@-]/,m=>"'"+m).replace(/"/g,'""')+'"';
    return [['Item','Room','Quantity','Status','Note'],...s.items.map(i=>[i.title,i.room,i.qty,i.status,i.note])].map(r=>r.map(field).join(',')).join('\r\n')+'\r\n';
  }
  function example(){
    const a=uid(),b=uid();
    return {version:1,name:'Bathroom refresh',tasks:[
      {id:a,room:'Bathroom',title:'Measure wall-to-wall span',measure:'Finished opening',unit:'mm',value:null,after:null,done:false,note:'Measure at the height of the curtain rail.'},
      {id:b,room:'Bathroom',title:'Choose a curtain rail',measure:'',unit:'mm',value:null,after:a,done:false,note:'Check that both ends can be secured.'},
      {id:uid(),room:'Hallway',title:'Label paint samples',measure:'',unit:'mm',value:null,after:null,done:true,note:''}
    ],items:[{id:uid(),room:'Bathroom',title:'Curtain rings',qty:12,status:'buy',note:'Match the selected rail.'},{id:uid(),room:'Hallway',title:'Painter’s tape',qty:1,status:'owned',note:''}],photos:[]};
  }
  const api={uid,empty,reason,validate,toggle,csv,example};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.RepairModel=api;
})(globalThis);
