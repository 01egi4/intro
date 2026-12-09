export const MARKS = Object.freeze({unconfirmed:'Unconfirmed', reviewed:'Label checked', recheck:'Recheck later'});
const limit = {name:120, shop:100, serving:120, ingredients:8000, note:2000};
export const PHOTO_MAX = 2_500_000;
const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
export function normalise(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('Invalid product.');
  const result = {};
  for (const [k,size] of Object.entries(limit)) {
    if (o[k] != null && typeof o[k] !== 'string') throw new Error('Invalid '+k+'.');
    result[k]=(o[k]??'').trim();
    if (result[k].length>size) throw new Error('The '+k+' field is too long.');
  }
  if (!result.name) throw new Error('Enter a product name.');
  if (typeof o.id !== 'string'|| !/^[a-zA-Z0-9_-]{1,100}$/.test(o.id)) throw new Error('Invalid product ID.');
  result.id=o.id;
  result.review=o.review??'unconfirmed';
  if (!own(MARKS,result.review)) throw new Error('Invalid review mark.');
  result.updatedAt=o.updatedAt;
  if (!Number.isSafeInteger(result.updatedAt)||result.updatedAt<0||result.updatedAt>8640000000000000) throw new Error('Invalid update time.');
  result.photo=o.photo??'';
  if (typeof result.photo!=='string'||result.photo.length>PHOTO_MAX||(result.photo&&!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(result.photo))) throw new Error('Invalid or oversized photo.');
  return result;
}
export function backup(records) {
  return JSON.stringify({format:'label-notebook',version:1,records});
}
export function readBackup(source) {
  const data=JSON.parse(source);
  if (!data || data.format!=='label-notebook' || data.version!==1 || !Array.isArray(data.records) || data.records.length>10000) throw new Error('This is not a supported Label Notebook backup.');
  return data.records.map(normalise);
}
export function additions(records, incoming) {
  const newest=new Map(records.map(r=>[r.id,r]));
  const updates=new Map();
  for (const item of incoming) if (!newest.has(item.id)||newest.get(item.id).updatedAt<item.updatedAt) {
    newest.set(item.id,item); updates.set(item.id,item);
  }
  return [...updates.values()];
}
export const folded = (s) => s.normalize('NFKC').toLowerCase();
export function matches(records, query='', shop='', review='') {
  const words=folded(query).trim().split(/\s+/).filter(Boolean);
  return records.filter(r=> {
    if (shop && folded(r.shop)!==folded(shop)) return false;
    if (review && r.review!==review) return false;
    const hay=folded([r.name,r.shop,r.ingredients,r.serving,r.note].join(' '));
    return words.every(w=>hay.includes(w));
  }).sort((a,b)=>b.updatedAt-a.updatedAt || a.name.localeCompare(b.name));
}
