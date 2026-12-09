const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('./model.js');
test('empty first launch and JSON roundtrip',()=>{
 const s=M.empty();assert.equal(s.tasks.length,0);assert.deepEqual(M.validate(JSON.parse(JSON.stringify(s))),s);
});
test('must measure, complete prerequisites, and reopen in reverse order',()=>{
 let s=M.example();const [a,b]=s.tasks;
 assert.throws(()=>M.toggle(s,a.id),/Record Finished opening/);
 assert.throws(()=>M.toggle(s,b.id),/Complete.*Measure wall-to-wall span/);
 s.tasks[0].value=1492;s=M.toggle(s,a.id);s=M.toggle(s,b.id);
 assert.equal(s.tasks.filter(t=>t.done).length,3);
 assert.throws(()=>M.toggle(s,a.id),/Reopen/);
 s=M.toggle(s,b.id);s=M.toggle(s,a.id);assert.equal(s.tasks[0].done,false);
});
test('rejects dependency cycles and missing prerequisites',()=>{
 const s=M.example();s.tasks[0].after=s.tasks[1].id;assert.throws(()=>M.validate(s),/depend on itself/);
 s.tasks[0].after='missing';assert.throws(()=>M.validate(s),/missing/);
});
test('photo backup survives and unsafe image schemes are rejected',()=>{
 const s=M.empty();s.photos.push({id:'i',room:'Hallway',title:'Paint',data:'data:image/png;base64,AAAA'});
 assert.deepEqual(M.validate(JSON.parse(JSON.stringify(s))),s);
 s.photos[0].data='data:image/svg+xml;base64,AAAA';assert.throws(()=>M.validate(s),/Invalid photo/);
});
test('CSV escapes cells and guards formula-like user input',()=>{
 const s=M.example();s.items[0].title='  =1+1';s.items[0].note='One, "large"';let a=M.csv(s);
 assert.match(a,/"'  =1\+1"/);assert.match(a,/"One, ""large"""/);
});
