let connection;
function openDB(){
  if(!connection)connection=new Promise((resolve,reject)=>{
    const req=indexedDB.open('appvion-label-notebook',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('products',{keyPath:'id'});
    req.onsuccess=()=>{req.result.onversionchange=()=>{req.result.close();connection=null};resolve(req.result)};
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(new Error('Close other Label Notebook tabs, then reload.'));
  }).catch(error=>{connection=null;throw error});
  return connection;
}
async function run(mode,act){
 const db=await openDB();
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('products',mode), store=tx.objectStore('products');
   let result;
   tx.oncomplete=()=>resolve(result?.result);
   tx.onabort=()=>reject(tx.error??new Error('The storage operation was cancelled.'));
   try{result=act(store)}catch(error){tx.abort();reject(error)}
 });
}
export const loadAll=()=>run('readonly',s=>s.getAll());
export const putAll=(records)=>run('readwrite',s=>{for(const r of records)s.put(r)});
export const removeRecord=id=>run('readwrite',s=>s.delete(id));
